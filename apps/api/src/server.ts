import 'dotenv/config';
import Fastify, { FastifyRequest, FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import Redis from 'ioredis';
import { PrismaClient } from '@prisma/client';
import {
  bucketForRuns,
  scorePrediction,
  isGroundedAnswerable,
  isLegalDelivery,
  deliveryRuns,
  inningsComplete
} from '@krikbuzz/shared';
import { generateGroundedText } from './llm';

const prisma = new PrismaClient();
const app = Fastify({ logger: true });

const JWT_SECRET =
  process.env.JWT_SECRET || 'development-only-change-this-secret-32';

const redisUrl = process.env.REDIS_URL;

let pub: Redis | null = null;
let sub: Redis | null = null;

if (redisUrl) {
  pub = new Redis(redisUrl);
  sub = new Redis(redisUrl);
}

const clients = new Map<string, Set<WebSocket>>();

type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
};

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

const tokenUser = (req: FastifyRequest): AuthUser | null => {
  try {
    const h = req.headers.authorization;

    if (!h?.startsWith('Bearer ')) return null;

    return jwt.verify(h.slice(7), JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
};

app.addHook('preHandler', async (req, reply) => {
  const p = req.url.split('?')[0];

  if (
    ['/api/health', '/api/auth/signup', '/api/auth/login'].includes(p)
  ) {
    return;
  }

  if (p.startsWith('/api/')) {
    const user = tokenUser(req);

    if (!user) {
      reply.code(401).send({ error: 'Unauthorized' });
      return;
    }

    req.user = user;
  }
});

const requireAdmin = async (
  req: FastifyRequest,
  reply: FastifyReply
) => {
  if (req.user?.role !== 'admin') {
    return reply.code(403).send({ error: 'Admin only' });
  }
};

const safeBall = (b: any) => ({
  ...b,
  createdAt:
    b.createdAt instanceof Date
      ? b.createdAt.toISOString()
      : b.createdAt
});

async function getOrCreateDemo() {
  return prisma.match.upsert({
    where: { id: 'demo' },
    update: {},
    create: {
      id: 'demo',
      teamA: 'India',
      teamB: 'Australia',
      status: 'LIVE'
    }
  });
}

app.register(cors, {
  origin: process.env.WEB_ORIGIN || true,
  credentials: true
});

app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute'
});

// Health
app.get('/api/health', async () => ({
  status: 'ok'
}));

// Signup
app.post('/api/auth/signup', async (req, reply) => {
  const parsed = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(1).max(60)
  }).safeParse(req.body);

  if (!parsed.success) {
    return reply.code(400).send({
      error: 'Invalid signup payload'
    });
  }

  const { email, password, name } = parsed.data;

  try {
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash(password, 12),
        name,
        role: 'fan'
      }
    });

    return reply.code(201).send({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    });
  } catch {
    return reply.code(409).send({
      error: 'Email already registered'
    });
  }
});

// Login
app.post('/api/auth/login', async (req, reply) => {
  const p = z.object({
    email: z.string().email(),
    password: z.string()
  }).safeParse(req.body);

  if (!p.success) {
    return reply.code(400).send({
      error: 'Invalid login payload'
    });
  }

  const user = await prisma.user.findUnique({
    where: {
      email: p.data.email.toLowerCase()
    }
  });

  if (
    !user ||
    !(await bcrypt.compare(p.data.password, user.passwordHash))
  ) {
    return reply.code(401).send({
      error: 'Invalid credentials'
    });
  }

  const publicUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as 'fan' | 'admin'
  };

  return {
    token: jwt.sign(publicUser, JWT_SECRET, {
      expiresIn: '7d'
    }),
    user: publicUser
  };
});

// Matches
app.get('/api/matches', async () => {
  await getOrCreateDemo();

  return prisma.match.findMany({
    orderBy: { createdAt: 'desc' }
  });
});

