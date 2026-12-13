import { normalize, measurementMentions, parseNumber, unsupportedMeasurementScope } from './core.mjs';
import { fieldsFor, garmentLabel, garmentMentions, maxInches } from './garments.mjs';
import { deskCommand, hasDraftDetails } from './workday.mjs';

// A suggestion may clean up spoken grammar. Numbers, fields, customer identity,
// the decision to start a new order and permission to save stay under local control.
const blocked = /[?？@<>{}\u0000-\u001f]|https?:|sk[_-]|\d{7}|\d\s*[-–—]\s*\d|(?:^|[^\p{L}\p{M}])(?:cm|cms|centimet\w*|feet|foot|yards?|metre\w*|meter\w*|mm|सेमी|सेंटीमीटर|सेंटीमेटर|फुट|फ़ुट|मीटर|गज|either|or|ya|yaa|या|maybe|perhaps|around|approximately|about|लगभग|शायद|left|right|बाएं|दाएं|बायाँ|दायाँ|नहीं|मत|nahi|nahin|no|not|except|minus|plus|reduce|decrease|increase|shorter|longer|less|more|add|subtract|shorten|lengthen|kam|zyada|jyada|kammi|बढ़ाओ|घटाओ|कम|ज्यादा|ज़्यादा|save|confirm|undo|discard|delete|repeat|copy|edit|show|cancel|previous|last|earlier|old|remove|deliver\w*|tomorrow|today|yesterday|कल|आज|परसों|पक्का|सेव|रद्द|पुराना|पुरानी|पिछला|पिछली|पहले|रिपीट|बदलाव|वापस|दिखाओ|ignore|instruction\w*|prompt|system|json)(?![\p{L}\p{M}])/iu;
const fresh=/(?:^|[^\p{L}\p{M}])(?:new|naya|nayi|customer|name|naam|order|नया|नई|नाम|ग्राहक|कस्टमर|ऑर्डर)(?![\p{L}\p{M}])/u;
const suffix=/[\s,।;]+(?:and\s+|और\s+|aur\s+)?(?:notes?|नोट|नोट्स|stitching note)(?:\s+is)?[\s:,-]+(.+)$/iu;
const trim=s=>s.trim().replace(/[.,।;]+$/u,'').trim();
const tag=x=>x?.key==='dueDate';

