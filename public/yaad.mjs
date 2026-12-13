import { normalize, isExplicitConfirmation, processCommand } from './core.mjs';
import { fieldsFor, garmentLabel } from './garments.mjs';
import { displayNumber } from './slip.mjs';
import { hasDraftDetails, deskCommand } from './workday.mjs';
import { parseYaad, findYaad, suggestYaad } from './yaad-search.mjs';

// An approval is a pointer to a confirmed version. Never copy measurements
// into another customer index, and never assume that delivery meant approval.
export const sameFit=(a,b)=>!!a && !!b && a.id===b.id && a.version===b.version;
export const validTag=s=>typeof s==='string' && s.length<=80 && s.trim()===s &&
  !/[<>\p{Cc}\p{Cf}]/u.test(s) && (s.match(/\p{Nd}/gu)?.length??0)<7;
export const fitRef=({id,version})=>({id,version});
export function approved(state) {
  const byId=new Map(state.orders.map(o=>[o.id,o]));
  return (state.approvedFits||[]).map(ref=>{
    const fit=byId.get(ref.id)?.versions[ref.version-1];
    if(fit?.version===ref.version && fit.basis==='finished')return {...fit,...ref};
  }).filter(Boolean);
}
export const stamp=f=>f.id+' v'+f.version;
export function fitName(f,hi=false) {
  return [f.customer,garmentLabel(f,hi),f.label,stamp(f)].filter(Boolean).join(' · ');
}
export const measurementsOf=(f,hi=false)=>fieldsFor(f).map(k=>(hi?k.hi:k.label)+' '+displayNumber(f.measurements[k.key])+'″').join(' · ');