// Match balls
app.get('/api/matches/:id/balls', async (req, reply) => {
  const { id } = req.params as { id: string };

  const since = Number((req.query as any).since ?? 0);

  if (!Number.isSafeInteger(since) || since < 0) {
    return reply.code(400).send({
      error: 'since must be a non-negative integer'
    });
  }

  const balls = await prisma.ball.findMany({
    where: {
      matchId: id,
      seq: { gt: since }
    },
    orderBy: { seq: 'asc' }
  });

  return {
    balls: balls.map(safeBall)
  };
});

// Prediction window
app.get('/api/matches/:id/prediction-window', async (req, reply) => {
  const { id } = req.params as { id: string };

  const match = await prisma.match.findUnique({
    where: { id }
  });

  if (!match) {
    return reply.code(404).send({
      error: 'Match not found'
    });
  }

  const last = await prisma.ball.findFirst({
    where: { matchId: id },
    orderBy: { seq: 'desc' }
  });

  if (!last) {
    return {
      innings: 1,
      over: 0
    };
  }

  const completed = inningsComplete(
    last.legalBalls,
    last.scoreWickets
  );

  return {
    innings: completed
      ? (last.innings >= 2 ? 1 : last.innings + 1)
      : last.innings,
    over: completed ? 0 : last.over + 1
  };
});

// Submit prediction
app.post('/api/matches/:id/predictions', async (req, reply) => {
  const { id } = req.params as { id: string };

  const p = z.object({
    innings: z.number().int().positive(),
    over: z.number().int().nonnegative(),
    bucket: z.enum(['0-5', '6-10', '11+'])
  }).safeParse(req.body);

  if (!p.success) {
    return reply.code(400).send({
      error: 'Invalid prediction'
    });
  }

  const match = await prisma.match.findUnique({
    where: { id }
  });

  if (!match) {
    return reply.code(404).send({
      error: 'Match not found'
    });
  }

  const started = await prisma.ball.findFirst({
    where: {
      matchId: id,
      innings: p.data.innings,
      over: p.data.over
    }
  });

  if (started) {
    return reply.code(409).send({
      error: 'Prediction locked: over has started'
    });
  }

  try {
    const prediction = await prisma.prediction.create({
      data: {
        ...p.data,
        matchId: id,
        userId: req.user!.id
      }
    });

    return reply.code(201).send(prediction);
  } catch {
    return reply.code(409).send({
      error: 'One prediction per over'
    });
  }
});

// Leaderboard
app.get('/api/matches/:id/leaderboard', async (req) => {
  const { id } = req.params as { id: string };

  const rows = await prisma.prediction.groupBy({
    by: ['userId'],
    where: { matchId: id },
    _sum: { points: true },
    _count: { _all: true }
  });

  const ids = rows.map(x => x.userId);

  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true }
  });

  const result = await Promise.all(
    rows.map(async r => {
      const exact = await prisma.prediction.count({
        where: {
          matchId: id,
          userId: r.userId,
          points: 10
        }
      });

      return {
        user:
          users.find(u => u.id === r.userId)?.name || 'Fan',
        points: r._sum.points || 0,
        accuracy: r._count._all
          ? Math.round(exact / r._count._all * 100)
          : 0,
        predictions: r._count._all
      };
    })
  );

  return result.sort(
    (a, b) => b.points - a.points || b.accuracy - a.accuracy
  );
});

const chatWindows = new Map<string, number[]>();

// Chat moderation
async function moderate(text: string) {
  const endpoint = process.env.MODERATION_URL;

  if (endpoint) {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(process.env.LLM_API_KEY
            ? { authorization: `Bearer ${process.env.LLM_API_KEY}` }
            : {})
        },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(1800)
      });

      if (r.ok) {
        const j: any = await r.json();
        return j.abusive === true;
      }
    } catch {}
  }

  const ai = await generateGroundedText(
    'You are a strict chat safety classifier. Return only JSON: {"abusive":true} or {"abusive":false}. Flag threats, targeted harassment, hate, and severe abuse. Do not flag ordinary cricket criticism.',
    text
  );

  if (ai) {
    try {
      return JSON.parse(
        ai.replace(/```json|```/g, '').trim()
      ).abusive === true;
    } catch {}
  }

  return /\b(kill yourself|racial slur|hate speech)\b/i.test(text);
}

