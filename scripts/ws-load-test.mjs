// 50-client WebSocket replay/live smoke load test.
// Usage: API_TOKEN=<JWT> node scripts/ws-load-test.mjs
import WebSocket from 'ws';
const token=process.env.API_TOKEN;
if(!token) throw new Error('Set API_TOKEN to a valid JWT first.');
const clients=Number(process.env.CLIENTS||50);
const durationMs=Number(process.env.DURATION_MS||15000);
const base=(process.env.WS_URL||'ws://localhost:4000').replace(/\/$/,'');
const latencies=[], errors=[], sequences=Array.from({length:clients},()=>new Set());
let connected=0, received=0, lastSeq=0;
const start=Date.now();
const sockets=[];
await Promise.all(Array.from({length:clients},(_,i)=>new Promise(resolve=>{
  const ws=new WebSocket(`${base}/ws?matchId=demo&since=0&token=${encodeURIComponent(token)}`);
  sockets.push(ws); let done=false;
  const finish=()=>{if(!done){done=true;resolve();}};
  ws.on('open',()=>connected++);
  ws.on('message',raw=>{const at=Date.now();try{const m=JSON.parse(raw.toString());if(m.type==='ball'){received++;lastSeq=Math.max(lastSeq,m.seq);const set=sequences[i];if(set.has(m.seq))errors.push(`client ${i}: duplicate seq ${m.seq}`);set.add(m.seq);if(set.size>1){const a=[...set].sort((x,y)=>x-y);if(a.at(-1)-a.at(-2)>1)errors.push(`client ${i}: sequence gap near ${a.at(-2)}`);}if(m.createdAt)latencies.push(Math.max(0,at-new Date(m.createdAt).getTime()));}}catch(e){errors.push(`client ${i}: invalid message`);}});
  ws.on('error',e=>{errors.push(`client ${i}: ${e.message}`);finish();});
  ws.on('close',finish);
  setTimeout(finish,8000);
})));
await new Promise(r=>setTimeout(r,durationMs));
for(const ws of sockets) if(ws.readyState===WebSocket.OPEN) ws.close();
const sorted=latencies.sort((a,b)=>a-b), pct=p=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]:null;
const report={clients,connected,received,lastSeq,latencyMs:{samples:sorted.length,p50:pct(.50),p95:pct(.95)},errors:errors.slice(0,20),durationMs:Date.now()-start};
console.log(JSON.stringify(report,null,2));
if(connected!==clients||received===0||errors.length)process.exitCode=1;
