import { createInitialState, isExplicitConfirmation, normalize, processCommand } from './core.mjs';
import { dayOffset, dueLabel, hasDraftDetails, listOrders, localDay } from './workday.mjs';
import { garmentLabel, garmentMentions } from './garments.mjs';

// Use the shop calendar and the same queue as the order book. A daily answer
// never needs to send the shop's records to a language model.
const weekdays = [
  ['sunday','ravivar','रविवार','संडे'],
  ['monday','somvar','somvaar','सोमवार','मंडे'],
  ['tuesday','mangalvar','मंगलवार','ट्यूसडे'],
  ['wednesday','budhvar','बुधवार','वेडनेसडे'],
  ['thursday','guruvar','guruwar','गुरुवार','बृहस्पतिवार','थर्सडे'],
  ['friday','shukravar','शुक्रवार','फ्राइडे'],
  ['saturday','shanivar','shaniwar','shanivaar','शनिवार','सैटरडे']
];

function question(text,today) {
  // Keep date setters, notes, names, starting a job and measurement readings
  // in the fitting engine, including the terse "due today".
  if (/^(?:new|naya|nayi|नया|नई|नयी|customer|ग्राहक|note|notes|नोट|set|change|basis|date|तारीख|delivery date|repeat|alter|edit|mark|confirm|पक्का|save|remember|याद) /u.test(text) ||
      /^(?:due|delivery|डिलीवरी|डिलिवरी) (?:today|tomorrow|आज|कल|aaj|kal)$/u.test(text) ||
      /\d|[¼½¾]/u.test(text)) return;
  const s = text.replace(/[-,]/gu,' ').replace(/\s+/gu,' ').trim();
  if(/^(?:morning brief|day plan|daily summary|din ka hisab|दिन का हिसाब)$/u.test(s)) return {kind:'date',date:today};
  const tokens = new Set(s.split(' '));
  const any = (...words) => words.some(word=>tokens.has(word));
  // A shop-wide total would be misleading for a request about a specific
  // garment, a named customer's previous fit or a different order status.
  if(any('fit','fits','fitting','fittings','preferred','approved','yaad','forget','फिट','नाप','फिटिंग','पसंद','याद','delivered','डिलीवर','reopen','reopened','mark','मार्क') ||
    /(?:^| )(?!(?:today|tomorrow|what|who|where|how)'s )[a-z]+'s /u.test(s) || garmentMentions(s).length) return;
  const first = any('first','pehle','pahle','pehla','पहले','पहला','priority','next','अगला');
  const unfinished=/(?:not ready|(?:ready|तैयार|रेडी|taiyar|tayyar) (?:nahi|nahin|नहीं|नही))/u.test(s);
  const ready = !unfinished && (any('ready','uncollected','pickup','pickups','taiyar','tayyar','taiyaar','तैयार','रेडी','पिकअप') ||
    /(?:pick(?:ed)? up|lene nahi|लेने नहीं|लेने नही)/u.test(s));
  const late = any('late','overdue','delayed','देरी','लेट','बकाया','overdues');
  const pending = unfinished || any('unfinished','pending','baaki','baki','बाकी','पेंडिंग','बचा','बचे','left');
  const when = [
    any('today',"today's",'todays','aaj','aj','आज') && today,
    any('tomorrow',"tomorrow's",'tomorrows','kal','कल') && dayOffset(today,1),
    ...weekdays.map((names,i)=>any(...names) && dayOffset(today,(7+i-new Date(today).getUTCDay())%7)),
  ].filter(Boolean);
  if(when.length>1 || any('yesterday','था','थे','थी','tha','thi','thee','last')) return;
  const until = any('by','through','until','till','tak','तक');
  const asked = any('show','list','how','what',"what's",'whats','who',"who's",'which','whose','tell','kitne','kitna','kitni','kaun','kon','kya','dikhao','batao','सूची','लिस्ट','कितना','कितनी','कितने','कौन','क्या','दिखाओ','बताओ','बताइए');
  const jobs = any('orders','order','jobs','work','deliveries','delivery','pieces','garments','clothes','kaam','kam','kapde','काम','ऑर्डर','आर्डर','कपड़े','कपड़े','कपडे','डिलीवरी','डिलिवरी');
  if(!asked && !jobs && !(when.length && (pending || ready)) && !/^(?:overdue|late|uncollected|ready for pickup|pending)$/u.test(s)) return;
  if(first && (asked||jobs) && !ready && (!when.length || when[0]===today)) return {kind:'first'};
  if(ready && !pending && !late) return {kind:'ready',date:when[0]};
  if(late && !ready) return {kind:'late'};
  if(when.length) return {kind:until?'through':pending?'openDate':'date',date:when[0]};
  if(pending) return {kind:'pending'};
}

function answer(query,orders,today,hi,respond) {
  const t=(en,hindi)=>hi?hindi:en;
  const name=o=>hi?o.customer+' की पर्ची '+o.id:o.customer+'’s '+garmentLabel(o).toLowerCase();
  const work=listOrders(orders,{today,filter:'work'});
  const ready=listOrders(orders,{today,filter:'ready'});
  const late=work.filter(o=>o.dueDate && o.dueDate<today);
  const date=query.date;
  const day= date && dueLabel({dueDate:date,status:'ready'},today,hi);
  const summary=rows=>rows.length?' '+rows.slice(0,2).map(name).join(', ')+
    (rows.length>2?t(' and '+(rows.length-2)+' more',' और '+(rows.length-2)+' बाकी'):'')+t('.','।'):'';
  if(query.kind==='first') {
    const o=work[0];
    if(!o) return respond(t('Up next','अगला काम'),ready.length
      ? t('All stitching done. '+ready.length+' ready for pickup.','सिलाई पूरी है। '+ready.length+' पर्चियाँ लेने के लिए तैयार हैं।')
      : t('No work pending.','कोई काम बाकी नहीं है।'),ready);
    const days=(Date.parse(today)-Date.parse(o.dueDate))/86400000;
    const due=late.length ? t('Overdue by '+days+(days===1?' day':' days'),dueLabel(o,today,true))
      : dueLabel(o,today,hi);
    return respond(t('Start here','पहले यह करें'),
      t('Start with '+name(o)+', '+o.id+'. '+due+'.',name(o)+' पहले लें। '+due+'।'),[o]);
  }
  if(query.kind==='ready') {
    const rows=ready.filter(o=>!date || o.dueDate===date);
    const label=date?t('Due '+day+' · ',day+' · '):'';
    return respond(t('Ready for pickup','लेने के लिए तैयार'),label+t(rows.length+' ready for pickup.',rows.length+' तैयार हैं।')+summary(rows),rows);
  }
  if(query.kind==='late') return respond(t('Overdue','देर हो गई'),
    t(late.length+' overdue.',late.length+' पर्चियाँ देर से चल रही हैं।')+summary(late),late);
  if(query.kind==='openDate') {
    const rows=work.filter(o=>o.dueDate===date);
    return respond(t('Still to stitch','सिलाई बाकी'),
      t(day+' · '+rows.length+' to finish.',day+' · '+rows.length+' की सिलाई बाकी है।')+summary(rows),rows);
  }
  if(query.kind==='pending' || query.kind==='through') {
    const rows=work.filter(o=>!date || o.dueDate && o.dueDate<=date);
    const through=date?t(' by '+day,day+' तक '):'';
    return respond(t('Still to stitch','सिलाई बाकी'),
      t(rows.length+' to finish'+through+'.',through+rows.length+' की सिलाई बाकी है।')+summary(rows),rows);
  }
  // Keep pickup totals separate from unfinished work. Undated and delivered
  // slips do not count as due, and yesterday's backlog is never counted twice.
  const due=work.filter(o=>o.dueDate===date);
  const done=ready.filter(o=>o.dueDate===date);
  const backlog=date===today?late:[];
  const detail=t(day+' · '+due.length+' to finish, '+done.length+' ready for pickup.',
    day+' · '+due.length+' की सिलाई बाकी है, '+done.length+' तैयार हैं।')+
    (backlog.length?t(' '+backlog.length+' overdue.',' '+backlog.length+' पुराने काम भी बाकी हैं।'):'');
  return respond(t('Work due','काम की सूची'),detail+summary(backlog.length||due.length?[...backlog,...due]:done),[...backlog,...due,...done]);
}

function readyTarget(text) {
  if(/^(?:mark (?:this |this order |job |it )?(?:as )?ready|ready|job ready|तैयार|तैयार है|तैयार करो|taiyar|taiyar hai)$/u.test(text)) return '';
  return text.match(/^(?:mark|मार्क) (.+?) (?:as )?(?:ready|रेडी|तैयार)$/u)?.[1] ??
    text.match(/^(.+?) (?:ko |को )?(?:ready|रेडी|तैयार|taiyar|tayyar) (?:mark |मार्क )?(?:karo|kar do|करो|कर दो|कर दें|kar dena|कर देना)$/u)?.[1];
}

export function dailyCommand(state,raw,now=new Date(),{language='en',source='text'}={}) {
  if(typeof raw!=='string' || !raw.trim() || raw.length>240) return null;
  const text=normalize(raw).replace(/[.,!?？ ]+$/u,'').replace(/^please /u,'').replace(/ please$/u,'');
  const hi=language==='hi';
  const t=(en,hindi)=>hi?hindi:en;
  const respond=(title,detail,rows=[],dailyPending=null,base=state)=>({
    ...base,lastTranscript:raw,lastIntent:'daily',message:detail,pendingConfirmation:false,
    needsClarification:[],daily:{title,detail,ids:rows.map(o=>o.id)},dailyPending
  });
  const pending=state.dailyPending;
  const title=t('Mark ready','तैयार करें');
  const cancelled=()=>respond(title,t('No status changed.','किसी पर्ची की स्थिति नहीं बदली।'));
  const guarded=hasDraftDetails(state.draft) || state.fitHold || state.pendingCheck || state.pendingChoice ||
    state.pendingField || state.pendingAdjustment || state.pendingConfirmation;
  const time=new Date(now);
  if(pending && /^(?:cancel|stop|no|never mind|rehne do|रहने दो|रद्द करो|नहीं|nahi)$/u.test(text)) return cancelled();
  if(pending && isExplicitConfirmation(raw) && !/[?？]/u.test(raw)) {
    const o=state.orders.find(o=>o.id===pending.id);
    if(guarded || !o || o.status!=='open' || o.version!==pending.version || o.updatedAt!==pending.updatedAt ||
       o.customer!==pending.customer || o.garment!==pending.garment || pending.selected!==state.selectedOrderId ||
       !(time>=pending.at && time-pending.at<120000)) return cancelled();
    // Use the same audited status change as the original on-slip control.
    const updated=processCommand({...state,selectedOrderId:o.id,draft:null},'mark ready',{now:time,source});
    if(updated.lastIntent!=='ready') return cancelled();
    return respond(t('Ready for pickup','लेने के लिए तैयार'),t(o.customer+' · '+o.id+' is ready.',o.customer+' की पर्ची '+o.id+' तैयार है।'),[o],null,
      {...state,orders:updated.orders,audit:updated.audit});
  }
  if(/^(?:notes?|नोट|नोट्स|new|customer|ग्राहक|नया|नई|नयी|repeat|edit|alter|remember|याद) /u.test(text)) return null;
  const target=readyTarget(text);
  if(target!==undefined) {
    if(source==='controls') return null;
    if(/[?？]/u.test(raw) || /(?:^| )(?:not|no|nahi|nahin|mat|मत|नहीं|and|or|aur|ya|और|या|save|confirm|पक्का)(?: |$)/u.test(text)) return cancelled();
    if(guarded) return respond(title,t('Finish the open fitting or selection first.','पहले खुली पर्ची का काम या चुनाव पूरा करें।'));
    // Use the book's existing exact customer, garment and bilingual slip lookup
    // on a temporary state. Never pick a recent job on the user's behalf.
    const match=target ? processCommand({...createInitialState(),orders:state.orders},'show '+target,{now:time,source}) : state;
    const choices=match.pendingChoice?.orderIds;
    if(choices) {
      const ids=choices.slice(0,3).join(', ');
      return respond(title,t('Check the slip number. '+ids+'. Say “mark”, the right number, then “ready”.',
        'पर्ची का नंबर जाँचें। '+ids+'। सही नंबर के बाद “तैयार करो” बोलें।'),state.orders.filter(o=>choices.includes(o.id)));
    }
    const o=state.orders.find(o=>o.id===match.selectedOrderId);
    if(!o) return respond(title,t('Which slip? Say “mark N001 ready” with its number.','कौन सी पर्ची? सही नंबर के साथ कहें “N001 तैयार करो”।'));
    if(o.status!=='open') return respond(title,o.id+' · '+(o.status==='ready'?t('Already ready.','पहले ही तैयार है।'):t('Already delivered.','पहले ही दे दिया है।')),[o]);
    const item=[o.customer,garmentLabel(o,hi),o.id].join(' · ');
    return respond(title,t(item+' · Mark ready? Say “confirm” or “cancel”.',item+' · तैयार करें? “पक्का” या “रहने दो” कहें।'),[o],
      {id:o.id,version:o.version,updatedAt:o.updatedAt,customer:o.customer,garment:o.garment,selected:state.selectedOrderId,at:time.getTime()});
  }
  const today=localDay(time,'Asia/Kolkata');
  const q=question(text,today);
  return q?answer(q,state.orders,today,hi,respond):null;
}
