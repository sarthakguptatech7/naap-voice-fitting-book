import { memoryCommand, approved, forgetPrompt, fitRef, stamp, sameFit } from './yaad.mjs';
import { dailyCommand } from './daybook.mjs';
import { normalize, parseInspection } from './core.mjs';
import { fieldsFor } from './garments.mjs';
import { deskCommand } from './workday.mjs';
import { fitAttempt } from './interpret.mjs';

function baseline(s) {
  const d=s.draft;
  if(!d?.customer || !s.approvedFits?.length)return;
  const fits=approved(s).filter(f=>f.garment===d.garment && normalize(f.customer)===normalize(d.customer));
  if(!fits.length)return;
  if(d.copiedFrom&&!d.orderId) {
    const f=fits.find(f=>f.id===d.copiedFrom.orderId&&f.version===d.copiedFrom.version);
    if(f)return {fit:f,explicit:true};
  }
  if(d.orderId){
    const f=fits.find(f=>f.id===d.orderId&&f.version===d.baseVersion);
    if(f)return {fit:f,explicit:true};
  }
  // A matching name may prompt a recheck. It must never silently fill a
  // field or imply identity. Never collapse different people or versions.
  if(d.basis==='body')return;
  const candidates=fits.filter(f=>!d.mobile||!f.mobile||d.mobile===f.mobile);
  if(candidates.length===1)return {fit:candidates[0],explicit:false};
}

const ticket=(f,k,v)=>[f.id,f.version,k,v].join('/');
export function checkAgainstHistory(s,hi=false) {
  delete s.fitHold;
  const d=s.draft;
  if(!d||!s.approvedFits?.length){delete s.checkedSizes;return s;}
  const ref=baseline(s);
  if(ref && !ref.explicit && d.basis!=='finished' && s.pendingConfirmation) {
    s.pendingConfirmation=false;
    s.lastIntent='askBasis';
    s.message=hi?'इसी नाम से तैयार कपड़े का नाप है। ये नाप शरीर के हैं या तैयार कपड़े के?':
      'There’s a preferred fit under this name. Did you measure the body or a finished garment?';
    return s;
  }
  if(!ref||d.basis!=='finished'){delete s.checkedSizes;return s;}
  const {fit,explicit}=ref;
  const keys=fieldsFor(d);
  const accepted=keys.map(f=>ticket(fit,f.key,d.measurements[f.key])).filter(x=>s.checkedSizes?.includes(x));
  s.checkedSizes=accepted;
  if(s.pendingCheck||s.pendingChoice||s.needsClarification?.length||s.pendingAdjustment)return s;
  for(const field of keys){
    const key=field.key, before=fit.measurements[key], value=d.measurements[key];
    if(!Number.isFinite(value)||accepted.includes(ticket(fit,key,value)))continue;
    // Heuristics, not tailoring rules. Check a large difference in proportion
    // to the approved fit. Avoid fixed inch thresholds on long draped cloth.
    const gap=Math.abs(value-before);
    if(gap<=Math.max(2,before*.075)&&gap<=before*.12)continue;
    const label=hi?field.hi:field.label;
    s.fitHold={ref:fitRef(fit),key,before,value,explicit};
    s.pendingConfirmation=false;
    s.lastIntent='fitHold';
    s.message=hi?
      (explicit?'पसंद का नाप ':'इसी नाम की पर्ची ')+stamp(fit)+' में '+label+' '+before+' इंच है। अभी '+value+' सुना। '+label+' फिर बोलें।':
      (explicit?'Preferred fit ':'Same name on ')+stamp(fit)+' has '+label.toLowerCase()+' '+before+'. I heard '+value+'. Repeat the final '+label.toLowerCase()+' in inches.';
    break;
  }
  return s;
}