// Send chat message
app.post('/api/matches/:id/chat', async (req, reply) => {
  const { id } = req.params as { id: string };

  const p = z.object({
    text: z.string().trim().min(1).max(500)
  }).safeParse(req.body);

  if (!p.success) {
    return reply.code(400).send({
      error: 'Message must be 1-500 characters'
    });
  }

  const key = `${id}:${req.user!.id}`;
  const now = Date.now();

  const recent = (chatWindows.get(key) || [])
    .filter(t => now - t < 10000);

  if (recent.length >= 5) {
    reply.header(
      'Retry-After',
      Math.ceil((10000 - (now - recent[0])) / 1000)
    );

    return reply.code(429).send({
      error: 'Chat rate limit exceeded'
    });
  }

  recent.push(now);
  chatWindows.set(key, recent);

  if (await moderate(p.data.text)) {
    return reply.code(422).send({
      error: 'Message blocked by moderation'
    });
  }

  return reply.code(201).send(
    await prisma.chatMessage.create({
      data: {
        matchId: id,
        userId: req.user!.id,
        text: p.data.text
      }
    })
  );
});

// Ask match
app.post('/api/matches/:id/ask', async (req, reply) => {
  const { id } = req.params as { id: string };

  const p = z.object({
    question: z.string().min(2).max(300)
  }).safeParse(req.body);

  if (!p.success) {
    return reply.code(400).send({
      error: 'Invalid question'
    });
  }

  const [agg, batters, balls] = await Promise.all([
    prisma.ball.aggregate({
      where: { matchId: id },
      _sum: { runs: true, wickets: true },
      _max: { seq: true }
    }),

    prisma.ball.groupBy({
      by: ['batter'],
      where: { matchId: id },
      _sum: { runs: true },
      orderBy: { _sum: { runs: 'desc' } },
      take: 5
    }),

    prisma.ball.count({
      where: { matchId: id }
    })
  ]);

  const facts = {
    runs: agg._sum.runs || 0,
    wickets: agg._sum.wickets || 0,
    latestSeq: agg._max.seq || 0,
    batters: batters.map(b => ({
      name: b.batter,
      runs: b._sum.runs || 0
    })),
    balls
  };

  if (!isGroundedAnswerable(p.data.question, facts)) {
    return {
      answer: 'I cannot answer that from the match data currently stored.'
    };
  }

  const q = p.data.question.toLowerCase();
  let answer = '';

  if (q.includes('top scorer')) {
    answer = facts.batters.length
      ? `Top scorer: ${facts.batters[0].name} with ${facts.batters[0].runs} runs (based on stored ball records).`
      : 'Top scorer data is unavailable.';
  } else if (q.includes('wicket')) {
    answer = `Stored match wickets: ${facts.wickets}.`;
  } else {
    answer = `Stored match total: ${facts.runs} runs from ${facts.balls} recorded deliveries; ${facts.wickets} wickets.`;
  }

  const ai = await generateGroundedText(
    'Answer only from the supplied JSON facts. Never add a player, event, or number not present in the facts. If the facts do not answer the question, say data unavailable.',
    JSON.stringify({
      question: p.data.question,
      facts
    })
  );

  if (ai) {
    const nums = ai.match(/\b\d+(?:\.\d+)?\b/g) || [];

    const allowed = new Set(
      JSON.stringify(facts).match(/\b\d+(?:\.\d+)?\b/g) || []
    );

    if (nums.every(n => allowed.has(n)) && ai.length < 700) {
      answer = ai;
    }
  }

  return { answer };
});

