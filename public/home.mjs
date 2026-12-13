import {sampleFitting} from './sample.mjs';
import {emptyBookArt,kurtaDiagram} from './kurta.mjs';
import {FIELDS} from './core.mjs';
import {displayNumber} from './slip.mjs';

const $=id=>document.getElementById(id);
const q=new URLSearchParams(location.search);
const hi=q.get('lang')==='hi';
const words=(en,hindi)=>hi?hindi:en;
if(hi){
  document.documentElement.lang='hi';
  document.title='नाप · दर्ज़ियों की नाप बही';
  document.querySelectorAll('[data-hi]').forEach(node=>node.textContent=node.dataset.hi);
  const lang=document.querySelector('.lang');
  lang.href='./?lang=en'; lang.lang='en'; lang.hreflang='en';
  lang.querySelector('span').textContent='English';
  document.querySelector('.scene').alt='सिलाई मशीन के पास फ़ोन रखा है और दर्ज़ी दोनों हाथों से सीने का नाप ले रहे हैं।';
}
if(hi || q.get('lang')==='en') {
  document.querySelectorAll('[data-path]').forEach(a=>a.href+='&lang='+(hi?'hi':'en'));
}
$('thread').innerHTML=emptyBookArt();
const steps=sampleFitting(hi);
const buttons=[...document.querySelectorAll('[data-step]')];
function show(step) {
  const item=steps[step];
  const values=item.measurements;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===step)));
  $('sample-state').textContent=[words('Draft','ड्राफ्ट'),words('Corrected','सुधार'),words('Saved','सेव')+' · '+item.id][step];
  $('drawing').innerHTML=kurtaDiagram(step===0?'chest':step===1?'sleeve':'',values,hi);
  $('measurements').replaceChildren(...FIELDS.map(f=>{
    const row=document.createElement('div');
    if((!step && ['chest','sleeve'].includes(f.key))||(step===1 && f.key==='sleeve')) row.className='marked';
    const key=document.createElement('dt'), val=document.createElement('dd');
    key.textContent=hi?f.hi:f.label;
    if(step===1 && f.key==='sleeve'){
      const old=document.createElement('s');
      old.textContent=displayNumber(steps[0].measurements.sleeve)+'″';
      val.append(old,' ');
    }
    val.append(displayNumber(values[f.key])+'″');
    row.append(key,val);return row;
  }));
  $('result').textContent=[
    words('Chest and sleeve added to Ravi’s slip.','रवि की पर्ची पर सीना और आस्तीन दर्ज हुए।'),
    words('Sleeve changed from 23″ to 22½″. Other measurements stay the same.','आस्तीन 23″ से 22½″ हुई। बाकी नाप वही हैं।'),
    words('Checked and saved. Ravi’s next kurta can start from this slip.','जाँचकर पर्ची सहेज ली। अगला कुर्ता इन्हीं नापों से शुरू करें।')
  ][step];
}
let timer;
function stop(){ clearTimeout(timer); }
buttons.forEach((b,i)=>b.addEventListener('click',()=>{stop();show(i);}));
$('watch').addEventListener('click',()=>{
  stop();show(0);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    timer=setTimeout(()=>{show(1);timer=setTimeout(()=>show(2),3600);},3200);
  }
});
window.addEventListener('pagehide',stop);
show(0);
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
