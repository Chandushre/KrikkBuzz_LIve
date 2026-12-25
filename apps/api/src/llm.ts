import 'dotenv/config';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const provider=(process.env.LLM_PROVIDER||'none').toLowerCase();
const model=process.env.LLM_MODEL|| (provider==='gemini'?'gemini-2.0-flash':provider==='groq'?'llama-3.3-70b-versatile':provider==='openrouter'?'openai/gpt-4o-mini':'');
const key=process.env.LLM_API_KEY||'';
const timeout=Number(process.env.LLM_TIMEOUT_MS||1800);
let bedrock:BedrockRuntimeClient|undefined;
async function timed<T>(promise:Promise<T>):Promise<T>{return Promise.race([promise,new Promise<T>((_,reject)=>setTimeout(()=>reject(new Error('LLM timeout')),timeout))]);}
export async function generateGroundedText(system:string,user:string):Promise<string|null>{
  if(provider==='none')return null;
  try{
    if(provider==='gemini'){
      if(!key)return null;
      const url=`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const r=await timed(fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:user}]}],generationConfig:{temperature:0.1,maxOutputTokens:160}})}));
      if(!r.ok)return null;const j:any=await r.json();return j.candidates?.[0]?.content?.parts?.map((p:any)=>p.text||'').join('')||null;
    }
    if(provider==='groq'||provider==='openrouter'){
      if(!key)return null;const base=process.env.LLM_BASE_URL||(provider==='groq'?'https://api.groq.com/openai/v1':'https://openrouter.ai/api/v1');
      const r=await timed(fetch(`${base.replace(/\/$/,'')}/chat/completions`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${key}`,...(provider==='openrouter'?{'HTTP-Referer':process.env.WEB_ORIGIN||'http://localhost:3000','X-Title':'Krikbuzz Live'}:{})},body:JSON.stringify({model,messages:[{role:'system',content:system},{role:'user',content:user}],temperature:0.1,max_tokens:160})}));
      if(!r.ok)return null;const j:any=await r.json();return j.choices?.[0]?.message?.content||null;
    }
    if(provider==='bedrock'){
      bedrock??=new BedrockRuntimeClient({region:process.env.AWS_REGION||'us-east-1'});
      const result:any=await timed<any>(bedrock.send(new ConverseCommand({modelId:model,messages:[{role:'user',content:[{text:`SYSTEM INSTRUCTIONS: ${system}\n\nUSER REQUEST: ${user}`}]}],inferenceConfig:{temperature:0.1,maxTokens:160}})));
      return result.output?.message?.content?.map((c:any)=>c.text||'').join('')||null;
    }
    return null;
  }catch{return null;}
}