// Simulator admin controls
app.post('/api/matches/:id/simulate', {
  preHandler: requireAdmin
}, async (req, reply) => {
  const { id } = req.params as { id: string };

  const p = z.object({
    action: z.enum([
      'step',
      'wicket',
      'six',
      'wide',
      'no-ball',
      'toggle-speed',
      'pause',
      'resume'
    ])
  }).safeParse(req.body);

  if (!p.success) {
    return reply.code(400).send({
      error: 'Unsupported simulator action'
    });
  }

  const action = p.data.action;

  if (action === 'pause') {
    paused = true;
    return { status: 'paused' };
  }

  if (action === 'resume') {
    paused = false;
    return { status: 'running' };
  }

  if (action === 'toggle-speed') {
    simulatorIntervalMs =
      simulatorIntervalMs === 2500 ? 1000 : 2500;

    return {
      status: 'running',
      intervalMs: simulatorIntervalMs
    };
  }

  const b = await createBall(
    id,
    action === 'step' ? undefined : action
  );

  return reply.code(201).send(b);
});

// Read chat
app.get('/api/matches/:id/chat', async (req) => {
  const { id } = req.params as { id: string };

  return prisma.chatMessage.findMany({
    where: { matchId: id },
    include: {
      user: { select: { name: true } }
    },
    orderBy: { createdAt: 'asc' },
    take: 100
  });
});

let paused = false;

let simulatorIntervalMs = Number(
  process.env.SIMULATOR_INTERVAL_MS || 2500
);

const state = new Map<
  string,
  {
    innings: number;
    over: number;
    ball: number;
    seq: number;
    runs: number;
    wickets: number;
    legalBalls: number;
  }
>();

// Create ball
async function createBall(matchId: string, forced?: string) {
  let s = state.get(matchId);

  if (!s) {
    const last = await prisma.ball.findFirst({
      where: { matchId },
      orderBy: { seq: 'desc' }
    });

    const completed =
      !!last && inningsComplete(last.legalBalls, last.scoreWickets);

    s = {
      innings: completed
        ? (last!.innings >= 2 ? 1 : last!.innings + 1)
        : (last?.innings || 1),

      over: completed ? 0 : (last?.over || 0),

      ball: completed
        ? 0
        : (last?.ball === 6 ? 6 : (last?.ball || 0)),

      seq: last?.seq || 0,

      runs: completed ? 0 : (last?.scoreRuns || 0),

      wickets: completed ? 0 : (last?.scoreWickets || 0),

      legalBalls: completed ? 0 : (last?.legalBalls || 0)
    };

    state.set(matchId, s);
  }

  const outcomes = [
    '0', '1', '1', '2', '2', '3',
    '4', '4', '6', 'W', 'WD', 'NB'
  ];

  const kind =
    forced === 'wicket' ? 'W'
    : forced === 'six' ? '6'
    : forced === 'wide' ? 'WD'
    : forced === 'no-ball' ? 'NB'
    : outcomes[Math.floor(Math.random() * outcomes.length)];

  const legal = isLegalDelivery(kind);
  const wicket = kind === 'W' ? 1 : 0;

  const runs = kind === 'W'
    ? 0
    : deliveryRuns(
        kind,
        /^\d+$/.test(kind) ? Number(kind) : 0
      );

  if (legal) {
    s.legalBalls++;
    s.ball++;

    if (s.ball === 6) {
      s.ball = 0;
      s.over++;
    }
  }

  s.runs += runs;
  s.wickets += wicket;
  s.seq++;

  const batter = ['R Sharma', 'V Kohli', 'S Gill'][
    Math.floor(Math.random() * 3)
  ];

  const bowler = ['P Cummins', 'M Starc', 'A Zampa'][
    Math.floor(Math.random() * 3)
  ];

  const row = await prisma.ball.create({
    data: {
      matchId,
      seq: s.seq,
      innings: s.innings,

      over: Math.max(
        0,
        s.over - (s.ball === 0 && legal ? 1 : 0)
      ),

      ball: legal
        ? (s.ball === 0 ? 6 : s.ball)
        : Math.max(1, s.ball),

      runs,
      wickets: wicket,
      legal,
      extras: legal ? 0 : runs,
      batter,
      bowler,
      scoreRuns: s.runs,
      scoreWickets: s.wickets,
      legalBalls: s.legalBalls,

      crr: s.legalBalls
        ? s.runs / (s.legalBalls / 6)
        : 0
    }
  });

  const payload = {
    type: 'ball',
    ...safeBall(row)
  };

  await broadcast(matchId, payload);

  void generateCommentary(payload);

  if (legal && s.ball === 0) {
    await scoreOver(matchId, s.innings, row.over);
  }

  if (inningsComplete(s.legalBalls, s.wickets)) {
    void summarize(matchId, s.innings);

    s.innings = s.innings >= 2 ? 1 : s.innings + 1;
    s.over = 0;
    s.ball = 0;
    s.runs = 0;
    s.wickets = 0;
    s.legalBalls = 0;
  }

  return payload;
}

