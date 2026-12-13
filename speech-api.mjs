// Shared by the local Node server and the hosted Worker. No customer records,
// request logs, stored recordings, or client-controlled provider options.
const STT_URL = 'https://api.sarvam.ai/speech-to-text';
const TERMS = [
  'आस्तीन','बाजू','कंधा','कुर्ता','सीना','छाती','कमर','लंबाई','इंच',
  'साढ़े','सवा','पौने','चौथाई','sleeve','shoulder','chest','waist','length','kurta',
  'साड़ी','ब्लाउज़','पैंट','कुर्ती','जींस','धोती','टी शर्ट','शर्ट','पल्लू','मोहरी','चौड़ाई','आसन',
  'साड़ी की लंबाई','लहंगा','घेरा','सलवार','sari','saree','trousers','jeans','pants','blouse','pallu',
  'inseam','hip','thigh','armhole','rise','width','drop'
];
const MAX_BYTES = 44 + 28 * 32000;
const CAP_SECONDS = 5400; // One shared demo allowance, across all users.
const PER_MINUTE = 45;

function json(body, status = 200) {
  return Response.json(body, {status, headers:{
    'cache-control':'no-store, private', 'x-content-type-options':'nosniff',
    'cross-origin-resource-policy':'same-origin'
  }});
}
const fail = (error, status) => json({error}, status);

// A single aggregate row. Reserve seconds atomically before sending audio,
// including failed attempts. No IP addresses or other identifiers in the DB.
export function hostedBudget(db) {
  return async (seconds, minute) => {
    if (!db) throw new Error('No budget binding');
    const row = await db.prepare(
      'INSERT INTO voice_budget (id, used, slot, calls) VALUES (1, ?1, ?2, 1) ' +
      'ON CONFLICT(id) DO UPDATE SET used=used+excluded.used, ' +
      'calls=CASE WHEN slot=excluded.slot THEN calls+1 ELSE 1 END, slot=excluded.slot ' +
      'WHERE used+excluded.used<=?3 AND (slot<>excluded.slot OR calls<?4) RETURNING used'
    ).bind(seconds,minute,CAP_SECONDS,PER_MINUTE).first();
    return Boolean(row);
  };
}
export function localBudget() {
  let used = 0, last = -1, calls = 0;
  return (seconds,minute) => {
    if (last !== minute) { last=minute; calls=0; }
    if (used+seconds>CAP_SECONDS || calls>=PER_MINUTE) return false;
    used+=seconds; calls++;
    return true;
  };
}

