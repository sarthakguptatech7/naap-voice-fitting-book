// A tape reading is an observation, never an instruction to change the book.
// Store and compare integer quarter-inches on the wire. The URL hash carries
// the snapshot locally. Checksums catch copying errors, not deliberate edits.
import { ALL_FIELDS, fieldsFor, validGarment, maxInches } from './garments.mjs';
import { isExplicitConfirmation, measurementKey, parseInspection, processCommand, seedDemoState } from './core.mjs';
import { referenceFit, displayNumber } from './slip.mjs';
// Keep the v1 kurta layout fixed. Non-kurta tickets include a fingerprint
// of the field sequence so a future template edit cannot relabel a value.
export const keys=['length','chest','waist','shoulder','sleeve'];
const keysFor=garment=>!garment||garment==='kurta'?keys:fieldsFor(garment).map(f=>f.key);
const layout=names=>signature(names.join('|'));
const validId=id=>typeof id==='string' && /^N(?:\d{3}|[1-9]\d{3,8})$/.test(id) && id!=='N000';
const validVersion=n=>Number.isInteger(n)&&n>=1&&n<=99999999;
const validQ=(q,garment,key)=>Number.isInteger(q)&&q>=4&&q<=4*maxInches(garment||'kurta',key);
function insist(condition,message='invalid'){if(!condition)throw Error(message);}
function signature(data) {
  let h=2166136261;
  for (let i=0;i<data.length;i++) h=Math.imul(h^data.charCodeAt(i),16777619);
  return (h>>>0).toString(36);
}
function pack(a) {
  const str=btoa(JSON.stringify(a)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
  return str+'.'+signature(str);
}
function unpack(s){
  insist(typeof s==='string' && s.length<=245 && /^[a-zA-Z0-9_-]+\.[a-z0-9]{1,7}$/.test(s));
  const [str,sig]=s.split('.');
  insist(sig===signature(str));
  const a=JSON.parse(atob(str.replace(/-/g,'+').replace(/_/g,'/')));
  insist(Array.isArray(a) && pack(a)===s);
  return a;
}
function snapshot(x,garment,names,old=false) {
  insist(Array.isArray(x)&&x.length===2+names.length&&validId(x[0])&&validVersion(x[1]));
  insist(x.slice(2).every((q,i)=>validQ(q,garment,names[i])||(old&&q===0)));
  return {id:x[0],version:x[1],values:x.slice(2)};
}
export function readCheck(token) {
  const a=unpack(token);
  const legacy=a[0]===1;
  const garment=legacy?'kurta':a[4];
  insist([0,1].includes(a[1]) && (legacy ? a.length===4 :
    a.length===6 && a[0]===2 && garment!=='kurta' && validGarment(garment)));
  const names=keysFor(garment);
  insist(legacy || a[5]===layout(names));
  const target=snapshot(a[2],garment,names), source=a[3]===null?null:snapshot(a[3],garment,names,true);
  if(source){
    insist(source.id===target.id ? source.version===target.version-1 : target.version===1);
    insist(source.values.some(Boolean)&&source.values.every((q,i)=>q!==target.values[i]));
  }
  const fields=names.map((key,i)=>({key,i,priority:source?.values[i]?0:1}));
  fields.sort((a,b)=>a.priority-b.priority);
  return {garment,target,source,practice:Boolean(a[1]),fields:fields.map(f=>f.key),stamp:signature(token),token};
}
export function makeCheck(order,orders,practice=false) {
  insist(order?.basis==='finished','basis');
  const garment=order.garment;
  const last=order.versions?.at(-1);
  insist(validGarment(garment) && last && last.version===order.version && last.garment===garment,'unsaved');
  const names=keysFor(garment);
  const current=orders.find(o=>o.id===order.id);
  const latest=current?.versions?.at(-1);
  insist(current?.version===order.version && current.basis==='finished' && current.garment===garment &&
    latest?.version===order.version && latest.garment===garment && latest.basis==='finished' &&
    names.every(k=>Number.isFinite(current.measurements[k]) && current.measurements[k]===order.measurements[k] &&
      latest.measurements[k]===order.measurements[k]),'stale');
  const ref=referenceFit(current,orders);
  const orig=ref&&orders.find(o=>o.id===ref.orderId)?.versions.find(v=>v.version===ref.version);
  let old=null;
  // A body figure is never a comparison for a finished measurement.
  if(orig?.basis==='finished' && orig.garment===garment && names.every(k=>ref.measurements[k]===orig.measurements[k])) {
    const delta=names.map(k=>orig.measurements[k]===current.measurements[k]?0:orig.measurements[k]*4);
    if(delta.some(Boolean)) old=[ref.orderId,ref.version,...delta];
  }
  const payload=[Number(Boolean(practice||order.demo)),[order.id,order.version,...names.map(k=>current.measurements[k]*4)],old];
  return readCheck(pack(garment==='kurta'?[1,...payload]:[2,...payload,garment,layout(names)]));
}
export function seedPracticeBook(now) {
  const s=seedDemoState(now);
  const first=s.orders[0];
  first.basis=first.versions[0].basis='finished';
  return s;
}
export function exampleCheck(){
  const now='2026-12-13T03:00:00.000Z';
  // Produce the example through the same fitting commands used by a tailor.
  const s=['repeat order one','sleeve 22.25','review','confirm'].reduce(
    (book,text)=>processCommand(book,text,{source:'text',now}),seedPracticeBook(now));
  return makeCheck(s.orders[2],s.orders,true);
}
export function compare(check,key,q) {
  const i=keysFor(check.garment).indexOf(key);
  insist(i>=0&&validQ(q,check.garment,key));
  const goal=check.target.values[i],difference=q-goal;
  const old=check.source?.values[i]||0;
  return {key,q,goal,difference,old,echo:!!old&&old===q,match:difference===0};
}
export function startCheck(check){
  return {check,key:check.fields[0],pending:null,seen:[],event:'start',last:'',mode:'',counts:{voice:0,text:0,button:0}};
}
export function latest(s,key){return s.seen.findLast(r=>r.key===key);}
export function summary(s){
  const observations=s.check.fields.map(k=>latest(s,k)).filter(Boolean);
  const missing=s.check.fields.length-observations.length, differences=observations.filter(r=>!r.match).length;
  return {observations,missing,differences,all:missing===0&&differences===0&&!s.pending};
}
export function checkTurn(s,text,mode='text') {
  const raw=String(text).trim().slice(0,250);
  const cmd=raw.toLowerCase().replace(/[।?!.,]+$/u,'').trim();
  const p={...s,last:raw,mode,counts:{...s.counts,[mode]:s.counts[mode]+1}};
  const fail=event=>({...p,event,pending:null});
  if (!cmd||String(text).length>250) return fail('invalid');
  if (isExplicitConfirmation(raw) || (cmd==='confirm reading'&&!raw.includes('?'))){
    if (!s.pending) return fail('need');
    const result={...compare(s.check,s.key,s.pending.q),mode:s.pending.mode};
    return {...p,seen:[...s.seen,result],event:'compared',pending:null};
  }
  if (/^(measure again|try again|again|redo|cancel|दोबारा|फिर से|फिर नापो|दोबारा नापो|dobara)$/.test(cmd))return fail('again');
  const target=cmd.replace(/^(?:measure|check|जाँचें|जांचें)\s+/u,'');
  const chosen=(mode==='button'&&s.check.fields.includes(text))?text:measurementKey(target,s.check.garment);
  if(chosen && !s.check.fields.includes(chosen))return fail('invalid');
  const next=/^(next|next one|next measurement|नेक्स्ट|अगला|आगे|अगला नाप|अगला माप|agla)$/.test(cmd);
  if (next||chosen) {
    if(s.pending) return {...p,event:'pending'};
    const key=next?s.check.fields.find(k=>!latest(s,k)&&k!==s.key)||s.check.fields.find(k=>!latest(s,k)):chosen;
    return key?{...p,key,event:'start'}:{...p,event:'end'};
  }
  const {value}=parseInspection(raw,s.key,s.check.garment);
  if(!validQ(value*4,s.check.garment,s.key))return fail('invalid');
  return {...p,pending:{q:value*4,mode},event:'review'};
}
export function codeFor(s) {
  insist(s.seen.length&&!s.pending);
  const c=s.check;
  const names=keysFor(c.garment);
  const vals=names.map(k=>latest(s,k)?.q||0);
  const first=names.map((k,i)=>{const q=s.seen.find(r=>r.key===k)?.q;return q&&q!==vals[i]?q:0;});
  return 'NP1-'+pack([c.target.id,c.target.version,c.stamp,vals,first]);
}
export function verifyReturn(check,text) {
  const msg=String(text).trim();
  insist(msg.startsWith('NP1-'));
  const a=unpack(msg.slice(4));
  insist(a.length===5 && validId(a[0]) && validVersion(a[1]));
  insist(a[0]===check.target.id,'wrong');
  insist(a[1]===check.target.version,'stale');
  insist(a[2]===check.stamp,'different');
  const [vals,first]=a.slice(3);
  const names=keysFor(check.garment);
  for(const v of [vals,first])insist(Array.isArray(v)&&v.length===names.length&&v.every((q,i)=>q===0||validQ(q,check.garment,names[i])));
  insist(vals.some(Boolean)&&first.every((q,i)=>!q||vals[i]&&q!==vals[i]));
  const seen=[first,vals].flatMap(list=>list.flatMap((q,i)=>q?[compare(check,names[i],q)]:[]));
  return {...startCheck(check),seen,event:'returned'};
}
export const inches=q=>displayNumber(q/4)+'″';
export function observationText(r,hi=false,garment) {
  const f=(garment?fieldsFor(garment):ALL_FIELDS).find(field=>field.key===r.key);
  const delta=r.difference;
  const diff=delta?(delta>0?'+':'−')+inches(Math.abs(delta)):(hi?'बराबर':'exact');
  return (hi?f.hi:f.label)+'   '+inches(r.q)+'  /  '+inches(r.goal)+'   ·   '+diff;
}