// Score predictions after an over
async function scoreOver(
  matchId: string,
  innings: number,
  over: number
) {
  const balls = await prisma.ball.findMany({
    where: { matchId, innings, over }
  });

  const total = balls.reduce((n, b) => n + b.runs, 0);
  const actual = bucketForRuns(total);

  const preds = await prisma.prediction.findMany({
    where: {
      matchId,
      innings,
      over,
      scored: false
    }
  });

  for (const p of preds) {
    await prisma.prediction.updateMany({
      where: {
        id: p.id,
        scored: false
      },
      data: {
        points: scorePrediction(p.bucket as any, actual),
        scored: true
      }
    });
  }
}

// Generate commentary
async function generateCommentary(ball: any) {
  const fallback = ball.wickets
    ? `WICKET! ${ball.bowler} strikes.`
    : `${ball.runs} run${ball.runs === 1 ? '' : 's'} from the delivery.`;

  const generated = await generateGroundedText(
    'Write one short cricket commentary line using only this single delivery JSON. Do not invent players, scores, events or context.',
    JSON.stringify({
      runs: ball.runs,
      wickets: ball.wickets,
      legal: ball.legal,
      batter: ball.batter,
      bowler: ball.bowler,
      innings: ball.innings,
      over: ball.over,
      ball: ball.ball
    })
  );

  const line =
    generated && generated.length < 220
      ? generated
      : fallback;

  await prisma.ball.update({
    where: { id: ball.id },
    data: { commentary: line }
  }).catch(() => {});

  broadcast(ball.matchId, {
    type: 'commentary',
    matchId: ball.matchId,
    seq: ball.seq,
    commentary: line
  }).catch(() => {});
}

// Summarize innings
async function summarize(matchId: string, innings: number) {
  const balls = await prisma.ball.findMany({
    where: { matchId, innings },
    orderBy: { seq: 'asc' }
  });

  if (!balls.length) return;

  const highlights = balls
    .filter(b => b.runs >= 4 || b.wickets > 0)
    .slice(-3)
    .map(
      b => `${b.batter}: ${b.runs} runs${b.wickets ? ' (wicket)' : ''}`
    );

  const summary =
    `Innings ${innings}: ${balls.at(-1)!.scoreRuns} runs, ` +
    `${balls.at(-1)!.scoreWickets} wickets from ${balls.length} recorded deliveries.`;

  await prisma.inningsSummary.upsert({
    where: {
      matchId_innings: { matchId, innings }
    },
    create: {
      matchId,
      innings,
      summary,
      highlights
    },
    update: {
      summary,
      highlights
    }
  }).catch(() => {});
}

// Broadcast
async function broadcast(matchId: string, payload: any) {
  if (pub) {
    await pub.publish(
      `match:${matchId}`,
      JSON.stringify(payload)
    );
    return;
  }

  for (const ws of clients.get(matchId) || []) {
    if (ws.readyState === WebSocket.OPEN) {
      const data = JSON.stringify(payload);
      const send = (ws as any).__krikbuzzSend;

      if (send) {
        send(data);
      } else {
        ws.send(data);
      }
    }
  }
}