function pcmSeconds(bytes) {
  if(bytes.length<44+3200 || bytes.length>MAX_BYTES || bytes.length%2) return 0;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u32=n=>view.getUint32(n,true), u16=n=>view.getUint16(n,true);
  const tag=n=>String.fromCharCode(...bytes.subarray(n,n+4));
  if (tag(0)!=='RIFF'||u32(4)!==bytes.length-8||tag(8)!=='WAVE'||tag(12)!=='fmt '||
      u32(16)!==16||u16(20)!==1||u16(22)!==1||u32(24)!==16000||u32(28)!==32000||
      u16(32)!==2||u16(34)!==16||tag(36)!=='data'||u32(40)!==bytes.length-44) return 0;
  return Math.ceil((bytes.length-44)/32000);
}
async function readBounded(body) {
  if(!body) return null;
  const reader=body.getReader();
  const bytes=new Uint8Array(MAX_BYTES);
  let offset=0;
  while(true) {
    const {done,value}=await reader.read();
    if(done) return bytes.subarray(0,offset);
    if(offset+value.byteLength>MAX_BYTES) {
      reader.cancel().catch(()=>{});
      return null;
    }
    bytes.set(value,offset);
    offset+=value.byteLength;
  }
}
// The public endpoint accepts only same-origin, bounded WAV commands. It
// cannot act as a general Sarvam proxy, or forward supplied URLs or headers.
export async function speechApi(request,{key,reserve,send,timeout=12500}) {
  const configured=Boolean(key?.trim() && reserve);
  if(request.method==='GET') return json({available:configured});
  if(request.method!=='POST') return fail('method',405);
  const url=new URL(request.url), h=request.headers;
  if(h.get('origin')!==url.origin || (h.has('sec-fetch-site') && h.get('sec-fetch-site')!=='same-origin'))
    return fail('origin',403);
  if(!configured) return fail('unavailable',503);
  const lang=url.searchParams.get('lang');
  if(!['hi-IN','en-IN'].includes(lang)) return fail('language',400);
  if(h.get('content-type')?.split(';')[0].trim().toLowerCase()!=='audio/wav' || h.has('content-encoding'))
    return fail('format',415);
  if(Number(h.get('content-length'))>MAX_BYTES) return fail('length',413);
  let bytes;
  try { bytes=await readBounded(request.body); } catch {return fail('audio',400);}
  if(!bytes) return fail('length',413);
  const seconds=pcmSeconds(bytes);
  if(!seconds) return fail('audio',400);
  let active=0;
  const samples=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let i=44;i<bytes.length && active<80;i+=2) if(Math.abs(samples.getInt16(i,true))>80) active++;
  if(active<80) return fail('no-speech',422);
  if(request.signal.aborted) return fail('cancelled',408);
  try {
    if(!await reserve(seconds,Math.floor(Date.now()/60000))) return fail('limit',429);
  } catch {return fail('unavailable',503);}
  const data=new FormData();
  data.set('file',new Blob([bytes],{type:'audio/wav'}),'command.wav');
  data.set('model','saaras:v4');
  data.set('language_code',lang);
  data.set('mode','codemix');
  data.set('keyterms',JSON.stringify(TERMS));
  const controller=new AbortController();
  const stop=()=>controller.abort();
  request.signal.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(stop,timeout);
  let step='encode';
  try {
    if(request.signal.aborted) return fail('cancelled',408);
    const options={method:'POST',headers:{'api-subscription-key':key.trim()},
      body:data,signal:controller.signal,redirect:'manual'};
    // Supply a fixed length on edge runtimes that otherwise send chunked multipart.
    const multipart = new Response(data);
    const body = await multipart.arrayBuffer();
    const headers = new Headers(options.headers);
    headers.set('Content-Type',multipart.headers.get('Content-Type'));
    headers.set('Accept','application/json');
    step='send';
    const init={...options,headers,body};
    const res=send?await send(STT_URL,init):await fetch(STT_URL,init);
    step='receive';
    if(!res.ok) {
      if(res.status===429 || res.status===402) return fail('limit',429);
      // For diagnostics return a numeric provider status only. No headers,
      // upstream response body, transcription or credential enters error logs.
      return fail('provider-'+res.status,502);
    }
    let resp;
    try {resp=await res.json();} catch {return fail('provider-format',502);}
    if(controller.signal.aborted) return fail('timeout',504);
    const phrase=typeof resp?.transcript==='string'?resp.transcript.trim():'';
    if(!phrase) return fail('no-speech',422);
    if(phrase.length>700 || phrase.includes(key.trim())) return fail('invalid',502);
    return json({transcript:phrase});
  } catch (err) {
    if (controller.signal.aborted) return fail('timeout',504);
    const reason=String(err?.message||'');
    const tag=/ssl|tls|certificate/i.test(reason)?'tls':/network|fetch failed|connection/i.test(reason)?'network':
      /policy|denied|permitted|allowlist|forbidden|blocked/i.test(reason)?'restricted':
      /illegal invocation/i.test(reason)?'binding':/signal|abort/i.test(reason)?'interrupted':
      /dns|resolve/i.test(reason)?'dns':err instanceof TypeError?'type':'other';
    const summary=reason.replaceAll(key.trim(),'[redacted]').replace(/sk_[A-Za-z0-9_-]+/g,'[redacted]').slice(0,160);
    console.error('Speech request failed',step,tag,summary);
    return fail(step+'-'+tag,502);
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener('abort',stop);
  }
}