function answerHold(state,raw,context){
  const c=state.fitHold, hi=context.language==='hi', d=state.draft;
  const text=normalize(raw).replace(/[।,.!]+$/u,'').trim();
  if(/^(?:undo|discard draft|cancel draft|वापस|ड्राफ्ट हटाओ|ड्राफ्ट रद्द करो|basis .+|garment .+)$/u.test(text))return null;
  const value=/^(?:keep previous|पहले जैसा रखो|पुराना रखो)$/u.test(text)&&c.explicit ? c.before :
    parseInspection(cleanAnswer(text),c.key,d).value;
  const fit=baseline(state)?.fit;
  if(!Number.isFinite(value)||!sameFit(fit,c.ref)||c.value!==d.measurements[c.key]||/[?？]/u.test(raw))
    return {...state,pendingConfirmation:false,lastTranscript:raw};
  const next={...state,checkedSizes:[...(state.checkedSizes||[])],lastTranscript:raw,pendingConfirmation:false,
    pendingField:null,needsClarification:[],lastIntent:'draft'};
  if(value===c.value)next.checkedSizes.push(ticket(fit,c.key,value));
  else {
    const snapshot={...d};
    delete snapshot.mobile;
    next.undoStack=[...state.undoStack.slice(-19),{draft:snapshot,selectedOrderId:state.selectedOrderId}];
    next.draft={...d,measurements:{...d.measurements,[c.key]:value}};
  }
  const field=fieldsFor(d).find(f=>f.key===c.key);
  next.message=hi?field.hi+' '+value+' इंच। सेव करने से पहले नाप सुनें।':field.label+' '+value+' inches. Review before saving.';
  next.audit=[...state.audit.slice(-99),{action:'draft',source:context.source,at:new Date(context.now).toISOString(),detail:{restated:c.key}}];
  return checkAgainstHistory(next,hi);
}

function cleanAnswer(s) {
  return s.replace(/^(?:(?:actually|just|bas|बस|सिर्फ)[, ]+)/u,'')
    .replace(/\s+(?:only|hi hai|hi|ही है|ही|ही रखो|hi rakho|बस|hai)$/u,'').trim();
}

// All input paths (including an accepted interpretation) pass this barrier.
// Neither the model nor a review command can dismiss a measurement question.
export function bookAttempt(input,raw,asked,context={}) {
  const ctx={source:'text',now:new Date(),language:'en',...context};
  const hi=ctx.language==='hi';
  let state=forgetPrompt(input);
  if(input.fitHold){
    const held=answerHold(state,raw,ctx);
    if(held)return {result:held};
    delete state.fitHold;
  }
  if(!input.pendingCheck && !input.fitHold){
    const day=dailyCommand({...state,dailyPending:input.dailyPending},raw,ctx.now,ctx);
    if(day)return {result:day};
    const memory=memoryCommand(input,raw,ctx);
    if(memory)return {result:checkAgainstHistory(memory,hi)};
  }
  if(input.lastIntent==='askBasis'){
    const basis=normalize(raw).replace(/[,.!]+$/u,'');
    if(/^(?:body|the body|body measurements|शरीर|बॉडी|बदन|sharir|badan)$/u.test(basis))raw='basis body';
    if(/^(?:(?:a |the )?finished(?: garment)?|garment|कपड़ा|तैयार कपड़ा|तैयार कपड़े का|kapda|taiyar kapda)$/u.test(basis))raw='basis finished';
  }
  if(input.pendingCheck&&/[?？]/u.test(raw))return {result:{...state,lastTranscript:raw,pendingConfirmation:false}};
  const answer=input.pendingCheck&&!/[?？]/u.test(raw)?cleanAnswer(normalize(raw).replace(/[,.!]+$/u,'').trim()):raw;
  const plan=ctx.source==='controls'?{result:deskCommand(state,answer,asked,ctx)}:fitAttempt(state,answer,asked,ctx);
  const guard=out=>{
    if(out.lastIntent==='basis'&&out.draft?.basis!=='finished' && (baseline(state)?.explicit || baseline(out)?.explicit)) {
      const message=hi?'यह पसंद तैयार कपड़े की है। शरीर का नाप लेने के लिए नया ऑर्डर शुरू करें।':
        'This preferred fit uses finished measurements. Start a fresh order to take body measurements.';
      return {...state,needsClarification:[message],pendingConfirmation:false,lastTranscript:raw,message,lastIntent:'basisConflict'};
    }
    if(out.pendingCheck || answer!==raw)out.lastTranscript=raw;
    const held=state.pendingCheck;
    if(held&&!out.pendingCheck && out.lastIntent==='unchanged'&&!out.needsClarification?.length){
      const field=fieldsFor(out.draft??out.orders.find(o=>o.id===out.selectedOrderId)).find(f=>f.key===held.key);
      if(field){
        out.lastIntent='readingChecked';
        out.message=hi?field.hi+' '+held.before+' इंच ही रखा।':field.label+' kept at '+held.before+' inches.';
      }
    }
    if(held?.proposed!=null && !out.pendingCheck && out.draft?.measurements[held.key]===held.proposed &&
        out.audit.at(-1)?.detail?.restated===held.key){
      const match=baseline(out);
      if(match)out.checkedSizes=[...(out.checkedSizes||[]),ticket(match.fit,held.key,held.proposed)];
    }
    return checkAgainstHistory(out,hi);
  };
  const result=guard(plan.result);
  return plan.text?{...plan,result,resolve:reply=>guard(plan.resolve(reply))}:{result};
}