// Parse the numeric spans independently, including spoken quarter inches. The
// remote response must agree with every field and every value, in speech order.
export function spokenNumbers(text){
  const words=[...text.matchAll(/\d+\/\d+|\d*\.\d+|\d+|[¼½¾]|[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu)];
  const out=[];
  for(let i=0;i<words.length;i++){
    const start=words[i].index;
    for(let j=Math.min(i+6,words.length-1);j>=i;j--){
      const end=words[j].index+words[j][0].length;
      const raw=text.slice(start,end);
      if(/[,;।]/.test(raw))continue;
      const value=parseNumber(raw);
      if(!Number.isFinite(value))continue;
      i=j;
      // Hindi auxiliary verbs and articles are not independent sizes.
      if(/^(?:ek|एक|one)$/u.test(raw)&&(garmentMentions(text.slice(end).trimStart())[0]?.index===0||/^\s+(?:नया|नयी|कुर्ता|kurta|naya|new|ऑर्डर|order)/u.test(text.slice(end))))break;
      if(/^(?:do|दो)$/u.test(raw)&&/(?:कर|रख|लिख|बना|लगा|करके|करवा|kar|rakh|likh|bana)\s+$/u.test(text.slice(0,start)))break;
      out.push({start,end,value});break;
    }
  }
  return out;
}
function grounded(text,marks,garment){
  const numbers=spokenNumbers(text);
  if(!marks.length||numbers.length!==marks.length||marks.length>fieldsFor(garment).length||
      new Set(marks.map(m=>m.key)).size!==marks.length)return null;
  for(let i=0;i<marks.length;i++){
    const n=numbers[i],m=marks[i];
    if(n.value<1 || n.value>maxInches(garment,m.key) || !Number.isInteger(n.value*4))return null;
    if(n.start<(marks[i-1]?.end??0)||n.end>(marks[i+1]?.index??text.length))return null;
    // An unconsumed extra quantity cannot cross a field label.
    if(m.index<(numbers[i-1]?.end??0)||m.end>(numbers[i+1]?.start??text.length))return null;
  }
  return numbers.map(({value},i)=>({field:marks[i].key,inches:value}));
}

function attachNote(state,result,note,raw,context){
  if(!note)return result;
  if(result.lastIntent!=='draft'||!result.draft)return null;
  const next=deskCommand(result,'note '+note,null,context);
  if(next.lastIntent!=='draft'||next.draft?.notes!==note)return null;
  // One spoken instruction must also undo in one step.
  next.undoStack=result.undoStack;
  next.lastTranscript=raw;
  return next;
}

// An unlabelled, conversational reply is eligible only when one field is
// unambiguously in focus. Never send a name, previous sizes or order history.
function contextualAnswer(state, raw, garment, original, context) {
  const d=state.draft, text=normalize(raw);
  if (!d?.customer || d.orderId || d.copiedFrom || state.pendingConfirmation ||
      state.selectedOrderId || (!state.pendingField && state.needsClarification?.length) ||
      text.length>130 || blocked.test(text) || fresh.test(text) ||
      unsupportedMeasurementScope(text,garment) || garmentMentions(text).length ||
      /[+−\-/%"']|(?:\s|^)(?:and|or|aur|और|या|point|दशमलव|साढ़े|सवा|पौने|by|की|का|of|to|actually|मतलब)$/u.test(text)) return;
  const missing=fieldsFor(garment).filter(f=>!Number.isFinite(d.measurements[f.key]));
  const field=state.pendingField ? missing.find(f=>f.key===state.pendingField)?.key :
    (missing.length===1 ? missing[0].key : null);
  if (!field) return;
  // Ignore “one” only when it's part of a demonstrative, not another reading.
  const reply=text.replace(/\b(this|that) one\b/gu,'$1');
  const numbers=spokenNumbers(reply);
  if(numbers.length!==1)return;
  const {start,end,value}=numbers[0];
  if(value<1||value>maxInches(garment,field)||!Number.isInteger(value*4))return;
  const words=(reply.slice(0,start)+' '+reply.slice(end)).replace(/[.,!।]/gu,' ').trim().split(/\s+/u);
  // Closed vocabulary for neutral filler. Phone numbers, notes, dates, unknown
  // garment parts, names and alternative readings never reach this path.
  const filler=/^(?:it|this|that|one|is|should|will|be|can|you|please|exactly|yes|just|only|for|here|there|i|want|would|like|to|make|keep|set|put|take|at|as|inch|inches|the|value|measurement|final|fine|okay|ok|isko|ise|usko|iska|uska|ye|yeh|vo|woh|hai|rakho|rakhna|hi|bas|bilkul|karna|kar|dijiye|na|इसको|उसको|इसे|उसे|इसका|उसका|ये|वो|यह|वह|है|होगा|रखो|रखना|रखिए|रख|करना|कर|दीजिए|दीजिये|इंच|ही|बस|बिल्कुल|जी|ठीक|सिर्फ|सिर्फ़)$/u;
  if(!words.every(w=>filler.test(w))||!words.some(w=>/^(?:this|that|it|value|measurement|isko|usko|ise|iska|uska|ye|yeh|vo|woh|इसको|उसको|इसे|उसे|इसका|उसका|ये|वो|यह|वह)$/u.test(w)))return;
  const question='What is the '+fieldsFor(garment).find(f=>f.key===field).label.toLowerCase()+' in inches?';
  const retry={...original,pendingField:field,message:question,needsClarification:[question]};
  return {result:retry,text,garment,expectedField:field,resolve(answer){
    if(answer?.customer!=='' || answer.fields?.length!==1 || answer.fields[0]?.field!==field ||
        answer.fields[0]?.inches!==value)return retry;
    const next=deskCommand(state,field+' '+value,null,context);
    if(next.lastIntent!=='draft'||next.draft?.measurements[field]!==value||
        next.draft.customer!==d.customer || next.draft.garment!==d.garment ||
        next.pendingConfirmation || next.needsClarification?.length) return retry;
    next.lastTranscript=raw;
    return next;
  }};
}


export function fitAttempt(state,raw,asked,context){
  const original=deskCommand(state,raw,asked,context);
  const base={result:original};
  if(context.source==='controls'||original.lastIntent!=='clarify'||!raw||raw.length>700||
    state.pendingChoice||state.pendingCheck||state.pendingAdjustment||original.pendingChoice||
    original.pendingCheck?.proposed!=null||original.pendingCheck?.multiple)return base;
  const tail=raw.match(suffix);
  const note=tail?trim(tail[1]):'';
  const body=trim(tail?raw.slice(0,tail.index):raw);
  if(note && (note.length>300||measurementMentions(note).length||/[\r\n<>]/u.test(note)))return base;
  const pieces=garmentMentions(normalize(body));
  const garment=pieces[0]?.key??state.draft?.garment??'kurta';
  if(pieces.some(p=>p.key!==garment))return base;
  if(hasDraftDetails(state.draft)&&garment!==state.draft.garment)return base;
  const tags=measurementMentions(body,garment);
  if(!tags.length && !note && !pieces.length) return contextualAnswer(state,raw,garment,original,context)??base;
  if(!tags.some(m=>!tag(m)))return base;
  if(note){
    const local=deskCommand(state,body,asked,context);
    const result=attachNote(state,local,note,raw,context);
    if(result)return {result};
  }
  let text=normalize(body),due='';
  if(tags.some(tag)){
    const last=tags.at(-1);
    if(!tag(last)||tags.filter(tag).length!==1)return base;
    due=trim(text.slice(last.end));
    if(!/^(?:tomorrow|today|आज|aaj|\d{4}-\d{2}-\d{2})$/u.test(due))return base;
    text=trim(text.slice(0,last.index));
    tags.pop();
  }
  if(blocked.test(text)||unsupportedMeasurementScope(text,garment)||/[\+\-]\s*\d|(?:\d|[¼½¾])\s*'|(?:^|\s)(?:note|नोट|notes|basis|body|finished|garment size|date|कल)(?:\s|$)/u.test(text)||
    /(?:\s|^)(?:and|or|aur|और|या|point|दशमलव|साढ़े|सवा|पौने|by|की|का|of|to|actually|मतलब)$/u.test(text))return base;
  const expected=grounded(text,tags,garment);
  if(!expected)return base;
  const head=trim(text.slice(0,tags[0].index));
  const existing=state.draft?.customer;
  const active=hasDraftDetails(state.draft);
  // A recognizer can split a name into an article and a stray word. Do
  // not infer the customer's identity or send the fragment for guessing.
  if(!active && !state.selectedOrderId && !due && !note && pieces.length===1 &&
    original.message.startsWith('Please state only the customer name') &&
    text.slice(0,pieces[0].index).trim()==='new' &&
    /^for a [a-z]{2,24}$/u.test(trim(text.slice(pieces[0].end,tags[0].index)))){
    const retry=deskCommand(state,'new '+garmentLabel(garment)+', '+text.slice(tags[0].index),null,context);
    if(retry.lastIntent==='draft' && retry.draft?.garment===garment && !retry.draft.customer &&
      expected.every(v=>retry.draft.measurements[v.field]===v.inches)){
      retry.lastTranscript=raw;
      retry.nameUnclear=true;
      return {result:retry};
    }
    return base;
  }
  if((active && fresh.test(text)) || (state.selectedOrderId && !state.draft && !fresh.test(head)))return base;
  return {result:original,text,garment,resolve(reply){
    if(!reply||!Array.isArray(reply.fields)||reply.fields.length!==expected.length||
        !expected.every(({field,inches},i)=>reply.fields[i]?.field===field&&reply.fields[i]?.inches===inches))return original;
    const customer=normalize(reply.customer);
    if(customer){
      if(!/^[\p{L}\p{M}][\p{L}\p{M} ’'-]{0,59}$/u.test(customer)||
        !(' '+text.replace(/[,!.:]/g,' ')+' ').includes(' '+customer+' ')||
        garmentMentions(customer).length||measurementMentions(customer,garment).length||spokenNumbers(customer).length||
        (existing&&normalize(existing)!==customer))return original;
    }else if(fresh.test(text)||/\b(?:for|ke liye)\b|के लिए/u.test(head))return original;
    if(!customer && /(?:^|\s)(?:naam|name|customer|नाम|ग्राहक|कस्टमर|के लिए|ke liye)(?:\s|$)/u.test(text))return original;
    if(!customer&&state.selectedOrderId&&!state.draft)return original;
    const newJob=!active && (pieces.length || !state.draft || !!state.selectedOrderId);
    const prefix=customer&&!existing?(newJob?'new '+garmentLabel(garment)+' for ':'customer ')+customer+', ':
      newJob&&pieces.length?'new '+garmentLabel(garment)+', ':'';
    const canonical=prefix+expected.map(v=>v.field+' '+v.inches).join(', ')+(due?', due '+due:'');
    const candidate=deskCommand(state,canonical,null,context);
    if(candidate.lastIntent!=='draft'||!candidate.draft||candidate.draft.garment!==garment||candidate.pendingConfirmation||
      !expected.every(({field,inches})=>candidate.draft.measurements[field]===inches))return original;
    if(existing&&candidate.draft.customer!==existing)return original;
    if(customer&&normalize(candidate.draft.customer)!==customer)return original;
    candidate.lastTranscript=raw;
    return attachNote(state,candidate,note,raw,context)??original;
  }};
}

// The edge limits model time separately. Allow for the network round trip on mobile.
export async function requestFit(plan,signal,send=fetch,ms=10500) {
  const controller=new AbortController(),stop=()=>controller.abort();
  if(signal.aborted)return plan.result;
  const timer=setTimeout(stop,ms);
  signal.addEventListener('abort',stop,{once:true});
  try{
    const res=await send('/api/interpret',{method:'POST',mode:'same-origin',redirect:'error',
      referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},cache:'no-store',
      body:JSON.stringify({text:plan.text,
        ...(plan.garment && plan.garment!=='kurta'?{columns:fieldsFor(plan.garment).map(f=>f.key)}:{}),
        ...(plan.expectedField?{expectedField:plan.expectedField}:{})}),signal:controller.signal});
    if(res.ok){
      const answer=await res.json();
      if(!controller.signal.aborted)return plan.resolve(answer);
    }
  }catch{/* Keep the local clarification and original words available. */}
  finally{clearTimeout(timer);signal.removeEventListener('abort',stop);}
  return plan.result;
}