export function forgetPrompt(input) {
  const state={...input};
  for(const key of ['memory','daily','dailyPending','nameUnclear','fabricConversion']) delete state[key];
  return state;
}
const cancel=/^(?:cancel|cancel that|never mind|no|no thanks|rehne do|nahi|nahin|रद्द करो|नहीं|रहने दो)$/u;
export function memoryCommand(input,raw,context) {
  const {source,now,language,ui}=context, hi=language==='hi';
  const t=(a,b)=>hi?b:a;
  const old=input.memory, current=input.orders.find(o=>o.id===input.selectedOrderId);
  const text=normalize(raw).replace(/[.!,।]+$/u,'').trim();
  const all=approved(input);
  const base={...forgetPrompt(input),lastTranscript:raw,pendingConfirmation:false,needsClarification:[],
    pendingChoice:null,pendingField:null,pendingAdjustment:null};
  const result=(kind,message,extra={})=>({...base,message,lastIntent:'memory',memory:{kind,...extra}});
  const fail=()=>result('info',t('I couldn’t match that fit. Give the garment and name, or choose a preferred fit.',
    'पसंद का नाप नहीं मिला। नाम और कपड़ा बोलें या पसंद का नाप चुनें।'));
  if(old && cancel.test(text))return result('info',t('Cancelled. Nothing changed.','रद्द किया। कोई बदलाव नहीं हुआ।'));
  if(old?.kind==='approve'||old?.kind==='remove'){
    if(isExplicitConfirmation(raw)&&!raw.includes('？')){
      const ref=old.ref;
      if(!(new Date(now).getTime()>=old.started && new Date(now).getTime()-old.started<120000)) return result('info',t('Please choose the fit again.','कृपया नाप फिर से चुनें।'));
      const remove=old.kind==='remove';
      if(input.draft || (remove?!all.some(f=>sameFit(f,ref)):(!sameFit(current,ref)||current.basis!=='finished')) ||
        !validTag(old.label))return fail();
      const rest=(input.approvedFits||[]).filter(p=>!sameFit(p,ref));
      const out=result('done',remove?t('Removed from preferred fits. The slip is unchanged.','पसंद से हटाया। पर्ची नहीं बदली।'):
        t('Remembered '+fitName({...current,label:old.label})+'.','पसंद का नाप सहेजा। '+fitName({...current,label:old.label},true)));
      out.approvedFits=remove?rest:[{...ref,label:old.label,at:new Date(now).toISOString()},...rest];
      return out;
    }
    if(/^(?:yes|haan|ठीक|हाँ|हां|पक्का|confirm)\??$/u.test(text))return result(old.kind,input.message,old);
  }
  let intent=source==='controls' && ui ? ui : parseYaad(raw);
  if(old?.kind!=='found' && /^repeat this fit(?:ting)?$/u.test(text) && !ui)return null;
  let chosen;
  if(old?.kind==='choices' && !ui){
    const index=new Map(all.map(f=>[stamp(f),f]));
    const choices=old.refs.map(ref=>index.get(stamp(ref))).filter(Boolean);
    const byPosition=['first|one|1|पहला|pehla','second|two|2|दूसरा|doosra','third|three|3|तीसरा|teesra'].findIndex(p=>
      new RegExp('^(?:the )?(?:'+p+')(?: one| वाला| wala)?$','u').test(text));
    if(byPosition>=0)chosen=choices[byPosition];
    else if(/^n\s*\d+$/u.test(text)){
      const matches=choices.filter(f=>+f.id.slice(1)===+text.slice(1).trim());
      if(matches.length===1)chosen=matches[0];
      else return result('choices',input.message,old);
    }
    if(byPosition>=0&&!chosen || !chosen&&!intent&&/^(?:confirm|yes|हाँ|पक्का)$/u.test(text))return result('choices',input.message,old);
    if(chosen)intent={...old.intent,action:old.intent.action==='repeat'?'repeat':'find'};
  }
  if(!intent)return null;
  if(intent.invalid||raw.length>700)return fail();
  if(hasDraftDetails(input.draft))return result('info',t('Finish or discard this draft first. Your readings are still here.',
    'पहले यह ड्राफ्ट पूरा करें या हटाएँ। आपके नाप सुरक्षित हैं।'));
  if(['remember','forget'].includes(intent.action)){
    const remove=intent.action==='forget';
    const active=old?.kind==='found'?all.find(f=>sameFit(f,old.ref)):null;
    const target=remove?(intent.ref?all.find(f=>sameFit(f,intent.ref)):active||all.find(f=>sameFit(current,f))):current;
    if(!target || input.draft || (intent.customer||intent.garment||intent.id) && !findYaad([target],intent).length ||
      (!remove && active && !sameFit(active,target)))return result('info',t('Open the correct saved slip first.','पहले सही पर्ची खोलें।'));
    if(target.basis!=='finished')return result('info',t('Open a finished slip, or choose “Alter this order” and enter the measured finished sizes. Review and confirm before remembering the fit.',
      'तैयार कपड़े की पर्ची खोलें या पर्ची में बदलाव करके तैयार कपड़े का नाप दर्ज करें। पहले नाप जाँचकर पक्का करें।'));
    const existing=all.find(f=>sameFit(f,target));
    const label=(intent.label??existing?.label??'').trim();
    if(!validTag(label))return result('info',t('Use a short label, for example “Blue Diwali”.','छोटा नाम दें, जैसे “नीला दिवाली”।'));
    const name=fitName({...target,label},hi);
    return result(remove?'remove':'approve',remove?t('Remove '+name+' from preferred fits? Say confirm or cancel.',
      name+' को पसंद से हटाएँ? पक्का या रद्द करो बोलें।'):t('Did the customer approve '+name+' after trying it on? Say confirm or cancel.',
      'क्या ग्राहक को पहनकर यह नाप पसंद आया? '+name+'। पक्का या रद्द करो बोलें।'),{ref:fitRef(target),label,started:new Date(now).getTime()});
  }
  const scoped=intent.id||intent.customer||intent.garment||intent.query;
  let matches;
  if(chosen)matches=[chosen];
  else if(intent.ref)matches=all.filter(f=>sameFit(f,intent.ref));
  else if(intent.action==='repeat'&&!scoped){
    const ref=old?.kind==='found'?old.ref:current;
    matches=all.filter(f=>sameFit(f,ref));

  }else matches=findYaad(all,intent);
  if(!matches.length && scoped && !intent.ref){
    const options=suggestYaad(all,intent);
    if(options.length) {
      const heard=options.slice(0,3).map(f=>fitName(f,hi)).join(', ');
      return result('choices',t('Did you mean '+heard+'? Say “first one” or choose the right fit.',
        'क्या आपका मतलब '+heard+' है? “पहला वाला” बोलें या सही नाप चुनें।'),{refs:options.map(fitRef),intent});
    }
  }
  if(!matches.length) return all.length?fail():result('info',t('No preferred fits yet. Open a finished slip and say “Remember this fit”.',
    'अभी कोई पसंद का नाप नहीं है। तैयार कपड़े की पर्ची पर बोलें “यह फिट याद रखो”।'));
  if(matches.length>1){
    const list=matches.slice(0,3).map(f=>f.id+' '+(f.label||f.customer)+' v'+f.version).join(', ');
    return result('choices',t('Which preferred fit? ','कौन सा नाप लें? ')+list+t('. Say the slip number or choose below.','। पर्ची का नंबर बोलें या नीचे चुनें।'),
      {refs:matches.map(fitRef),intent});
  }
  const fit=matches[0], ref=fitRef(fit);
  if(intent.action==='find'){
    // A preview may refer to a superseded version. Never present the latest
    // saved slip as that earlier version or offer edits to the old version.
    return {...result('found',fitName(fit,hi)+t('. Say “Repeat preferred fit” to start a new order.',
      '। नया ऑर्डर बनाने के लिए बोलें “इसी फिट में बनाओ”।'),{ref,returnId:input.selectedOrderId}),selectedOrderId:null,draft:null,undoStack:[]};
  }
  if(intent.action!=='repeat')return fail();
  // Reuse the repeat invariant on the pinned snapshot. Restore the actual
  // order list synchronously before any edits. Do not inherit a phone number.
  const original=base.orders.find(o=>o.id===fit.id);
  const sourceOrder={...original,...original.versions[fit.version-1]};
  const temp={...base,draft:null,orders:base.orders.map(o=>o.id===fit.id?sourceOrder:o)};
  let out=processCommand(temp,'repeat order '+fit.id,context);
  if(out.lastIntent!=='repeat'||out.draft.copiedFrom.version!==fit.version)return fail();
  out.orders=base.orders;
  const undoStack=out.undoStack;
  for(const cmd of [intent.edit,intent.notes?'note '+intent.notes:''].filter(Boolean)){
    const next=deskCommand(out,cmd,null,context);
    if(!next.draft||!['draft','unchanged'].includes(next.lastIntent)||next.pendingCheck||next.needsClarification?.length||
       next.draft.customer!==fit.customer || next.orders.length!==base.orders.length){
      return result('info',t('Repeat the preferred fit first. Then give the change separately. No draft started.',
        'पहले पसंद का नाप लें, फिर बदलाव अलग बोलें। ड्राफ्ट नहीं बना।'));
    }
    out=next;
  }
  return {...out,undoStack,lastTranscript:raw,lastIntent:'repeat',message:t('New order from '+fitName(fit)+'. Check the measurements before saving.',
    fitName(fit,true)+' से नया ऑर्डर। सेव करने से पहले नाप जाँचें।'),memory:{kind:'used',ref}};
}