if (sub) {
  sub.psubscribe('match:*').then(() => {
    sub!.on('pmessage', (_pattern, _channel, message) => {
      const payload = JSON.parse(message);

      for (const ws of clients.get(payload.matchId) || []) {
        if (ws.readyState === WebSocket.OPEN) {
          const send = (ws as any).__krikbuzzSend;

          if (send) {
            send(message);
          } else {
            ws.send(message);
          }
        }
      }
    });
  });
}

// WebSocket
const server = app.server;
const wss = new WebSocketServer({ noServer: true });

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    const sock = ws as any;

    if (sock.isAlive === false) {
      ws.terminate();
      continue;
    }

    sock.isAlive = false;
    ws.ping();
  }
}, 25000);

wss.on('connection', ws => {
  const sock = ws as any;

  sock.isAlive = true;

  ws.on('pong', () => {
    sock.isAlive = true;
  });
});

server.on('upgrade', async (req, socket, head) => {
  const url = new URL(req.url || '', 'http://localhost');

  if (url.pathname !== '/ws') {
    socket.destroy();
    return;
  }

  const token = url.searchParams.get('token');

  let user: AuthUser;

  try {
    user = jwt.verify(token || '', JWT_SECRET) as AuthUser;
  } catch {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  const matchId = url.searchParams.get('matchId') || 'demo';
  const since = Number(url.searchParams.get('since') || 0);

  if (!Number.isSafeInteger(since) || since < 0) {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, async ws => {
    if (!clients.has(matchId)) {
      clients.set(matchId, new Set());
    }

    const set = clients.get(matchId)!;
    set.add(ws);

    let replaying = true;
    const queued: any[] = [];

    const originalSend = ws.send.bind(ws);

    const sendLive = (data: string) => {
      if (replaying) {
        queued.push(data);
      } else if (ws.readyState === WebSocket.OPEN) {
        originalSend(data);
      }
    };

    (ws as any).__krikbuzzSend = sendLive;

    const detach = () => set.delete(ws);

    ws.on('close', detach);
    ws.on('error', detach);

    const history = await prisma.ball.findMany({
      where: {
        matchId,
        seq: { gt: since }
      },
      orderBy: { seq: 'asc' }
    });

    let last = since;

    for (const b of history) {
      if (ws.readyState !== WebSocket.OPEN) break;

      originalSend(JSON.stringify({
        type: 'ball',
        ...safeBall(b)
      }));

      last = b.seq;
    }

    replaying = false;

    queued.forEach(x => {
      try {
        const item = JSON.parse(x);

        if (item.type !== 'ball' || item.seq > last) {
          originalSend(x);

          if (item.type === 'ball') {
            last = item.seq;
          }
        }
      } catch {
        originalSend(x);
      }
    });

    originalSend(JSON.stringify({
      type: 'synced',
      seq: last,
      user: user.name
    }));
  });
});

// Simulator loop
const simulatorTick = () => setTimeout(async () => {
  try {
    if (!paused) {
      await getOrCreateDemo();
      await createBall('demo');
    }
  } catch (e) {
    app.log.error(e);
  }

  simulatorTick();
}, Math.max(1000, simulatorIntervalMs));

simulatorTick();

// Start API
const port = Number(process.env.PORT || process.env.API_PORT || 4000);

app.listen({
  port,
  host: '0.0.0.0'
}).then(() => {
  app.log.info(`Krikbuzz API listening on ${port}`);
}).catch(e => {
  app.log.error(e);
  process.exit(1);
});

// Shutdown
process.on('SIGINT', async () => {
  clearInterval(heartbeat);
  await prisma.$disconnect();
  await pub?.quit();
  await sub?.quit();
  server.close();
  process.exit(0);
});