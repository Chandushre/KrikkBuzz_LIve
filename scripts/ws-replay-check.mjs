// Usage: API_TOKEN=<JWT> node scripts/ws-replay-check.mjs [since]
import WebSocket from 'ws';
const token=process.env.API_TOKEN;if(!token)throw new Error('Set API_TOKEN to a valid fan/admin JWT');
const since=Number(process.argv[2]||0);const url=`${(process.env.WS_URL||'ws://localhost:4000').replace(/\/$/,'')}/ws?matchId=demo&since=${since}&token=${encodeURIComponent(token)}`;
const ws=new WebSocket(url);let last=since;let received=0;let timer;
ws.on('open',()=>{console.log('Connected; waiting for replay/live deliveries…');timer=setTimeout(()=>{console.log(`PASS: ${received} balls received; last seq=${last}`);ws.close();},12000)});
ws.on('message',raw=>{const m=JSON.parse(raw.toString());if(m.type==='ball'){if(m.seq<=last){console.error(`FAIL: duplicate/out-of-order seq ${m.seq} after ${last}`);process.exitCode=1;ws.close();return;}last=m.seq;received++;console.log(`ball #${m.seq} ${m.scoreRuns}/${m.scoreWickets}`);}if(m.type==='synced')console.log(`Replay complete through seq ${m.seq}`);});
ws.on('error',e=>{clearTimeout(timer);console.error(e);process.exitCode=1});ws.on('close',()=>clearTimeout(timer));
