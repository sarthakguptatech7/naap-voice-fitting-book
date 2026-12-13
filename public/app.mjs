import { nextReading, hasDraftDetails, listOrders, countsFor, dueLabel, dayOffset, localDay } from './workday.mjs';
import { bookAttempt, checkAgainstHistory } from './shop.mjs';
import { approved, fitRef, sameFit, stamp, fitName, measurementsOf, validTag } from './yaad.mjs';
import { requestFit } from './interpret.mjs';
import { GARMENTS, GROUPS, fieldsFor, garmentLabel, maxInches, garmentKey } from './garments.mjs';
import { plate, smallPlate } from './plates.mjs';
import { emptyBookArt } from './kurta.mjs';
import { editDigits, validInches } from './keypad.mjs';
import { checkPanel } from './pass.mjs';
import { seedPracticeBook } from './check.mjs';
import { beginTrial, trackTrial } from './trial.mjs';
import { strings } from './labels.mjs';
import { speechTurns, explicitRepeat } from './speech.mjs';
import { speechProvider } from './provider.mjs';
import { parseBackup, parseStoredBook, assertCanRestore, MAX_BACKUP_BYTES } from './backup.mjs';
import { referenceFit, differences, describeFit, basisName, shareText, displayNumber } from './slip.mjs';
import { normalizeMobile } from './mobile.mjs';
import { pairTab, forgetTab, bridgeRequest, newRecipient, sender, manualLink } from './whatsapp.mjs';
import { FIELDS as KURTA_FIELDS, createInitialState, changeMobile } from './core.mjs';

const practiceRoute = new URLSearchParams(location.search).get('practice') === '1';
const STORAGE_KEY = practiceRoute ? 'naap.practice.v1' : 'naap.fitting-book.v1';
const $ = id => document.getElementById(id);
const copy = value => JSON.parse(JSON.stringify(value));
const provider = speechProvider({
  words,
  onChange() { voiceErrorKey = ''; $('compare-next').checked=false; stopVoice(); },
  onEnd: () => stopVoice(),
  compareNext(){
    if(!practiceRoute || !provider.canCompare || !$('compare-next').checked) return false;
    $('compare-next').checked=false;
    comparing=true;
    $('clip-comparison').hidden=true;
    renderSpeech();
    return true;
  },
  onComparison(reports){
    comparing=false;
    const box=$('clip-comparison');
    box.replaceChildren(element('strong',{text:words('Same recording','एक ही रिकॉर्डिंग')}),
      ...reports.map(({provider:key,transcript,error,elapsed},i)=>{
        const issue=error==='no-speech'?words('No clear words','साफ़ शब्द नहीं मिले'):
          error==='limit'?words('Limit reached','सीमा पूरी हुई'):words('No result','उत्तर नहीं मिला');
        return element('div',{},[element('b',{text:provider.name(key)+(i===0?words(' (selected)',' (चुना हुआ)'):'')+' · '+(elapsed/1000).toFixed(2)+' s'}),element('span',{text:transcript || issue})]);
      }),
      element('button',{type:'button',text:words('Dismiss','हटाएँ'),onclick:()=>{box.hidden=true;box.replaceChildren();}}));
    box.hidden=false;
  },
  onReady() {
    renderSpeech();
    if(!provider.available) $('command-details').open=true;
  }
});
let transcriptProvider = '', comparing=false, speechMs=null;
const hasSynthesis = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
let trial = null;
let askedKey=null, pendingFit=null;
let orderFilter='all', guide=0, padIndex=0, buffer='', firstKey=true;
let state = createInitialState();
let preferences = { language:'en', speechLanguage:'en-IN', autoReadback:true };
let practiceBook = false;
let invalidMobile = false, waConnection = '';
let waToken = practiceRoute ? '' : pairTab(window);
const waSender = sender({
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value)
});
let persistentStorage = true;
let storageProblem = '';
let savedRaw = null;
let crossTabConflict = false;
let latestSource = '';
let lastChanges = {};
let customFeedback = '';
let toastTimer;
let recognition = null;
let listening = false;
let starting = false;
let sessionWanted = false;
let speaking = false;
let restartTimer;
let speechTimer;
let speechEpoch = 0;
let silenceRestarts = 0;
let speechStatus = 'idle';
let voiceErrorKey = '';
let emptyStarts = 0;
let gotInput = false;
let startWatch;
const turns = speechTurns({
  onPreview(text) {
    document.querySelector('.transcript-box').hidden=!text && (!state.lastTranscript || !['voice','text'].includes(latestSource));
    $('last-transcript').hidden=!!text;
    $('interim-transcript').textContent=text;
    $('interim-transcript').hidden=!text;
  },
  onIncomplete:()=>voiceClarify('trailing'),
  onTurn(turn) {
    if (!sessionWanted || speaking) return;
    if (turn.suspect) { voiceClarify('repeated'); return; }
    const handled=runCommand(explicitRepeat(turn.text),'voice');
    const resume=()=>{if(!recognition && sessionWanted && !speaking && !pendingFit) restartListening();};
    if(handled?.then) handled.then(resume); else resume();
  }
});

function voiceClarify(key) {
  trackTrial(trial,state,'speechIssue');
  state.pendingConfirmation=false;
  customFeedback=key;
  render();
  if (sessionWanted && preferences.autoReadback) say(t(key));
  else if (sessionWanted && !recognition) restartListening();
}


function t(key) { return strings[preferences.language]?.[key] ?? strings.en[key] ?? key; }
function element(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of Array.isArray(children) ? children : [children]) if (child !== null && child !== undefined) node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  return node;
}
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function finite(value) { return Number.isFinite(value); }
function number(value) { return finite(value) ? String(Number(value.toFixed(2))) : '—'; }
function fieldLabel(field) { return preferences.language === 'hi' ? field.hi : field.label; }
function currentOrder() { return state.orders.find(order => order.id === state.selectedOrderId) ?? null; }
function currentItem() { return state.draft ?? currentOrder(); }
function dateLabel(value, withYear = false) {
  if (!value) return t('noDue');
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+05:30` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(preferences.language === 'hi' ? 'hi-IN':'en-IN', {day:'numeric',month:'short',...(withYear ? {year:'numeric'} : {}),timeZone:'Asia/Kolkata'}).format(date);
}
function loadBook() {
  try {
    savedRaw = localStorage.getItem(STORAGE_KEY);
  } catch {
    persistentStorage = false;
    storageProblem = 'storageWarning';
    return;
  }
  if (savedRaw) {
    try {
      const saved = parseStoredBook(savedRaw);
      state = saved.state;
      preferences = { ...preferences, ...saved.preferences };
      practiceBook = saved.practiceBook;
      latestSource = '';
      checkAgainstHistory(state,preferences.language==='hi');
      if (state.draft && !state.pendingCheck && !state.fitHold) customFeedback = 'recoveredDraft';
    } catch {
      persistentStorage = false;
      storageProblem = 'corruptWarning';
      return;
    }
  }
  try {
    const probe = `${STORAGE_KEY}.probe`;
    localStorage.setItem(probe,'1');
    localStorage.removeItem(probe);
  } catch {
    persistentStorage = false;
    storageProblem = 'storageWarning';
  }
}
function persist() {
  if (!persistentStorage || crossTabConflict) return false;
  try {
    if (localStorage.getItem(STORAGE_KEY)!==savedRaw) {
      crossTabConflict=true;
      stopVoice();
      return false;
    }
    const serialized=JSON.stringify({state,preferences,practiceBook,lastInputSource:latestSource,updatedAt:new Date().toISOString()});
    localStorage.setItem(STORAGE_KEY,serialized);
    savedRaw=serialized;
    return true;
  } catch {
    persistentStorage = false;
    storageProblem = 'storageWarning';
    return false;
  }
}


// The customer and the garment are independent. Once there are readings,
// the only path to an empty replacement form is an explicit confirmation.
const garmentOf = item=>item?.garment || 'kurta';
const titleFor = item=>garmentLabel(item,preferences.language==='hi');
const primaryField = order=>fieldsFor(order).find(f=>f.key==='sleeve') || fieldsFor(order)[0];
function summarySize(order) {
  const field=primaryField(order);
  return titleFor(order)+' · '+fieldLabel(field)+' '+displayNumber(order.measurements[field.key])+'″';
}
function exampleSizes(item) {
  const values={length:40,width:44,pallu:42,drop:39,bust:36,chest:38,waist:32,shoulder:17,sleeve:22.5,
    neck:15,armhole:16,bicep:12,frontNeck:6,backNeck:8,hip:38,thigh:22,knee:16,bottom:14,inseam:30,rise:11,flare:80};
  const g=garmentOf(item);
  values.length=({sari:216,dupatta:90,shawl:80,dhoti:160,mundu:80,lungi:80,shirt:29,tshirt:27,polo:27,
    shorts:18,top:24,blouse:15,choli:15,jacket:26,waistcoat:25,nehru:26,hoodie:27,sweatshirt:27})[g]||40;
  if(['blouse','choli','polo','tshirt'].includes(g))values.sleeve=8;
  return values;
}
const padLimit=()=>maxInches(currentItem(),FIELDS[padIndex].key);
const guideHint=(item,k)=>{
  if(k==='length'&&maxInches(item,k)>100)return words('Full fabric length in inches','कपड़े की पूरी लंबाई, इंच में');
  const hints={
    width:['Across the fabric','कपड़े की चौड़ाई'],drop:['Waist to hem','कमर से नीचे के किनारे तक'],
    pallu:['Shoulder to the end of the pallu','कंधे से पल्लू के छोर तक'],
    inseam:['Crotch seam to hem','अंदर की सिलाई से मोहरी तक'],
    rise:['Waistband to crotch seam','कमर से आसन की सिलाई तक'],
    bottom:['Around one leg opening','एक मोहरी का पूरा घेरा'],
    frontNeck:['Front neckline depth','आगे गले की गहराई'],backNeck:['Back neckline depth','पीछे गले की गहराई'],
    flare:['Around the hem','नीचे का पूरा घेरा']
  };
  return hints[k]?words(...hints[k]):'';
};
function renderGarment(item,locked) {
  const g=garmentOf(item), name=titleFor(item);
  const control=$('garment-control');
  control.hidden=locked;
  $('pick-garment').disabled=crossTabConflict;
  $('garment-title').textContent=words('Garment','पोशाक');
  $('garment-name').textContent=name;
  if(control.dataset.garment!==g){
    $('garment-art').innerHTML=plate(g,null,{},false);
    control.dataset.garment=g;
  }
  $('garment-label').textContent=locked?name+' · '+words('inches','इंच'):'';
  $('garment-label').hidden=!locked;
  $('guide-garment').textContent=name;
  $('repeat-button').textContent=words('Use for new '+garmentLabel(item).toLowerCase(),'इन्हीं नापों से नया ऑर्डर');
  $('basis').options[2].textContent=words('Finished '+garmentLabel(item).toLowerCase(),g==='kurta'?'कुर्ते से':name+' से');
  $('command-input').placeholder=words('e.g. ','जैसे ')+(!item?.customer?
    words('New '+garmentLabel(item).toLowerCase()+' for Ravi','रवि के लिए '+garmentLabel(item,true)):
    FIELDS.slice(0,2).map(f=>fieldLabel(f)+' '+exampleSizes(item)[f.key]).join(', '));
  $('job-note').placeholder=g==='sari'?words('e.g. Silk, fall and pico','जैसे सिल्क, फॉल और पीको'):
    words('e.g. Blue linen, two side pockets','जैसे नीला लिनन, दो साइड जेब');
}
function selectGarment(key) {
  const d=state.draft;
  if(garmentOf(d)===key){closeDialog();return;}
  const change=()=>{
    closeDialog();
    if(d!==state.draft||crossTabConflict)return;
    if(runCommand('garment '+key,'controls')){
      $('prior-fits').hidden=true;
      if(!state.draft.customer && !window.matchMedia('(max-width:640px)').matches)$('customer-input').focus({preventScroll:true});
    }
  };
  const n=Object.keys(d?.measurements||{}).length;
  if(!n)return change();
  openDialog(words('Switch to '+titleFor(key)+'?','अब '+titleFor(key)+' चुनें?'),
    words('Clear the '+n+' measurements taken for this '+garmentLabel(d).toLowerCase()+'? The customer, date and notes will stay.',
      'इस '+titleFor(d)+' के दर्ज नाप ('+n+') हटेंगे। नाम, तारीख और नोट रहेंगे।'),
    {actions:[{label:words('Keep '+titleFor(d),titleFor(d)+' रखें'),action:closeDialog},
      {label:words('Clear sizes and switch','नाप हटाकर बदलें'),action:change,primary:true}]});
}
function openGarments() {
  if(currentOrder()||state.draft?.copiedFrom||crossTabConflict)return;
  const current=garmentOf(currentItem()), hi=preferences.language==='hi';
  const search=element('input',{type:'search',placeholder:words('Search garments in English or हिन्दी','हिन्दी या अंग्रेज़ी में खोजें'),
    'aria-label':words('Search garments','पोशाक खोजें'),autocomplete:'off',id:'garment-search'});
  const body=element('div',{class:'garment-picker'}), list=element('div',{class:'garment-groups'});
  const common=['kurta','sari','blouse','shirt','pants','jeans','trousers','tshirt','dhoti'];
  const draw=()=>{
    const q=search.value.toLowerCase().normalize('NFC').trim().replace(/[ -]/g,'');
    const results=GARMENTS.filter(g=>g.aliases.some(a=>a.replace(/[ -]/g,'').includes(q)));
    list.replaceChildren();
    const group=(title,items)=>{
      if(!items.length)return;
      const grid=element('div',{class:'garment-grid'});
      list.append(element('h3',{text:title}),grid);
      for(const g of items){
        const icon=element('span',{class:'garment-thumb','aria-hidden':'true'});
        icon.innerHTML=plate(g.key,null,{},hi);
        const button=element('button',{type:'button','aria-pressed':String(current===g.key),
          'aria-label':hi?g.hi:g.label,onclick:()=>selectGarment(g.key)},[icon,element('span',{},[
            element('b',{text:hi?g.hi:g.label}),element('small',{text:hi?g.label:g.hi})])]);
        grid.append(button);
      }
    };
    if(q){
      group(words('Matching garments','मिलती पोशाकें'),results);
      if(!results.length)list.append(element('p',{text:words('No matches. Try a garment name like “Sari” or “पैंट”.','इस नाम से कोई पोशाक नहीं मिली। “साड़ी” या “पैंट” आज़माएँ।')}));
    }else{
      group(words('Common orders','अक्सर सिले जाने वाले कपड़े'),common.map(k=>GARMENTS.find(g=>g.key===k)));
      GROUPS.forEach((names,i)=>group(words(...names),results.filter(g=>g.group===i&&!common.includes(g.key))));
    }
    list.scrollTop=0;
  };
  search.addEventListener('input',draw);
  search.addEventListener('keydown',e=>{if(e.key==='Enter'&&list.querySelectorAll('button').length===1)list.querySelector('button').click();});
  body.append(search,list);draw();
  openDialog(words('Choose a garment','पोशाक चुनें'),body,{eyebrow:words('NEW ORDER','नया ऑर्डर')});
  if(!window.matchMedia('(max-width:640px)').matches)search.focus({preventScroll:true});
}


let FIELDS=KURTA_FIELDS, rowGarment='';
function makeMeasurementRows(){
  rowGarment=garmentOf(currentItem());
  FIELDS=fieldsFor(rowGarment);
  $('empty-illustration').innerHTML=emptyBookArt();
  $('measurement-rows').replaceChildren(...FIELDS.map((field,i)=>{
    const key=field.key;
    const glyph=element('span',{class:'small-garment'});
    glyph.innerHTML=smallPlate(rowGarment,key);
    const action=element('button',{type:'button',class:'measure-name',onclick:()=>openPad(i)},[
      glyph,element('span',{},[element('b',{id:'label-'+key}),element('small',{id:'translation-'+key})])
    ]);
    const input=element('button',{class:'value-cell',id:'value-'+key,type:'button',onclick:()=>openPad(i)});
    const adjust=step=>element('button',{type:'button',class:'adjust',id:(step>0?'more-':'less-')+key,
      text:step>0?'+¼':'−¼', onclick:()=>stepField(i,step)});
    const row=element('div',{class:'measurement-row',id:'row-'+key},[
      action,element('span',{class:'delta',id:'change-'+key}),adjust(-.25),input,adjust(.25)
    ]);
    row.addEventListener('pointerenter',event=>{ if(event.pointerType==='mouse') focusGuide(i); });
    row.addEventListener('focusin',()=>focusGuide(i));
    return row;
  }));
}

function focusGuide(index){
  guide=FIELDS[index]?index:0;
  const f=FIELDS[guide], item=currentItem();
  $('drawing').innerHTML=plate(garmentOf(item),f.key,item?.measurements||{},preferences.language==='hi');
  const value=item?.measurements[f.key];
  $('caption').textContent=fieldLabel(f)+(finite(value)?'  ·  '+displayNumber(value)+'″':'');
  const hint=guideHint(item,f.key);
  $('guide-tip').hidden=!hint;
  $('guide-tip').textContent=hint;
  FIELDS.forEach((field,i)=>$('row-'+field.key).classList.toggle('guided',i===guide));
}

function paintRows(item,draft,isSaved,changes) {
  const readOnly=isSaved||crossTabConflict;
  for (const f of FIELDS) {
    const key=f.key, value=item?.measurements[key], field=fieldLabel(f);
    const cell=$('value-'+key), row=$('row-'+key), filled=finite(value);
    cell.textContent=filled?displayNumber(value)+'″':'—';
    cell.setAttribute('aria-label',field+' · '+(filled?cell.textContent:words('Enter inches','इंच में भरें')));
    cell.disabled=readOnly;
    row.querySelector('.measure-name').disabled=readOnly;
    for(const dir of ['less','more']){
      const b=$(dir+'-'+key);
      b.hidden=isSaved;
      b.disabled=readOnly||!filled||(dir==='less'?value<=1:value>=maxInches(item,key));
      b.setAttribute('aria-label',field+(dir==='less'?words(' minus ¼ inch',' ¼ इंच कम'):words(' plus ¼ inch',' ¼ इंच अधिक')));
    }
    const change=changes[key], was=change?.from;
    row.classList.toggle('filled',filled);
    row.classList.toggle('changed',filled && finite(was) && was!==value);
    $('change-'+key).textContent=filled&&finite(was)&&was!==value?displayNumber(was)+'″ →':filled?'✓':'';
  }
  const total=FIELDS.length-missingFields().length;
  $('measure-count').textContent=total+'/'+FIELDS.length+'  ·  '+words('inches','इंच');
  focusGuide(guide);
}

function stepField(i,step){
  const f=FIELDS[i], value=state.draft?.measurements[f.key];
  if(!finite(value)) return;
  fieldCommand(f.key+' '+(value+step));
  focusGuide(i);
}

function ensureDraft() {
  if(state.draft) return true;
  if(currentOrder()||crossTabConflict) return false;
  return runCommand('new kurta','controls');
}
function fieldCommand(command){
  if(!ensureDraft()) return false;
  return runCommand(command,'controls');
}

function inputName(){
  const name=$('customer-input').value.trim();
  if(!name||currentItem()?.customer) return true;
  if(!/^[\p{L}\p{M} .’'\-]+$/u.test(name)){
    showToast(words('Choose the matching slip or enter a name.','पर्ची चुनें या नाम लिखें।'));return false;
  }
  if(!ensureDraft()) return false;
  const ok=runCommand('customer '+name,'controls');
  if(ok && state.draft?.customer){ $('customer-input').value=''; $('prior-fits').hidden=true; return true; }
  return false;
}

function openPad(i){
  if(crossTabConflict || (!state.draft && currentOrder())) return;
  if(!inputName()) return;
  stopVoice();
  focusGuide(i);
  const f=FIELDS[i], old=state.draft?.measurements[f.key];
  padIndex=i; buffer=''; firstKey=true;
  $('pad-title').textContent=fieldLabel(f)+'  ·  '+words('inches','इंच');
  $('pad-saved').textContent=finite(old)?words('Current ','अभी ')+displayNumber(old)+'″':(i+1)+' / '+FIELDS.length;
  $('pad-close').setAttribute('aria-label',t('close'));
  $('digits').replaceChildren(...['1','2','3','4','5','6','7','8','9','.','0','erase','¼','½','¾'].map(k=>
    element('button',{type:'button',class:['¼','½','¾'].includes(k)?'fraction':'',text:k==='erase'?'⌫':k,
      'aria-label':k==='erase'?words('Delete digit','अंक हटाएँ'):k,onclick:()=>digit(k)})));
  renderPad();
  if(!$('pad').open) $('pad').showModal();
  $('pad-close').focus({preventScroll:true});
}
function digit(key){
  const v=state.draft?.measurements[FIELDS[padIndex].key];
  if(firstKey && finite(v) && ['¼','½','¾','.','erase'].includes(key)) buffer=key==='.'?String(Math.trunc(v)):String(v);
  firstKey=false;
  buffer=editDigits(buffer,key,{maximum:padLimit()});
  renderPad();
}
function nextMissing(){
  return FIELDS.findIndex((f,i)=>i!==padIndex && !finite(state.draft?.measurements[f.key]));
}
function renderPad(){
  const valid=validInches(buffer,padLimit());
  $('pad-value').textContent=valid?displayNumber(+buffer)+'″':buffer||'—';
  $('pad-help').textContent=buffer&&!valid?words('Enter 1 to '+padLimit()+' in steps of ¼ inch.','1 से '+padLimit()+' तक, ¼ इंच के अंतर में।'):words('Use ¼, ½ or ¾ for fractions.','चौथाई, आधा या पौना जोड़ें।');
  $('pad-next').disabled=!valid;
  const next=nextMissing();
  $('pad-next').textContent=next===-1?words('Apply','दर्ज करें'):words('Next','अगला')+' · '+fieldLabel(FIELDS[next])+' →';
}
function applyPad(){
  if(!validInches(buffer,padLimit()))return;
  const key=FIELDS[padIndex].key, value=Number(buffer);
  if(!fieldCommand(key+' '+value) || state.fitHold || state.pendingCheck || state.draft?.measurements[key]!==value) {
    $('pad').close();focusGuide(padIndex);$(state.fitHold||state.pendingCheck?'shop-reply':'fit-feedback').scrollIntoView({block:'nearest'});return;
  }
  const next=nextMissing();
  if(next!==-1)openPad(next);
  else { $('pad').close();focusGuide(padIndex); }
}


function translateInterface() {
  document.querySelector('a.brand').href='./?lang='+preferences.language;
  document.documentElement.lang = preferences.language === 'hi' ? 'hi' : 'en';
  document.body.dataset.language = preferences.language;
  document.querySelectorAll('[data-i18n]').forEach(node => { node.innerHTML = t(node.dataset.i18n); });
  $('lang-en').classList.toggle('active',preferences.language === 'en');
  $('lang-hi').classList.toggle('active',preferences.language === 'hi');
  $('lang-en').setAttribute('aria-pressed',String(preferences.language === 'en'));
  $('lang-hi').setAttribute('aria-pressed',String(preferences.language === 'hi'));
  $('customer-input').placeholder=state.orders.length?t('namePlaceholder'):words('e.g. Meera','जैसे मीरा');
  $('search').placeholder=words('Name, garment or slip number','नाम, पोशाक या पर्ची नंबर');
  $('search').setAttribute('aria-label',$('search').placeholder);
  $('job-note').placeholder=t('notePlaceholder');
  $('backup-button').setAttribute('aria-label',t('backupTitle'));
  $('undo-button').setAttribute('aria-label',t('undo'));
  $('command-input').placeholder = t('commandPlaceholder');
  $('input-help').textContent=t('typeInstead');
  $('dialog-close').setAttribute('aria-label',t('close'));
  $('due-date').setAttribute('aria-label',words('Delivery date','देने की तारीख'));
  $('speech-language').value = preferences.speechLanguage;
  $('auto-readback').checked = Boolean(preferences.autoReadback);
  translateRows();
}
function translateRows(){
  for (const field of FIELDS) {
    $(`label-${field.key}`).textContent = fieldLabel(field);
    $(`translation-${field.key}`).textContent = preferences.language === 'hi' ? field.label : field.hi;
    $(`value-${field.key}`).setAttribute('aria-label',`${fieldLabel(field)} ${t('inches')}`);
  }
}
function missingFields() {
  const item = currentItem();
  if (!item) return FIELDS;
  return FIELDS.filter(field => !finite(item.measurements[field.key]));
}
function readFit() {
  const item=currentItem();
  if (!item) return t('emptyPrompt');
  return describeFit(item, referenceFit(item,state.orders), preferences.language);
}
function localizedProblem(problem) {
  if (preferences.language !== 'hi') return problem;
  const translations = {
    'Save or discard the draft before changing the order status.':'पहले ड्राफ्ट सेव करें या हटाएँ।',
    'Select an order before changing its status.':'पहले पर्ची चुनें।',
    'Mark this order ready before marking it delivered.':'देने से पहले ऑर्डर तैयार करें।',
    'Reopen this delivered order before marking it ready.':'पहले दिए गए ऑर्डर को फिर खोलें।',
    'This order is already marked delivered.':'यह ऑर्डर दिया जा चुका है।',
    'This order is already in work.':'इस ऑर्डर पर काम चल रहा है।',
    'No words were received. Your job is unchanged.':'कोई निर्देश नहीं मिला। आपका काम नहीं बदला।',
    'That command is too long. Please give one short instruction.':'निर्देश लंबा है। एक छोटा निर्देश दें।',
    'Naap currently records inches only. Please convert and say the measurement explicitly in inches; nothing was changed.':'Naap अभी केवल इंच में नाप रखता है। इंच में सही नाप बोलें। कुछ नहीं बदला गया।',
    'There is no unconfirmed change to undo. Confirmed version history is preserved.':'वापस करने के लिए कोई अधूरा बदलाव नहीं है। पुराने पक्के नाप सुरक्षित हैं।',
    'There is no draft to discard.':'हटाने के लिए कोई ड्राफ्ट नहीं है।',
    'No supported action was found. Please say a field and an exact measurement.':'निर्देश समझ नहीं आया। नाप का नाम और उसका सही अंक बोलें।',
    'Start a job first: “new kurta for Ravi”. No measurements were changed.':'पहले नया काम शुरू करें: “रवि का नया कुर्ता”। नाप नहीं बदले गए।',
    'You have an unconfirmed draft. Save it or say “discard draft” before opening another job.':'एक ड्राफ्ट की पुष्टि बाकी है। पहले उसे सेव करें या “ड्राफ्ट हटाओ” बोलें।',
    'An unconfirmed draft is already open. Save it or say “discard draft” before starting another.':'एक ड्राफ्ट खुला है। दूसरा शुरू करने से पहले उसे सेव करें या “ड्राफ्ट हटाओ” बोलें।',
    'Open a confirmed job before editing it.':'बदलाव करने से पहले कोई पक्की पर्ची खोलें।',
    'Review and save or discard the draft before marking a job ready.':'तैयार करने से पहले ड्राफ्ट जाँचकर सेव करें या हटाएँ।',
    'Open the exact job before marking it ready.':'तैयार करने से पहले सही पर्ची खोलें।',
    'There is no unconfirmed draft to save. Your confirmed jobs are unchanged.':'सेव करने के लिए कोई अधूरा ड्राफ्ट नहीं है। पक्की पर्चियाँ नहीं बदली हैं।'
  };
  if (translations[problem]) return translations[problem];
  if (state.pendingAdjustment) return 'कौन सा नाप बदलना है? लंबाई, सीना, कमर, कंधा या आस्तीन बोलें।';
  if (state.pendingField && !problem.startsWith('Before saving, add:')) {
    return (FIELDS.find(f=>f.key===state.pendingField)?.hi || 'नाप')+' का सही नाप इंच में बोलें। पिछला नाप नहीं बदला।';
  }
  if (problem.startsWith('I could not understand')) return 'यह निर्देश समझ नहीं आया। नाप का नाम और अंक बोलें, जैसे सीना 38।';
  if (problem.startsWith('Please review')) return 'पहले नाप सुनाओ बोलकर जाँचें।';
  if (problem.startsWith('“Kal/parson”') || problem.startsWith('Please give an unambiguous date')) return 'दिन, महीना और साल साफ़ बोलें, जैसे तारीख 20 दिसंबर 2026।';
  if (problem.startsWith('That calendar date')) return 'यह तारीख सही नहीं है। दिन, महीना और साल फिर बोलें।';
  if (problem.startsWith('No exact customer')) return 'ग्राहक नहीं मिला। नाम या पर्ची नंबर बोलें।';
  if (problem.startsWith('An identical open job')) return 'ऐसा काम पहले से है। उसी नाप से नया कुर्ता बनाने के लिए पिछली पर्ची खोलें।';
  if (problem.startsWith('You named')) return 'एक नाप दो बार सुना। उसका आखिरी मान बोलें।';
  if (problem.startsWith('For ') && problem.includes(' give ')) return 'इस पोशाक के नाप बोलें। '+FIELDS.map(f=>f.hi).join(', ')+'। कोई नाप नहीं बदला।';
  if (problem.includes('template uses one shared value')) return 'बाएँ और दाएँ के अलग नाप नोट में रखें। एक साझा नाप बोलें।';
  if (problem.startsWith('Before saving, add:')) return `सेव करने से पहले जोड़ें: ${!currentItem()?.customer ? 'ग्राहक का नाम, ' : ''}${missingFields().map(fieldLabel).join(', ')}।`;
  let translated = problem;
  for (const field of FIELDS) translated = translated.replace(new RegExp(`${field.label}:`,'g'),`${field.hi}:`);
  translated = translated.replace('Use whole, half or quarter inches, for example 22, 22.5 or 22.25.','पूरा, आधा या चौथाई इंच बोलें, जैसे 22, 22.5 या 22.25।');
  translated = translated.replace('A relative change needs an existing measurement. Set its full value first.','कम या ज़्यादा करने से पहले पूरा नाप रखना ज़रूरी है।');
  translated = translated.replace('This prototype accepts measurements from 1 to 100 inches. Please check the value and unit.','इस प्रोटोटाइप में 1 से 100 इंच के नाप रख सकते हैं। अंक और इकाई जाँचें।');
  translated = translated.replace(/I could not read “(.+)” as one measurement\. Nothing was changed\./u,'“$1” का नाप समझ नहीं आया। कुछ नहीं बदला गया।');
  translated = translated.replace('Please state only the customer name after “new kurta for”.','“नया कुर्ता” के साथ केवल ग्राहक का नाम बोलें।');
  translated = translated.replace('Please say a clear customer name.','कृपया ग्राहक का नाम साफ़ बोलें।');
  return translated;
}
function fieldQuestion() {
  if (!state.pendingField || !/^What is the .+ in inches[?]$/u.test(state.message||'')) return '';
  if (state.pendingCheck?.proposed!=null || state.pendingCheck?.multiple) return '';
  const f=fieldsFor(currentItem()).find(f=>f.key===state.pendingField);
  if(!f) return '';
  const previous=currentItem()?.measurements?.[f.key];
  if(Number.isFinite(previous)) return words(
    f.label+' is '+previous+'. What should it be in inches?',
    f.hi+' अभी '+previous+' है। कितने इंच रखें?');
  return words('What is the '+f.label.toLowerCase()+' in inches?', f.hi+' कितने इंच है?');
}

// Keep the mic available between readings. A requested review still speaks
// the entire fitting. The screen keeps all the individual values visible.
function spokenFeedback() {
  if (customFeedback || state.fitHold || state.lastIntent!=='draft' || !state.draft ||
      state.pendingCheck || state.pendingConfirmation || state.needsClarification?.length ||
      state.nameUnclear || state.fabricConversion) return feedbackMessage();
  const changed=FIELDS.filter(f=>lastChanges[f.key]);
  if(!changed.length) return feedbackMessage();
  const next=nextReading(state);
  const reading=changed.length===1 ? fieldLabel(changed[0])+' '+number(lastChanges[changed[0].key].to) :
    words(changed.length+' measurements',changed.length+' नाप दर्ज');
  if(next) return reading+words('. '+next.label+'?', '। '+next.hi+'?');
  if(!state.draft.customer) return reading+words('. Customer name?', '। ग्राहक का नाम?');
  return reading+words('. Say “read back”.','। नाप सुनाओ बोलें।');
}

function feedbackMessage() {
  if (customFeedback && !(state.pendingCheck && customFeedback==='recoveredDraft')) return strings.en[customFeedback] ? t(customFeedback) : customFeedback;
  if (!persistentStorage && state.lastIntent === 'confirm') return preferences.language === 'hi' ? 'नाप की पुष्टि हुई, लेकिन ब्राउज़र उसे सेव नहीं कर पाया। जाने से पहले बैकअप डाउनलोड करें।' : 'Fitting confirmed, but the browser could not save it. Download a backup before leaving.';
  if (crossTabConflict) return t('crossTab');
  if(state.fitHold||state.daily||state.memory||['basisConflict','askBasis'].includes(state.lastIntent)||state.lastIntent==='readingChecked')return state.message;
  if (fieldQuestion()) return fieldQuestion();
  if (state.pendingCheck) {
    const c=state.pendingCheck;
    if(c.proposed!=null && !c.multiple) {
      const name=fieldLabel(FIELDS.find(field=>field.key===c.key));
      return words(name+' was '+c.before+'. I heard '+c.proposed+'. Repeat the final number, or say “keep previous”.',
        name+' पहले '+c.before+' था। मैंने '+c.proposed+' सुना। पूरा नाप फिर बोलें या कहें “पहले जैसा रखो”।');
    }
    const f=fieldLabel(FIELDS.find(field=>field.key===c.key));
    const proposed=c.proposed!=null?words('That would change '+f+' from '+c.before+' to '+c.proposed+' inches. ', f+' '+c.before+' से '+c.proposed+' इंच हो जाएगा। '):'';
    return proposed+words('Nothing changed. Restate the final '+f.toLowerCase()+' in inches, or say “keep previous”.','नाप नहीं बदला। '+f+' का पूरा नाप इंच में बोलें या कहें “पहले जैसा रखो”।')+(c.multiple?words(' Repeat the other values separately.',' बाकी नाप अलग बोलें।'):'');
  }
  if(state.nameUnclear && state.draft && !state.draft.customer)return words(
    'I caught the measurements. Please say “customer” followed by the name, or enter it above.',
    'नाप दर्ज हैं। “ग्राहक” बोलकर नाम बताएँ या ऊपर लिखें।');
  if(state.fabricConversion && state.draft && !state.needsClarification?.length) {
    const c=state.fabricConversion;
    const source=c.amount+' '+(c.yards?words('yd','गज'):words('m','मीटर'));
    const target=displayNumber(c.inches)+'″';
    const next=nextReading(state);
    return source+(c.rounded?words(' rounded to ',' का नज़दीकी नाप '):' = ')+target+
      (next?words('. Next, '+next.label.toLowerCase()+' in inches?','। अब '+next.hi+' कितने इंच?'):'');
  }
  if (state.pendingChoice) {
    const choices=state.pendingChoice.orderIds.map(id=>state.orders.find(o=>o.id===id)).filter(Boolean);
    return t('askChoice')+' '+choices.map(o=>[o.id,o.customer,summarySize(o),o.dueDate && dateLabel(o.dueDate)].filter(Boolean).join(' ')).join(', ');
  }
  if (!state.needsClarification?.length) {
    if (state.pendingConfirmation && state.message.startsWith('To save this reviewed')) return t('confirmNext');
    if (state.pendingConfirmation) return readFit()+' '+t('confirmNext');
    if (['readback','open'].includes(state.lastIntent)) return readFit();
    if (state.lastIntent==='basis') return basisName(currentItem(),preferences.language);
    if (state.lastIntent==='repeat') {
      const d=state.draft;
      return preferences.language==='hi' ? d.customer+' · '+titleFor(d)+'। नाप '+d.copiedFrom.orderId+' से लिए। बदलाव बोलें या नाप सुनें।' :
        'New '+titleFor(d).toLowerCase()+' for '+d.customer+' from '+d.copiedFrom.orderId+'. Say a change or ask for a review.';
    }
    if (state.lastIntent==='draft' && state.draft) {
      const next=nextReading(state);
      if (next && latestSource==='voice' && !/^(notes?|नोट|due|तारीख)\s/iu.test(state.lastTranscript)){
        const changed=FIELDS.filter(f=>lastChanges[f.key]);
        const prefix=changed.length?changed.map(f=>fieldLabel(f)+' '+number(lastChanges[f.key].to)).join(', '):state.draft.customer;
        return prefix+words('. Next, '+next.label.toLowerCase()+' in inches?', '। अब '+next.hi+' कितने इंच?');
      }
      const item=state.draft, hi=preferences.language==='hi';
      if (/^(?:notes?|नोट)\s/iu.test(state.lastTranscript)) return t('notesLabel')+' · '+item.notes;
      const changed=FIELDS.filter(f=>finite(lastChanges[f.key]?.from));
      if (changed.length && changed.length===Object.keys(lastChanges).length && !/due|तारीख/iu.test(state.lastTranscript)) {
        return changed.map(f=>fieldLabel(f)+' '+lastChanges[f.key].from+(hi?' से ':' to ')+lastChanges[f.key].to+(hi?' इंच':' inches')).join(', ')+
          (hi?'। नाप सुनाओ बोलकर जाँचें।':'. Say “read back” to review.');
      }
    }
  }
  if (state.lastIntent==='idle' && currentOrder()) return readFit();
  if (preferences.language !== 'hi') return state.lastIntent === 'idle' ? t('emptyPrompt') : state.message;
  const item = currentItem();
  if (state.needsClarification?.length) return localizedProblem(state.needsClarification[0]);
  if (state.lastIntent === 'draft') {
    const missing = missingFields();
    const changes = Object.entries(lastChanges).map(([key,change]) => `${FIELDS.find(f=>f.key===key)?.hi ?? key} ${number(change.to)}`).join(', ');
    return `${item?.customer ?? ''} का ड्राफ्ट। ${changes ? `${changes}। `:''}${missing.length ? `अभी बाकी: ${missing.map(fieldLabel).join(', ')}।` : '“नाप सुनाओ” बोलकर जाँचें, फिर “पक्का” बोलें।'}`;
  }
  if (state.lastIntent === 'confirm') return `${item?.customer ?? ''} की पर्ची ${item?.id ?? ''}, संस्करण ${item?.version ?? 1} सेव है।${item?.version > 1 ? ' पुराना नाप इतिहास में है।' : ''}`;
  if (state.lastIntent === 'edit') return 'नया ड्राफ्ट खुल गया है। पक्के नाप में अभी कोई बदलाव नहीं हुआ।';
  if (state.lastIntent === 'undo') return 'पिछला अधूरा बदलाव वापस कर दिया। सेव करने से पहले फिर जाँचें।';
  if (state.lastIntent === 'discard') return 'ड्राफ्ट हटा दिया गया। पक्के नाप सुरक्षित हैं। “वापस” बोलकर ड्राफ्ट वापस ला सकते हैं।';
  if (state.lastIntent === 'unchanged') return 'ये नाप ड्राफ्ट में पहले से हैं। “नाप सुनाओ” बोलकर जाँचें।';
  if (state.lastIntent === 'list') return state.orders.length ? `${state.orders.length} पक्की पर्चियाँ हैं। ${state.orders.map(o=>`${o.id}, ${o.customer}`).join('। ')}` : 'अभी कोई पक्की पर्ची नहीं है।';
  if (state.lastIntent === 'delivered')return item.customer+' · '+titleFor(item)+' दे दिया।';
  if (state.lastIntent === 'reopen')return item.customer+' का काम फिर शुरू हुआ।';
  if (state.lastIntent === 'ready') return `${item?.customer ?? ''} की पर्ची तैयार है। पुराने नाप नहीं बदले।`;
  if (state.lastIntent === 'demo') return t('practiceToast');
  return state.lastIntent === 'idle' ? t('emptyPrompt') : state.message;
}

function renderStorage() {
  const warning = crossTabConflict ? 'crossTab' : storageProblem;
  $('storage-warning').hidden = !warning;
  if (warning) $('storage-warning').textContent = t(warning);
  $('storage-status').classList.toggle('is-temporary',!persistentStorage || crossTabConflict);
  $('storage-status').lastElementChild.textContent = t(persistentStorage && !crossTabConflict ? 'onDevice':'temporary');
  $('practice-notice').hidden = !practiceBook;
}
function inPractice() {
  return Boolean(practiceRoute || practiceBook || state.demo || currentItem()?.demo);
}

function renderWhatsApp() {
  const item = currentItem();
  const mobile = item?.mobile || '';
  const saved = !state.draft && !!currentOrder();
  const practice = inPractice();
  const phone = $('customer-mobile');
  const status = $('wa-status');
  const ready = waConnection === 'ready';
  const receipt = saved && mobile && !practice ? waSender.receipt(item) : '';
  if (!state.draft || mobile) invalidMobile = false;
  $('customer-contact').hidden = practice || (saved && !mobile);
  $('mobile-label').textContent = saved ? words('Customer mobile','ग्राहक का मोबाइल') : words('Mobile · optional','मोबाइल · वैकल्पिक');
  phone.readOnly = saved || crossTabConflict;
  if (!invalidMobile && (document.activeElement !== phone || normalizeMobile(phone.value) !== mobile)) {
    phone.value = mobile ? '+' + mobile : '';
  }
  const invalid = words('Enter a 10-digit Indian mobile or use + and the country code. You can also leave it blank.','10 अंकों का मोबाइल या + के साथ देश का कोड लिखें। खाली भी छोड़ सकते हैं।');
  phone.setCustomValidity(invalidMobile ? invalid : '');
  phone.setAttribute('aria-invalid',String(invalidMobile));
  const review = $('wa-review');
  review.hidden = !(ready && state.pendingConfirmation && state.draft && !item.orderId && !practice && mobile && !invalidMobile);
  review.textContent = review.hidden ? '' : words('Confirm & send the full slip by WhatsApp to ','पक्का करके पूरी पर्ची WhatsApp पर भेजें · ') + item.customer + ' · +' + mobile;
  $('wa-connect').hidden = saved;
  $('wa-connect').textContent = ready ? words('✓ WhatsApp linked','✓ WhatsApp जुड़ा है') :
    waConnection === 'checking' ? words('Connecting…','जोड़ रहे हैं…') : words('Connect WhatsApp','WhatsApp जोड़ें');
  $('wa-connect').dataset.ready = String(ready);
  $('wa-share').hidden = !saved || !mobile || practice || receipt === 'sending' || receipt === 'sent' || crossTabConflict;
  $('wa-share').textContent = words('Open WhatsApp','WhatsApp खोलें');
  status.dataset.tone = invalidMobile || ['unknown','failed'].includes(receipt) ? 'warning' : receipt === 'sent' ? 'good' : '';
  status.textContent = invalidMobile ? invalid :
    saved ? (receipt === 'sent' ? words('✓ Slip sent to WhatsApp','✓ पर्ची WhatsApp पर भेजी गई') :
      receipt === 'sending' ? words('Sending the slip…','पर्ची भेज रहे हैं…') :
      receipt === 'unknown' ? words('Send unconfirmed. Check the chat before sending again.','भेजने की पुष्टि नहीं हुई। फिर भेजने से पहले चैट देखें।') :
      receipt === 'failed' ? words('Send failed. Open the chat and tap Send.','पर्ची नहीं गई। चैट खोलकर भेजें।') :
      words('Slip saved. Open the chat and tap Send.','पर्ची सुरक्षित है। चैट खोलकर भेजें।')) :
    item?.orderId ? words('Share the revised slip manually after saving.','बदलाव सहेजकर पर्ची खुद भेजें।') :
    ready ? (mobile ? words('Confirm to send the full slip, including notes, to +','पक्का करने पर पूरी पर्ची, नोट सहित, इस नंबर पर जाएगी +') + mobile :
      words('With permission, add a number to send the slip automatically on confirmation.','सहमति लेकर नंबर डालें। पक्का करते ही पर्ची अपने आप जाएगी।')) :
    waConnection === 'offline' ? words('Sender offline. Reconnect or share by hand after saving.','कनेक्शन बंद है। फिर जोड़ें या पर्ची खुद भेजें।') :
    words('Share the slip after saving, or connect for automatic sending.','सहेजकर पर्ची भेजें या अपने आप भेजने के लिए जोड़ें।');
}

function editMobile() {
  const field = $('customer-mobile');
  const raw = field.value;
  if (pendingFit || sessionWanted || speaking) stopVoice();
  if (!ensureDraft() || crossTabConflict) { renderWhatsApp(); return; }
  const number = normalizeMobile(raw);
  invalidMobile = number === null;
  field.value = raw;
  const before = state;
  state = changeMobile(state, number || '');
  if(state!==before) {
    delete state.daily; delete state.dailyPending; delete state.memory;
    checkAgainstHistory(state,preferences.language==='hi');
  }
  if (invalidMobile && state.pendingConfirmation) state = {...state,pendingConfirmation:false};
  if (state !== before && !persist() && crossTabConflict) { state=before; invalidMobile=false; }
  if (state !== before || crossTabConflict) render();
  else renderWhatsApp();
}

async function checkWhatsApp() {
  const token = waToken;
  if (!token || inPractice()) return;
  waConnection = 'checking';
  renderWhatsApp();
  const next = await bridgeRequest(token, 'status');
  if (token !== waToken) return;
  waConnection = next;
  // Re-review if pairing completed after the customer saw a manual-only review.
  if (next==='ready' && state.pendingConfirmation && state.draft?.mobile && !state.draft.orderId) {
    state = {...state,pendingConfirmation:false};
    persist(); render();
  } else renderWhatsApp();
  showToast(next==='ready' ? words('WhatsApp connected in this tab.','इस टैब में WhatsApp जुड़ गया।') :
    words('Check the sender and allow local network access.','सेंडर देखें और लोकल नेटवर्क की अनुमति दें।'));
}

async function sendConfirmed(order) {
  const token = waToken;
  const outcome = await waSender.send(token, order, preferences.language);
  if (waToken === token && ['unknown','failed'].includes(outcome)) waConnection='offline';
  renderWhatsApp();
  if (currentItem()?.id === order.id && currentItem()?.version === 1) showToast($('wa-status').textContent);
}

function openWhatsApp() {
  const order=currentOrder();
  if (!order?.mobile || state.draft || inPractice() || crossTabConflict || ['sent','sending'].includes(waSender.receipt(order))) return;
  window.open(manualLink(order,preferences.language),'_blank','noopener,noreferrer');
}

function setupWhatsApp() {
  if (inPractice()) return;
  const linked = waConnection==='ready';
  const body=element('div',{class:'wa-steps'});
  const actions=[{label:t('close'),action:closeDialog}];
  if (linked) {
    body.append(element('p',{text:words('Keep the helper running and use this tab. Confirming a new order with a mobile number sends the full slip, including notes, to that customer. Only enter a number with their permission.','सेंडर चालू रखें और इसी टैब में काम करें। ग्राहक की सहमति से नंबर डालें। नया ऑर्डर पक्का करने पर पूरी पर्ची नोट सहित जाएगी।')}));
  } else {
    const command='(command -v wacli >/dev/null || brew install openclaw/tap/wacli) && (command -v node >/dev/null || brew install node) && node ~/Downloads/naap-whatsapp.mjs';
    const copyButton=element('button',{type:'button',class:'button button-outline',text:words('Copy command','कमांड कॉपी करें'),onclick:async()=>{
      try {await navigator.clipboard.writeText(command);copyButton.textContent=words('✓ Copied','✓ कॉपी किया');}
      catch {const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}
    }});
    const code=element('code',{text:command});
    body.append(element('p',{text:words('Set up on the computer you use for orders. The QR and linked WhatsApp session stay on that computer.','जिस कंप्यूटर पर ऑर्डर लेते हैं उसी पर सेट करें। QR और WhatsApp सेशन उसी पर रहेंगे।')}),
      element('ol',{},[
        element('li',{},[element('a',{href:'./naap-whatsapp.mjs',download:'naap-whatsapp.mjs',text:words('Download the Naap helper','Naap सेंडर डाउनलोड करें')}),words(' to Downloads.',' और Downloads में रखें।')]),
        element('li',{},[words('On a Mac with Homebrew, run this in Terminal. It installs missing tools and starts the helper.','Mac पर Homebrew हो तो Terminal में यह चलाएँ। इससे ज़रूरी टूल इंस्टॉल होंगे और सेंडर शुरू होगा।'),code,copyButton]),
        element('li',{text:words('On your phone, open WhatsApp → Linked devices → Link a device. Scan the QR in Terminal. Never share it.','फ़ोन में WhatsApp → Linked devices → Link a device खोलें। Terminal में QR स्कैन करें। इसे साझा न करें।')}),
        element('li',{text:words('Keep Terminal open. Use the new Naap tab, allow local network access if asked, and wait for “WhatsApp linked”.','Terminal खुला रखें। नए Naap टैब में लोकल नेटवर्क की अनुमति दें और “WhatsApp जुड़ा है” देखें।')})
      ]),element('small',{},[words('Other computers need Node 18+ and ','दूसरे कंप्यूटर पर Node 18+ और '),element('a',{href:'https://github.com/openclaw/wacli',target:'_blank',rel:'noopener noreferrer',text:'wacli'}),words('. Run node naap-whatsapp.mjs from Downloads.','. Downloads से node naap-whatsapp.mjs चलाएँ।')]));
  }
  body.append(element('p',{text:words('Use only with customer permission. This unofficial CLI may sync chats locally. Automated sending can lead to account restrictions.','ग्राहक की सहमति ज़रूरी है। यह अनौपचारिक CLI चैट कंप्यूटर पर रख सकता है। अपने आप संदेश भेजने से खाते पर रोक लग सकती है।')}),
    element('small',{text:words('Ctrl+C stops the helper. Remove the linked device in WhatsApp to sign out.','Ctrl+C से सेंडर बंद करें। लॉग आउट के लिए WhatsApp में डिवाइस हटाएँ।')}));
  if (waToken) {
    actions.push({label:words('Disconnect tab','टैब हटाएँ'),action:()=>{forgetTab(window);waToken='';waConnection='';closeDialog();renderWhatsApp();}});
    if(!linked) actions.push({label:words('Retry connection','फिर जोड़ें'),primary:true,action:()=>{closeDialog();void checkWhatsApp();}});
  }
  openDialog(linked?words('WhatsApp linked','WhatsApp जुड़ा है'):words('Connect WhatsApp','WhatsApp जोड़ें'),body,{actions});
}

// Keep daily questions and preferred fits in the same command surface as
// measurements. No separate customer database, navigation or sending action.
function renderShop(){
  const hi=preferences.language==='hi', pins=approved(state);
  const m=state.memory, d=state.daily, order=currentOrder(), saved=order&&!state.draft;
  const pin=pins.find(p=>sameFit(p,order));
  const origin=state.draft?.copiedFrom;
  const source=pins.find(p=>p.id===origin?.orderId && p.version===origin.version);
  const panel=$('shop-reply'), line=$('preferred-line'), shortcuts=$('shop-shortcuts');
  const btn=(label,onclick,cls='')=>element('button',{type:'button',class:cls,text:label,onclick});
  const send=(text,ui)=>runCommand(text,'controls',{ui});
  const ask=(text,ui)=>{
    showView('sheet',false);
    send(text,ui);
    if(!panel.hidden)panel.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  const star=words('Preferred fits','पसंद के नाप');
  shortcuts.hidden=!state.orders.length;
  shortcuts.replaceChildren(btn(words('Today’s work','आज का काम'),()=>ask('What’s due today?')),
    btn('★ '+star+(pins.length?' · '+pins.length:''),()=>ask('Show preferred fits',{action:'find'})));
  const blocked=state.pendingCheck||state.fitHold;
  line.replaceChildren();
  line.hidden=!(saved || source&&!state.draft.orderId);
  if(!line.hidden){
    const f=saved?pin:source;
    if(f){
      line.append(element('span',{text:'★ '+words('Preferred fit','पसंद का नाप')+' · '+[f.label,stamp(f)].filter(Boolean).join(' · ')}));
      if(saved)line.append(btn(words('Manage','बदलें'),()=>ask('Show preferred fit',{action:'find',ref:fitRef(f)})));
    } else if(saved){
      line.append(btn('☆ '+words('Remember this fit','यह फिट याद रखें'),()=>send('Remember this fit',{action:'remember'})),
        element('span',{text:order.basis==='finished'?words('After the customer tries it on','ग्राहक के पहनकर देखने के बाद'):words('Finished measurements needed','तैयार कपड़े का नाप चाहिए')}));
    }
  }
  panel.replaceChildren();
  const preview=m?.kind==='found' || m?.kind==='choices' || m?.kind==='remove'&&!order;
  document.body.classList.toggle('preview-fit',!!preview);
  if(preview){
    const record=pins.find(f=>sameFit(f,m.ref));
    $('sheet-heading').textContent=record?record.customer:star;
    $('sheet-heading').parentElement.classList.remove('visually-hidden');
    $('sheet-status').textContent=record?words('Preferred fit','पसंद का नाप'):words('Choose a fit','नाप चुनें');
    $('customer-form').hidden=true;
  }
  const caution=blocked||['basisConflict','askBasis'].includes(state.lastIntent);
  panel.hidden=!(caution||d||m&&m.kind!=='used');
  if(panel.hidden)return;
  panel.className=caution?'needs-check':'';
  const title=caution?words('Check before saving','सेव करने से पहले जाँचें'):d?d.title:
    m.kind==='approve'?words('Remember this fit?','यह फिट याद रखें?'):
    m.kind==='remove'?words('Remove preferred fit?','पसंद का नाप हटाएँ?'):star;
  const bar=element('div',{class:'shop-head'},[element('strong',{text:title})]);
  const dismiss=()=>{
    if(state.dailyPending||['approve','remove'].includes(m?.kind)){send('cancel');return;}
    stopVoice();
    if(m?.kind==='found' && m.returnId && state.orders.some(o=>o.id===m.returnId))state.selectedOrderId=m.returnId;
    delete state.memory; delete state.daily;
    state.message='';state.lastIntent='idle';customFeedback='';render();
  };
  if(!caution && !state.dailyPending && !['approve','remove'].includes(m?.kind))
    bar.append(btn(words('Close','बंद करें'),dismiss));
  panel.append(bar,element('p',{text:feedbackMessage()}));
  const actions=element('div',{class:'shop-buttons'});
  const action=(label,click,primary=false)=>actions.append(btn(label,click,'button '+(primary?'button-green':'button-outline')));
  if(caution){
    const c=state.fitHold||state.pendingCheck;
    if(!c){
      if(state.lastIntent==='askBasis'){
        action(words('Body','शरीर'),()=>send('basis body'));
        action(words('Finished garment','तैयार कपड़ा'),()=>send('basis finished'));
        panel.append(actions);
      }
      return;
    }
    if(!state.fitHold||c.explicit)action(words('Keep ','पहले जैसा ')+displayNumber(c.before)+'″',()=>send('keep previous'));
    const heard=c.value??c.proposed;
    if(finite(heard))action(words('Use ','रखें ')+displayNumber(heard)+'″',()=>send(c.key+' '+heard));
    if(state.draft)action(words('Remeasure','फिर नापें'),()=>openPad(FIELDS.findIndex(f=>f.key===c.key)));
  }else if(state.dailyPending || m?.kind==='approve' || m?.kind==='remove'){
    if(m?.kind==='approve'){
      const tag=element('input',{id:'fit-tag',maxlength:80,value:m.label,autocomplete:'off',
        placeholder:words('e.g. Blue Diwali','जैसे नीला दिवाली')});
      tag.oninput=()=>{
        const clean=tag.value.trim();
        m.label=clean;
        tag.setCustomValidity(validTag(clean)?'':words('Enter a short plain label.','एक छोटा सा नाम दें।'));
      };
      tag.onkeydown=e=>{if(e.key==='Enter'&&tag.reportValidity()){e.preventDefault();send('confirm');}};
      panel.append(element('label',{class:'tag-field'},[words('Name this fit (optional)','पहचान के लिए नाम (वैकल्पिक)'),tag]));
    }
    action(state.dailyPending?words('Mark ready','तैयार करें'):m.kind==='approve'?words('Customer approved','ग्राहक को पसंद है'):words('Remove','हटाएँ'),
      ()=>{if(!$('fit-tag')||$('fit-tag').reportValidity())send('confirm');},true);
    action(words('Cancel','रद्द करें'),()=>send('cancel'));
  }else if(d){
    const items=new Map(state.orders.map(o=>[o.id,o]));
    const list=element('div',{class:'shop-list'});
    for(const id of d.ids){
      const o=items.get(id);
      if(o) list.append(btn([o.customer,titleFor(o),o.id,o.status==='ready'?phaseName(o.status):dueLabel(o,dateToday(),hi)].join(' · '),()=>openJob(o.id)));
    }
    if(list.childElementCount)panel.append(list);
    action(words('What first?','पहले क्या?'),()=>ask('What should I do first?'));
    action(words('Tomorrow','कल'),()=>ask('What is due tomorrow?'));
    action(words('For pickup','लेना बाकी'),()=>ask('Ready orders ki list batao'));
  }else if(m.kind==='choices'){
    const list=element('div',{class:'shop-list'});
    const index=new Map(pins.map(p=>[stamp(p),p]));
    for(const ref of m.refs){
      const f=index.get(stamp(ref));if(!f)continue;
      const number=f.mobile?' · •••• '+f.mobile.slice(-4):'';
      list.append(btn(fitName(f,hi)+number+' · '+summarySize(f),()=>send('Choose fit',{...m.intent,ref})));
    }
    panel.append(list);
  }else if(m.kind==='found'){
    const f=pins.find(p=>sameFit(p,m.ref));if(!f)return;
    panel.append(element('p',{class:'preferred-measures',text:measurementsOf(f,hi)}));
    if(f.notes)panel.append(element('p',{text:f.notes}));
    action(words('Repeat preferred fit','इसी नाप से बनाएँ'),()=>send('Repeat preferred fit',{action:'repeat',ref:m.ref}),true);
    action(words('Remove from preferred','पसंद से हटाएँ'),()=>send('Forget this fit',{action:'forget',ref:m.ref}));
  }else if(m.kind==='done'&&pin){
    action(words('Repeat preferred fit','इसी नाप से बनाएँ'),()=>send('Repeat preferred fit',{action:'repeat',ref:fitRef(pin)}),true);
  }
  if(actions.childElementCount)panel.append(actions);
}

function render() {
  const item = currentItem();
  const draft = state.draft;
  const order = currentOrder();
  const isSaved = !draft && Boolean(order);
  FIELDS=fieldsFor(item);
  if(rowGarment!==garmentOf(item)){
    makeMeasurementRows(); translateRows();
  }
  const wholeChanges=renderFitting(item,draft,order);
  renderCoach();
  renderTrial();
  $('sheet-heading').textContent = item?.customer || words('New '+garmentLabel(item).toLowerCase(),titleFor(item)+' · नया ऑर्डर');
  $('sheet-heading').parentElement.classList.toggle('visually-hidden',!item?.customer);
  $('customer-form').hidden = Boolean(item?.customer);
  $('rename').hidden=!(draft?.customer && !draft.orderId && !draft.copiedFrom);
  $('rename').textContent=words('Edit name','नाम बदलें');
  renderGarment(item,!!(isSaved||draft?.copiedFrom||draft?.orderId));
  $('revision-label').textContent = draft ? (draft.orderId?draft.orderId+' · v'+(draft.baseVersion+1):'') : order ? `${order.id} · v${order.version}` : '';
  const canChange=!isSaved&&!crossTabConflict;
  $('fitting-meta').hidden=!item?.customer;
  $('due-row').hidden=false;
  $('fit-type').hidden=false;
  $('notes-row').hidden=false;
  $('job-note').hidden=isSaved;
  $('confirmed-note').hidden=!isSaved;
  $('confirmed-note').textContent=item?.notes||'—';
  if (document.activeElement !== $('due-date')) $('due-date').value = item?.dueDate || '';
  $('due-date').hidden=isSaved;
  $('due-text').hidden=!isSaved;
  $('due-text').textContent=item?.dueDate?dateLabel(item.dueDate,true):words('No date','तारीख नहीं रखी');
  $('due-date').disabled=!canChange; $('basis').disabled=!canChange;
  $('tomorrow').hidden=$('in-week').hidden=!canChange;
  $('job-note').disabled=!canChange;
  $('discard-button').hidden=!draftUsed();
  $('discard-button').textContent=words('Discard','हटाएँ');
  $('undo-button').disabled = !state.undoStack?.length;
  document.body.dataset.job=isSaved?'saved':draft?'draft':'new';
  $('customer-submit').textContent=t('startJob');
  $('customer-input').placeholder=state.orders.length?t('namePlaceholder'):words('e.g. Meera','जैसे मीरा');
  if(item?.customer)$('prior-fits').hidden=true;
  $('sheet-status').textContent=isSaved?words('Work slip','पर्ची') : state.pendingConfirmation?t('reviewed'):draftUsed()?words('Draft','ड्राफ्ट'):t('newFitting');
  renderStatus(order,isSaved);
  paintRows(item,draft,isSaved,wholeChanges);

  $('review-button').disabled = !item;
  $('confirm-button').hidden = isSaved;
  $('confirm-button').disabled = !!pendingFit || Boolean(state.pendingCheck || state.fitHold) || !draft || crossTabConflict || !draft.customer || !!missingFields().length;
  $('confirm-button').firstElementChild.textContent = t(state.pendingConfirmation ? 'confirm':'saveSlip');
  $('edit-button').hidden = !isSaved;
  $('save-hint').textContent = t(state.pendingConfirmation ? 'reviewHint' : isSaved ? 'savedHint':'saveHint');
  if(!isSaved && !state.pendingConfirmation){
    const missing=missingFields().length;
    $('save-hint').textContent=!item?.customer?words('Customer name needed','ग्राहक का नाम चाहिए'):
      missing?words(missing+' still to measure',missing+' नाप बाकी'):words('All '+FIELDS.length+' taken','सभी नाप दर्ज');
  }
  $('feedback-message').textContent = feedbackMessage();
  const feedback = $('fit-feedback');
  feedback.className = `fit-feedback${state.needsClarification?.length ? ' error-feedback' : state.pendingConfirmation ? ' review-ready' : state.lastIntent === 'confirm' ? ' saved-feedback' : ''}`;
  feedback.hidden=!(state.nameUnclear||state.fabricConversion||state.needsClarification?.length||state.pendingCheck||state.pendingConfirmation||customFeedback&&customFeedback!=='demoPrompt'||state.lastIntent==='confirm');
  if(state.pendingCheck || state.fitHold || ['basisConflict','askBasis'].includes(state.lastIntent))feedback.hidden=true;
  $('keep-value')?.remove();
  if(state.pendingCheck)feedback.append(element('button',{id:'keep-value',type:'button',class:'button button-outline',text:words('Keep previous','पहले जैसा रखें'),onclick:()=>runCommand('keep previous','controls')}));
  const reasons = state.needsClarification?.slice(1) || [];
  $('clarification-list').hidden = !reasons.length;
  $('clarification-list').replaceChildren(...reasons.map(reason=>element('li',{text:localizedProblem(reason)})));
  $('last-transcript').textContent = state.lastTranscript || t('transcriptPlaceholder');
  $('last-transcript').classList.toggle('empty-transcript',!state.lastTranscript);
  $('transcript-source').hidden = !latestSource || !state.lastTranscript;
  $('transcript-source').textContent = sourceLabel(latestSource);
  document.querySelector('.transcript-box').hidden=!state.lastTranscript || !['text','voice'].includes(latestSource);
  renderOrders();
  renderShop();
  renderStorage();
  renderSpeech();
  renderWhatsApp();
}
function sourceLabel(source) {
  if (source === 'voice') return t('voiceSource') + ' · ' + provider.name(transcriptProvider)+(Number.isFinite(speechMs)?' · '+(speechMs/1000).toFixed(2)+' s':'');
  if (source === 'text') return t('textSource');
  if (source === 'example') return t('exampleSource');
  if (source === 'fictional-demo') return t('practiceSource');
  return t('buttonSource');
}
function dateToday(){return localDay(new Date(),'Asia/Kolkata');}
function showView(view,top=true){
  document.body.dataset.view=view;
  $('orders-tab').setAttribute('aria-pressed',String(view==='orders'));
  $('sheet-tab').setAttribute('aria-pressed',String(view==='sheet'));
  if(top && window.matchMedia('(max-width:850px)').matches)window.scrollTo(0,0);
}
function draftUsed(){return hasDraftDetails(state.draft);}
function openJob(id,repeat=false){
  if(draftUsed()) {openOrderDialog(id);return;}
  if(state.draft && !runCommand('discard draft','controls'))return;
  $('customer-input').value='';$('prior-fits').hidden=true;
  if(runCommand((repeat?'repeat order ':'show order ')+id,'controls')){
    showView('sheet');goToSheet();
  }
}
function suggestFits(){
  const q=$('customer-input').value.trim(), panel=$('prior-fits');
  const found=q && !draftUsed()?listOrders(state.orders,{today:dateToday(),query:q}).slice(0,4):[];
  panel.hidden=!found.length;
  panel.replaceChildren(...found.map(o=>element('button',{type:'button',onclick:()=>openJob(o.id,true)},[
    element('span',{text:o.customer+' · '+o.id+' · '+summarySize(o)}),
    element('b',{text:words('Reuse fit','यही नाप लें')+' ↗'})
  ])));
}
function phaseName(status){
  return status==='ready'?t('ready'):status==='delivered'?words('Delivered','दे दिया'):words('In work','सिलाई जारी');
}
function renderOrders(){
  const hi=preferences.language==='hi', day=dateToday(), orders=state.orders;
  const count=countsFor(orders,day);
  $('today-long').textContent=new Intl.DateTimeFormat(hi?'hi-IN':'en-IN',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Kolkata'}).format(new Date());
  $('book-empty').hidden=!!count.all;
  $('order-count').textContent=count.all;
  $('tab-count').textContent=count.all;
  $('practice-button').hidden=practiceBook||!count.all;
  $('search-box').hidden=!count.all;
  $('search').setAttribute('aria-label',t('search'));
  if(!count.all)orderFilter='all';
  const labels={all:words('All orders','सभी ऑर्डर'),today:words('Due today','आज देने हैं'),late:words('Overdue','देरी'),work:phaseName('open'),ready:phaseName('ready'),soon:words('Upcoming','आगे के'),delivered:phaseName('delivered')};
  const filters=$('day-tabs');
  filters.replaceChildren(...['late','today','ready'].map(key=>element('button',{
    type:'button',class:'day-'+key,'aria-pressed':String(orderFilter===key),disabled:!count.all,
    onclick:()=>{orderFilter=orderFilter===key?'all':key;$('search').value='';renderOrders();}
  },[element('b',{text:count[key]}),element('span',{text:labels[key]})])));
  const query=$('search').value.trim();
  const sorted=listOrders(orders,{today:day,filter:orderFilter,query});
  $('order-summary').hidden=!count.all;
  const menu=$('show-all');
  menu.setAttribute('aria-label',words('Show orders','ऑर्डर चुनें'));
  menu.replaceChildren(...['all','work','late','today','soon','ready','delivered'].map(key=>element('option',{value:key,text:labels[key]+' ('+count[key]+')'})));
  menu.value=orderFilter;
  $('matches').textContent=query?sorted.length+' / '+orders.length:words('By due date','तारीख के क्रम में');
  const list=$('order-list');
  const pinned=new Set((state.approvedFits||[]).map(f=>f.id));
  list.replaceChildren(...sorted.map(o=>{
    const dayType=o.status!=='open'?o.status:!o.dueDate?'none':o.dueDate<day?'late':o.dueDate===day?'today':'soon';
    const name=element('span',{class:'row-customer',text:o.customer});
    const savedFit=pinned.has(o.id);
    const detail=element('span',{class:'order-sub',text:(savedFit?'★ ':'')+o.id+'  ·  '+summarySize(o)});
    const due=element('span',{class:'date-stamp '+dayType,text:o.status==='open'?dueLabel(o,day,hi):phaseName(o.status)});
    const button=element('button',{type:'button',class:'order-line',onclick:()=>openJob(o.id)},[
      element('span',{class:'customer-initial',text:o.customer[0]?.toUpperCase()}),element('span',{class:'order-info'},[name,detail]),due
    ]);
    const actions=element('div',{class:'order-links'},[
      element('button',{type:'button',text:t('viewSlip'),onclick:()=>openOrderDialog(o.id)}),
      draftUsed()?null:element('button',{type:'button',text:words('Repeat fit ↗','फिर बनाएँ ↗'),onclick:()=>openJob(o.id,true)})
    ]);
    return element('article',{class:'order-card'+(state.selectedOrderId===o.id?' selected':'')},[button,actions]);
  }));
  if(count.all&&!sorted.length){
    list.append(element('p',{class:'none-here',text:query?t('noMatches'):words('No orders in this group.','इस सूची में कोई ऑर्डर नहीं।')}));
    if(query&&!draftUsed()&&/^[\p{L}\p{M} .’'\-]{1,60}$/u.test(query)){
      list.append(element('button',{type:'button',class:'button button-outline',text:words('New order for ','नया ऑर्डर · ')+query,onclick:()=>{
        requestNewFitting();$('customer-input').value=query;inputName();
      }}));
    }else list.append(element('button',{type:'button',class:'button button-outline',text:labels.all,onclick:()=>{orderFilter='all';$('search').value='';renderOrders();}}));
  }
}

function renderStatus(order, saved){
  const panel=$('order-progress');
  panel.hidden=!saved;
  panel.replaceChildren();
  if(!saved)return;
  const status=order.status;
  const advance=status==='ready'?'mark delivered':status==='open'?'mark ready':'reopen order';
  const label=status==='ready'?words('Mark delivered','दे दिया'):status==='open'?words('Mark ready','तैयार है'):words('Reopen','फिर खोलें');
  const change=command=>{
    if(!currentSlip(order)||currentOrder()?.id!==order.id||state.draft)return;
    if(runCommand(command,'controls')){
      orderFilter='all';renderOrders();
      showToast(order.id+' · '+order.customer+' · '+phaseName(currentOrder().status));
    }
  };
  panel.append(element('span',{class:'phase '+status,text:phaseName(status)}),
    element('button',{type:'button',class:'button button-outline',text:label,onclick:()=>change(advance)}));
  if(status==='ready') panel.append(element('button',{type:'button',class:'reopen',text:words('Reopen','फिर खोलें'),onclick:()=>change('reopen order')}));
}

function discard(){
  if(!state.draft)return;
  openDialog(words('Discard this draft?','यह ड्राफ्ट हटाएँ?'),words('Saved slips and their measurements will stay in the book.','सेव की गई पर्चियाँ और उनके नाप बही में रहेंगे।'),{actions:[
    {label:t('keepDraft'),action:closeDialog},{label:words('Discard draft','ड्राफ्ट हटाएँ'),primary:true,action:()=>{closeDialog();runCommand('discard draft','controls');}}
  ]});
}


function reduceMotion() { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
function showToast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(()=>{ $('toast').hidden = true; },4200);
}

// A control, new utterance or closed microphone always wins over a late answer.
function cancelFit(preserve=true) {
  if(!pendingFit)return;
  const old=pendingFit;
  pendingFit=null;
  old.controller.abort();
  if (preserve && old.voiceText) {
    const field=$('command-input');
    if(!field.value.trim() || field.dataset.recovery===field.value) {
      field.value=old.voiceText;
      field.dataset.recovery=field.value;
      $('command-details').open=true;
    }
  }
  if(speechStatus==='checkingSpeech')speechStatus='idle';
  $('command-submit').disabled=false;
  $('command-submit').textContent=t('applyCommand');
  $('interim-transcript').hidden=true;
  $('last-transcript').hidden=false;
  $('confirm-button').disabled=true;
}
async function clarifyFit(plan,command,source) {
  const token={controller:new AbortController(),book:state,voiceText:source==='voice'?command:''};
  pendingFit=token;
  state.pendingConfirmation=false;
  clearTimeout(restartTimer);
  clearTimeout(startWatch);
  const old=recognition;
  recognition=null;starting=listening=false;
  try{old?.abort();}catch{}
  if(source==='voice')speechStatus='checkingSpeech';
  render();
  $('confirm-button').disabled=true;
  $('command-submit').disabled=true;
  $('command-submit').textContent=words('Checking…','जाँच रहे हैं…');
  if(source==='voice'){
    $('last-transcript').hidden=true;
    $('interim-transcript').textContent=command;
    $('interim-transcript').hidden=false;
    document.querySelector('.transcript-box').hidden=false;
  }
  const result=await requestFit(plan,token.controller.signal);
  if(pendingFit!==token)return false;
  cancelFit(false);
  if(token.book!==state || crossTabConflict || (source==='voice'&&!sessionWanted))return false;
  return runCommand(command,source,{resolved:result});
}

function runCommand(text,source='text',{speak=false,resolved=null,ui=null}={}) {
  const command = String(text || '').trim();
  if (!command) return false;
  if (crossTabConflict) { customFeedback='crossTab'; render(); return false; }
  if(pendingFit)cancelFit();
  if (source!=='voice') {
    voiceErrorKey='';
    if (turns.pending || speechStatus==='transcribing') state.pendingConfirmation=false;
    turns.forget();
    if (sessionWanted || speaking) stopVoice();
  }
  customFeedback='';
  if (/^(stop listening|stop voice|stop session|माइक बंद|सुनना बंद|बस|रुको)[.,!?।]*$/i.test(command)) {
    stopVoice();
    return true;
  }
  const checkName = command.replace(/[.!?।]+$/u,'').match(/^(?:check (?:this )?(.+)|(.+) (?:जाँचें|जांचो|जाँचो))$/iu);
  if (!state.draft && currentOrder() && !state.pendingCheck &&
    (/^(?:check garment|check this garment|tape check|पोशाक जाँचें|नाप मिलाओ)[.!?।]*$/iu.test(command) ||
      (checkName && garmentKey(checkName[1]||checkName[2])===currentOrder().garment))) {
    showTape(currentOrder());
    return true;
  }
  let before = copy(currentItem()?.measurements || {});
  const wasGarment=garmentOf(currentItem());
  const prev = state;
  try {
    const context={now:new Date(),source,language:preferences.language,ui};
    const plan=resolved?{result:resolved}:bookAttempt(state,command,askedKey,context);
    if(plan.text && navigator.onLine!==false)return clarifyFit(plan,command,source);
    state=plan.result;
    if (invalidMobile && (state.pendingConfirmation || state.orders.length > prev.orders.length ||
        (state.lastIntent==='confirm' && !state.draft))) {
      state=prev; render(); $('customer-mobile').reportValidity(); return false;
    }
    if(source==='voice' && !state.pendingCheck && !fieldQuestion() && state.needsClarification?.length && (!$('command-input').value.trim() ||
        $('command-input').dataset.recovery===$('command-input').value)){
      $('command-input').value=command;
      $('command-input').dataset.recovery=command;
      $('command-details').open=true;
    }else if(source==='voice' && $('command-input').dataset.recovery===$('command-input').value){
      $('command-input').value='';$('command-input').rows=2;delete $('command-input').dataset.recovery;
    }
    latestSource = source;
    if(state.lastIntent==='ready'||state.lastIntent==='daily')orderFilter='all';
    if (source === 'voice') transcriptProvider = provider.id;
    if(state.lastIntent==='readingChecked' && source!=='voice')showToast(state.message);
    if (state.lastIntent==='confirm' || state.lastIntent==='list') $('search').value='';
    lastChanges={};
    FIELDS=fieldsFor(currentItem());
    if(wasGarment!==garmentOf(currentItem())){before={};guide=0;}
    const after=currentItem()?.measurements || {};
    if (!state.needsClarification?.length) for (const field of FIELDS) {
      if (finite(after[field.key]) && after[field.key] !== before[field.key]) lastChanges[field.key]={from:before[field.key],to:after[field.key]};
    }
    if (['edit','open','discard','repeat'].includes(state.lastIntent)) lastChanges={};
    if(state.lastIntent==='confirm'){orderFilter='all';guide=0;}
    else if(['repeat','open','edit'].includes(state.lastIntent))guide=FIELDS.indexOf(primaryField(currentItem()));
    else if(state.pendingCheck || state.fitHold)guide=FIELDS.findIndex(f=>f.key===(state.pendingCheck||state.fitHold).key);
    else if(source!=='controls'&&Object.keys(lastChanges).length)guide=FIELDS.findIndex(f=>f.key===Object.keys(lastChanges).at(-1));
    else if(!currentItem()?.customer)guide=0;
    const next=nextReading(state);
    if(next&&source!=='controls')guide=FIELDS.indexOf(next);
    if(guide<0)guide=0;
    const stored = persist();
    if (!stored && crossTabConflict) {
      state=prev; lastChanges={}; customFeedback='crossTab';render();return false;
    }
    if (waConnection === 'ready' && waToken && !invalidMobile) {
      const order = newRecipient(prev, state, stored, inPractice());
      if (order) void sendConfirmed(order);
    }
    trackTrial(trial,state,source,performance.now());
    render();
    if(state.lastIntent==='list'){
      orderFilter='all';renderOrders();showView('orders');
    } else if(['draft','repeat','open','edit','confirm','undo','daily','memory','fitHold'].includes(state.lastIntent))showView('sheet',false);
    if(state.pendingCheck||state.fitHold||['basisConflict','askBasis'].includes(state.lastIntent)||state.daily||state.memory && state.memory.kind!=='used'){
      $('shop-reply').scrollIntoView({block:'nearest',behavior:'instant'});
    }
    if ((source==='voice' && preferences.autoReadback) || speak) say(source==='voice' ? spokenFeedback() : feedbackMessage());
    return !state.needsClarification?.length || Boolean(state.pendingCheck && state.pendingCheck.proposed!=null);
  } catch (error) {
    console.error('Naap could not process a command.',error);
    state.pendingConfirmation=false;
    customFeedback='genericError';
    render();
    if (source==='voice' && preferences.autoReadback) say(t('genericError'));
    return false;
  }
}

function renderSpeech() {
  const hasRecognition = provider.available;
  provider.render(['speechFailed','micSilent','micMissing','micNetwork','micLimit'].includes(voiceErrorKey));
  $('browser-privacy').hidden = true;
  const canCompare=practiceRoute && provider.canCompare;
  $('compare-setting').hidden=!canCompare;
  $('compare-next').disabled=sessionWanted;
  $('compare-text').textContent=words('Compare next clip on Sarvam and ElevenLabs. Only '+provider.name(provider.id)+' enters the order.',
    'अगली क्लिप Sarvam और ElevenLabs को भेजें। ऑर्डर में सिर्फ़ '+provider.name(provider.id)+' का नतीजा लगेगा।');
  const active=sessionWanted;
  const question=nextReading(state);
  const nextAsked=!state.fitHold&&!state.daily&&!state.memory&&question&&(!state.needsClarification?.length||state.pendingField===question.key);
  $('speech-question').hidden=!nextAsked;
  if(nextAsked && fieldQuestion() && !state.pendingCheck && !customFeedback) $('fit-feedback').hidden=true;
  askedKey=nextAsked?question.key:null;
  if(nextAsked) $('speech-question').textContent=fieldQuestion() || words('Next, '+question.label.toLowerCase()+' in inches? Say the number or name a different field.',
    'अब '+question.hi+' कितने इंच? अंक बोलें या दूसरे नाप का नाम लें।');
  $('type-toggle').setAttribute('aria-label',t('typeNow'));
  const comparingClip=comparing || (canCompare && $('compare-next').checked);
  const service=provider.name(provider.id);
  $('voice-disclosure').textContent=comparingClip ?
    words('One clip goes to both services. Both may charge for transcription.','एक क्लिप दोनों सेवाओं को जाएगी। दोनों का शुल्क लग सकता है।') :
    provider.cloud?words('Mic clips go to '+service+'. Naap saves no audio.', 'आवाज़ '+service+' को जाती है। Naap ऑडियो सेव नहीं करता।'):'';
  $('mic-lang').textContent=preferences.speechLanguage==='hi-IN'?'हिन्दी':'EN';
  $('voice-settings').setAttribute('aria-label',words('Voice settings','आवाज़ की सेटिंग'));
  document.querySelector('.mic-status-line').hidden=!active&&!speaking;
  const example=$('coach-text').textContent;
  $('mic-button').title=example;
  $('voice-settings').title=provider.name(provider.id)+' · '+words('Voice settings','आवाज़ की सेटिंग');
  $('mic-button').classList.toggle('manual',provider.cloud);
  $('voice-reply').hidden = !$('shop-reply').hidden || (!active || nextAsked) && !['trailing','repeated'].includes(customFeedback);
  $('voice-reply').textContent = feedbackMessage();
  $('mic-button').classList.toggle('is-active',active);
  $('mic-button').classList.toggle('is-speaking',speaking);
  $('mic-button').classList.toggle('is-listening',speechStatus === 'listening');
  $('mic-button').setAttribute('aria-pressed',String(active));
  $('mic-button').disabled = !hasRecognition || crossTabConflict || provider.checking;
  $('mic-label').textContent = t(!hasRecognition?'voiceUnavailable':active?'stopSession':'startSession');
  $('mic-detail').textContent = t(!hasRecognition?'useText':speaking?'replyDetail':active?'stopDetail':'micDetail');
  const labelKey = !hasRecognition ? 'unsupported' : speechStatus === 'idle' ? 'micReady' : speechStatus;
  $('mic-status').textContent=provider.checking ? t('checkingProvider') :
    comparing ? words('Comparing one clip… Mic paused','एक क्लिप की तुलना हो रही है… माइक रुका है') :
    t(labelKey).replace('{service}',service);
  provider.paint({active, status:speechStatus, button:$('mic-button'), label:$('mic-label'),
    hint:$('mic-detail'), message:$('mic-status')});
  if(!active&&!speaking&&hasRecognition){
    $('mic-label').textContent=state.pendingConfirmation?words('Confirm by voice','बोलकर पक्का करें'):
      !state.draft && currentOrder()?words('Speak a change','बदलाव बोलें'):t('startSession');
    const suggestion=nextAsked ? (preferences.speechLanguage==='hi-IN'?'“'+question.hi+'”':'“'+question.label+'”') :
      example.length>65?example.split(',').slice(0,2).join(',')+'…”':example;
    const mode=provider.cloud ? service+' · '+($('send-mode')?.value==='tap'?words('Tap to send','बटन दबाकर'):words('Pause to send','रुकने पर भेजें')) : provider.name(provider.id);
    $('mic-detail').textContent=mode+' · '+(nextAsked?words('Say a number','नाप बोलें'):suggestion);
  }
  $('mic-state-dot').className=`mic-state-dot ${voiceErrorKey?'error':speechStatus==='listening'?'listening':speaking?'speaking':''}`;
  $('voice-error').hidden=!voiceErrorKey;
  if(voiceErrorKey) $('voice-error').textContent=t(voiceErrorKey).replace('{service}',service);
}
function restartListening(delay=provider.cloud ? 100 : 350) {
  clearTimeout(restartTimer);
  if (pendingFit || !sessionWanted || speaking || !provider.available) return;
  speechStatus='restarting';
  renderSpeech();
  restartTimer=setTimeout(()=>{ if(sessionWanted && !speaking && !listening && !starting) beginListening(); },delay);
}
function beginListening() {
  if(pendingFit || !provider.available || !sessionWanted || speaking || recognition || listening || starting) return;
  voiceErrorKey='';
  starting=true;
  speechStatus='starting';
  renderSpeech();
  let instance;
  const serviceError = provider.cloud ? 'speechFailed' : 'micService';
  try {instance=provider.create();}
  catch { micFailure(serviceError);return; }
  recognition=instance;
  instance.lang=preferences.speechLanguage;
  instance.continuous=true;
  instance.interimResults=true;
  instance.maxAlternatives=1;
  const watch = (ms) => {
    clearTimeout(startWatch);
    startWatch=setTimeout(()=>{if(instance===recognition) micFailure(serviceError);}, ms);
  };
  // Some browser recognizers emit no-speech or go quiet without firing
  // onend. Retire that instance before one bounded retry.
  const quietBrowser=()=>{
    if(instance!==recognition) return;
    if(turns.pending || silenceRestarts>=1) return micFailure(turns.pending?'trailing':'micSilent');
    ++silenceRestarts;
    clearTimeout(startWatch);
    recognition=null;
    listening=starting=false;
    try{instance.abort();}catch{}
    restartListening();
  };
  const browserWatch=()=>{
    if(provider.cloud) return;
    clearTimeout(startWatch);
    startWatch=setTimeout(quietBrowser,25000);
  };
  instance.onstart=()=>{
    if(instance!==recognition || !sessionWanted || speaking){try{instance.abort();}catch{}return;}
    clearTimeout(startWatch);
    if(provider.cloud) watch(62000); else browserWatch();
    starting=false;listening=true;speechStatus='listening';renderSpeech();
  };
  turns.begin();
  gotInput=false;
  watch(15000);
  const held=instance.onlimit;
  instance.onlimit=()=>{ if(instance===recognition){clearTimeout(startWatch); held?.();} };
  if(provider.cloud) instance.onspeechend=()=>{
    if(instance!==recognition || !sessionWanted || speaking) return;
    watch(24000);
    listening=false;speechStatus='transcribing';renderSpeech();
  };
  instance.onspeechstart=()=>{ if(instance===recognition){ browserWatch(); turns.speaking(); } };
  instance.onresult=event=>{
    if(instance!==recognition || !sessionWanted || speaking) return;
    browserWatch();
    speechMs=instance.elapsed ?? null;
    gotInput=true;
    emptyStarts=0;
    silenceRestarts=0;
    turns.accept(event);
  };
  instance.onerror=event=>{
    if(instance!==recognition || speaking) return;
    starting=false;listening=false;
    if(['no-speech','aborted'].includes(event.error) && !provider.cloud && sessionWanted) return quietBrowser();
    // A single quiet clip or an empty transcript needn't end the fitting.
    // Never automatically replay audio or retry network and quota failures.
    if(event.error==='no-speech' && provider.cloud && !instance.manual &&
       sessionWanted && !state.pendingConfirmation && !silenceRestarts && !gotInput) {
      ++silenceRestarts;
      clearTimeout(startWatch);
      recognition=null;
      turns.cancel();
      restartListening(150);
      return;
    }
    if(event.error==='too-long' && event.transcript){
      speechMs=instance.elapsed ?? null;
      const field=$('command-input');
      if(!field.value.trim()||field.dataset.recovery===field.value){
        field.value=event.transcript;
        field.dataset.recovery=field.value;
        field.rows=4;
      }else{
        // Preserve a separate unsent typed instruction as well.
        state.lastTranscript=event.transcript;
        latestSource='voice';transcriptProvider=provider.id;
      }
    }
    const errors={'too-long':'micTooLong','limit':'micLimit','not-allowed':'micBlocked','service-not-allowed':'micBlocked','audio-capture':'micMissing','network':'micNetwork','no-speech':'micSilent','language-not-supported':'micLanguage'};
    micFailure(event.error==='speech-failed' ? 'speechFailed' : errors[event.error] || serviceError);
  };
  instance.onend=()=>{
    if(instance!==recognition) return;
    clearTimeout(startWatch);
    recognition=null;listening=false;starting=false;
    if(!gotInput && ++emptyStarts>=3){
      micFailure('idleSpeech');return;
    }
    turns.end(provider.cloud);
    if(sessionWanted && !speaking && !turns.pending) restartListening();
    else if(!speaking) {speechStatus=turns.pending?'checkingSpeech':'idle';renderSpeech();}
  };
  try{instance.start();}catch{
    micFailure(serviceError);
  }
}
function micFailure(key){
  trackTrial(trial,state,'speechIssue');
  stopVoice();
  voiceErrorKey=key;
  state.pendingConfirmation=false;
  $('command-details').open=true;
  render();
}
function stopVoice({cancelSpeech=true}={}) {
  if(sessionWanted) $('compare-next').checked=false;
  comparing=false;
  const cancelled=!!pendingFit;
  cancelFit();
  sessionWanted=false;listening=false;starting=false;
  const cancelledReview=(turns.pending || speechStatus==='transcribing') && state.pendingConfirmation;
  if (cancelledReview) {
    state.pendingConfirmation=false;
    customFeedback='reviewFirst';
  }
  clearTimeout(startWatch); turns.cancel();
  clearTimeout(restartTimer);
  const previous=recognition;
  recognition=null;
  try{previous?.abort();}catch{}
  provider.close();
  if(cancelSpeech){
    speechEpoch++;clearTimeout(speechTimer);speaking=false;
    if(hasSynthesis) speechSynthesis.cancel();
  }
  speechStatus=speaking?'speaking':'idle';
  $('interim-transcript').hidden=true;
  if (cancelledReview || cancelled) render(); else renderSpeech();
}
function say(text) {
  if(!text) return;
  if(!hasSynthesis){showToast(t('speechMissing'));if(sessionWanted && !recognition) restartListening();return;}
  speechEpoch++;
  const epoch=speechEpoch;
  clearTimeout(restartTimer);clearTimeout(speechTimer);
  speaking=true;speechStatus='speaking';
  clearTimeout(startWatch);
  const previous=recognition;
  recognition=null;listening=false;starting=false;
  try{previous?.abort();}catch{}
  speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=preferences.language==='hi'?'hi-IN':'en-IN';
  utterance.rate=state.pendingConfirmation ? (preferences.language==='hi'?.88:.94) : 1;
  const voices=speechSynthesis.getVoices();
  const preferred=voices.find(v=>v.lang.toLowerCase()===utterance.lang.toLowerCase()) || voices.find(v=>v.lang.toLowerCase().startsWith(utterance.lang.slice(0,2)));
  if(preferred) utterance.voice=preferred;
  let settled=false;
  const finish=(failed=false)=>{
    if(settled || epoch!==speechEpoch) return;
    settled=true;clearTimeout(speechTimer);speaking=false;
    if(failed) showToast(t('playbackFail'));
    speechStatus='idle';renderSpeech();
    // Leave a gap after TTS so the recognizer cannot hear its own tail.
    if(sessionWanted) restartListening(provider.cloud ? 320 : 700);
  };
  utterance.onend=()=>finish();
  utterance.onerror=()=>finish(true);
  renderSpeech();
  try{
    speechSynthesis.speak(utterance);
    speechTimer=setTimeout(()=>{ if(epoch===speechEpoch){speechSynthesis.cancel();finish(true);} },Math.min(60000,Math.max(12000,text.length*115)));
  }catch{finish(true);}
}

function openDialog(title,body,{eyebrow,actions=[]}={}) {
  stopVoice();
  const dialog=$('details-dialog');
  $('dialog-eyebrow').textContent=eyebrow || 'NAAP / नाप';
  const content=$('dialog-content');
  content.replaceChildren(element('h2',{class:'dialog-title',id:'modal-heading',text:title}));
  if(typeof body==='string') content.append(element('p',{class:'confirmation-copy',text:body}));
  else if(body) content.append(body);
  if(actions.length) content.append(element('div',{class:'dialog-actions'},actions.map(action=>{
    const button=element('button',{type:'button',class:`button ${action.primary?'button-green':'button-outline'}`,text:action.label});
    button.addEventListener('click',action.action);
    return button;
  })));
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
}
function closeDialog(){ $('details-dialog').close(); }
function requestNewFitting() {
  const begin=()=>{
    if(state.draft) runCommand('discard draft','controls');
    runCommand('new kurta','controls');
    closeDialog();
    $('customer-input').value='';
    showView('sheet');goToSheet();
    $('customer-input').focus();
  };
  if(draftUsed()) openDialog(t('newConfirmTitle'),t('newConfirmText'),{actions:[{label:t('keepDraft'),action:closeDialog},{label:t('discardAndNew'),primary:true,action:begin}]});
  else begin();
}
function showTape(order) {
  if(!order||!currentSlip(order))return;
  const title=words('Check the finished '+garmentLabel(order).toLowerCase(),'तैयार '+titleFor(order)+' जाँचें');
  try {
    const body=checkPanel({order,orders:state.orders,practice:practiceBook,hi:preferences.language==='hi',el:element,current:()=>currentSlip(order)});
    openDialog(title,body,{eyebrow:'NAAP  /  '+order.id+' v'+order.version,actions:[{label:t('close'),action:closeDialog}]});
  } catch {
    openDialog(title,t('staleSlip'),{actions:[{label:t('close'),action:closeDialog}]});
  }
}
function openOrderDialog(id) {
  const order=state.orders.find(o=>o.id===id);
  if(!order) return;
  const body=element('div');
  body.append(element('strong',{class:'phase '+order.status,text:phaseName(order.status)}));
  body.append(element('p',{class:'dialog-subtitle',text:`${order.id} · ${titleFor(order)} · ${t('version')} ${order.version}${order.dueDate?` · ${t('due')} ${dateLabel(order.dueDate,true)}`:''}${practiceBook||order.demo?` · ${t('sample')}`:''}`}));
  const table=element('table',{class:'slip-table'},[
    element('thead',{},[element('tr',{},[element('th',{text:t('measurement')}),element('th',{text:t('inches')})])]),
    element('tbody',{},fieldsFor(order).map(field=>element('tr',{},[element('td',{text:fieldLabel(field)}),element('td',{text:displayNumber(order.measurements[field.key])})])))
  ]);
  body.append(element('p',{class:'slip-convention',text:basisName(order,preferences.language)}));
  const ref=referenceFit(order,state.orders);
  if (ref) {
    const diff=differences(order,ref);
    body.append(element('div',{class:'source-panel'},[
      element('strong',{text:t('source')+' '+ref.orderId+' v'+ref.version}),
      element('span',{text:diff.map(({field,from,to})=>fieldLabel(field)+' '+displayNumber(from)+'″ → '+displayNumber(to)+'″').join(' · ') || t('sameFit')})
    ]));
  }
  if(order.version>1 && order.copiedFrom) body.append(element('p',{text:t('source')+' '+order.copiedFrom.orderId+' v'+order.copiedFrom.version}));
  body.append(table);
  body.append(element('button',{class:'button button-outline',type:'button',text:words('Check garment','पोशाक जाँचें'),onclick:()=>showTape(order)}));
  if(order.notes) body.append(element('p',{class:'slip-note',text:order.notes}));
  body.append(element('h3',{class:'history-heading',text:t('history')}));
  const versions=Array.isArray(order.versions)?[...order.versions].reverse():[];
  versions.forEach((version,index)=>{
    const previous=versions[index+1];
    const changes=previous?fieldsFor(order).filter(f=>previous.measurements?.[f.key]!==version.measurements?.[f.key]).map(f=>`${fieldLabel(f)} ${displayNumber(previous.measurements?.[f.key])} → ${displayNumber(version.measurements?.[f.key])}`).join(' · '):t('created');
    const meta=[basisName(version,preferences.language),version.dueDate && dateLabel(version.dueDate,true),version.notes];
    body.append(element('div',{class:'history-item'},[
      element('div',{class:'history-top'},[element('strong',{text:`${t('version')} ${version.version}${index===0?` · ${t('latest')}`:''}`}),element('span',{text:dateLabel(version.confirmedAt||order.createdAt,true)})]),
      element('p',{class:'history-values',text:fieldsFor(order).map(f=>`${fieldLabel(f)} ${displayNumber(version.measurements?.[f.key])}″`).join(' · ')}),
      element('p',{class:'history-change',text:changes}),
      element('p',{class:'history-context',text:meta.filter(Boolean).join(' · ')})
    ]));
  });
  body.append(element('div',{id:'handoff-status',role:'status'}));
  const actions=[{label:t('print'),action:()=>printSlip(order)},{label:t('copySlip'),action:()=>handoff(order,false)}];
  if(navigator.share) actions.push({label:t('share'),action:()=>handoff(order,true)});
  if(!draftUsed()) actions.push({label:t('repeatFit'),primary:true,action:()=>{closeDialog();openJob(order.id,true);}});
  openDialog(order.customer,body,{eyebrow:`NAAP / ${t('slip').toUpperCase()}`,actions});
}
function printSlip(order) {
  if (!currentSlip(order)) return;
  const target=$('print-slip');
  const rows=fieldsFor(order).map(field=>`<tr><td>${escapeHtml(fieldLabel(field))}</td><td>${escapeHtml(displayNumber(order.measurements[field.key]))}″</td></tr>`).join('');
  target.innerHTML=`<h1>naap.</h1><p class="print-meta">${escapeHtml(t('brandCaption'))} · ${escapeHtml(order.id)} · ${escapeHtml(t('version'))} ${order.version}</p><h2>${escapeHtml(order.customer)}</h2><p>${titleFor(order)}${order.dueDate?` · ${escapeHtml(t('due'))} ${escapeHtml(dateLabel(order.dueDate,true))}`:''}</p>${practiceBook||order.demo?`<p><strong>${escapeHtml(t('practiceNotice'))}</strong></p>`:''}<table><thead><tr><th>${escapeHtml(t('measurement'))}</th><th>${escapeHtml(t('inches'))}</th></tr></thead><tbody>${rows}</tbody></table>${order.notes?`<p>${escapeHtml(order.notes)}</p>`:''}<footer>${escapeHtml(t('previousKept'))}<br>${escapeHtml(dateLabel(order.updatedAt,true))} · ${escapeHtml(t('unitNote'))}</footer>`;
  target.querySelector('h2').after(element('p',{text:basisName(order,preferences.language)}));
  closeDialog();
  window.print();
}
function downloadBackup() {
  try{
    const payload=storageProblem==='corruptWarning'&&savedRaw? savedRaw : JSON.stringify({format:'naap-fitting-book-backup',schemaVersion:1,exportedAt:new Date().toISOString(),state,preferences,practiceBook},null,2);
    const blob=new Blob([payload],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const anchor=element('a',{href:url,download:`naap-fitting-book-${new Date().toISOString().slice(0,10)}.json`});
    document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    showToast(t('backupReady'));
  }catch{showToast(t('backupFail'));}
}
function seedPractice(){
  trial=null;
  orderFilter='all';guide=4;stopVoice();
  state=seedPracticeBook(new Date());
  state.selectedOrderId='N001';
  practiceBook=true;latestSource='fictional-demo';lastChanges={};customFeedback='demoPrompt';
  $('search').value='';
  persist();
}
function loadPractice(){
  if (!persistentStorage || crossTabConflict) { showToast(t(crossTabConflict?'crossTab':'storageWarning'));return; }
  stopVoice();
  location.assign('./?practice=1&lang='+preferences.language);
}
function clearPractice() {
  openDialog(t('clearPracticeTitle'),t('clearPracticeText'),{actions:[
    {label:t('backup'),action:downloadBackup},
    {label:t('cancel'),action:closeDialog},
    {label:t('clearPracticeAction'),primary:true,action:()=>{
      if(practiceRoute) seedPractice();
      else {stopVoice();state=createInitialState();practiceBook=false;lastChanges={};customFeedback='';latestSource='';persist();}
      closeDialog();render();showToast(t(practiceRoute?'practiceToast':'emptyToast'));
    }}
  ]});
}
function openAbout() {
  const body=element('div',{class:'dialog-body'});
  body.append(element('p',{text:t('aboutText')}));
  for(const pair of [['aboutVoice','aboutVoiceText'],['aboutData','aboutDataText'],['aboutScope','aboutScopeText'],['aboutSample','aboutSampleText']]) body.append(element('h3',{text:t(pair[0])}),element('p',{text:t(pair[1])}));
  openDialog(t('aboutTitle'),body,{actions:[{label:t('close'),primary:true,action:closeDialog}]});
}
function changeLanguage(language) {
  preferences.language=language;
  const current=new URL(location.href);
  if(current.searchParams.has('lang')) {
    current.searchParams.set('lang',language);
    history.replaceState(null,'',current);
  }
  preferences.speechLanguage=language==='hi'?'hi-IN':'en-IN';
  stopVoice();
  translateInterface();persist();render();
}

loadBook();
const requestedLanguage = new URLSearchParams(location.search).get('lang');
if (['en','hi'].includes(requestedLanguage)) {
  if (!savedRaw || requestedLanguage!==preferences.language) preferences.speechLanguage=requestedLanguage==='hi'?'hi-IN':'en-IN';
  preferences.language=requestedLanguage;
}
if (practiceRoute && !savedRaw && !storageProblem) seedPractice();
if(!state.draft&&currentOrder())guide=fieldsFor(currentOrder()).indexOf(primaryField(currentOrder()));
makeMeasurementRows();
showView('sheet',false);
translateInterface();
render();
provider.probe();
if(!provider.available && !provider.checking) $('command-details').open=true;

$('lang-en').addEventListener('click',()=>changeLanguage('en'));
$('lang-hi').addEventListener('click',()=>changeLanguage('hi'));
$('compare-next').onchange=()=>{if($('compare-next').checked)$('clip-comparison').hidden=true;renderSpeech();};
$('speech-language').addEventListener('change',event=>{stopVoice();preferences.speechLanguage=event.target.value;persist();renderCoach();renderSpeech();});
$('auto-readback').addEventListener('change',event=>{
  preferences.autoReadback=event.target.checked;persist();
  if(!preferences.autoReadback && speaking){
    speechEpoch++;clearTimeout(speechTimer);speaking=false;if(hasSynthesis)speechSynthesis.cancel();
    if(sessionWanted)restartListening(provider.cloud ? 320 : 700);else{speechStatus='idle';renderSpeech();}
  }
});
$('mic-button').addEventListener('click',()=>{
  if(sessionWanted){
    if(!provider.cloud) stopVoice();
    else if(speaking){
      speechEpoch++;
      clearTimeout(speechTimer);
      speaking=false;
      if(hasSynthesis) speechSynthesis.cancel();
      restartListening(provider.cloud ? 320 : 700);
    } else if(listening && provider.canSend) recognition?.stop();
    return;
  }
  if(pendingFit)stopVoice();
  turns.forget();
  if(!inputName())return;
  $('speech-options').hidden=true; $('voice-settings').setAttribute('aria-expanded','false');
  sessionWanted=true;emptyStarts=0;silenceRestarts=0;voiceErrorKey='';
  if(hasSynthesis){speechEpoch++;speechSynthesis.cancel();speaking=false;clearTimeout(speechTimer);}
  beginListening();
});
$('command-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const field=$('command-input'),raw=field.value;
  if(pendingFit?.book===state&&!sessionWanted)return;
  if(!raw.trim() || field.disabled)return;
  if(inputName()&&await runCommand(raw,'text')&&field.value===raw){
    field.value='';field.rows=2;delete field.dataset.recovery;
  }
});
$('command-input').addEventListener('input',()=>{
  if(pendingFit||sessionWanted||speaking)stopVoice();
  delete $('command-input').dataset.recovery;
});
for (const key of ['customer-input','job-note','due-date']){
  $(key).addEventListener('input',()=>{if(pendingFit)stopVoice();});
}
$('command-input').addEventListener('keydown',event=>{if(event.key==='Enter' && (event.ctrlKey||event.metaKey)){event.preventDefault();$('command-form').requestSubmit();}});
$('customer-form').addEventListener('submit',event=>{
  event.preventDefault();const name=$('customer-input').value.trim();
  if(!name)return;
  if(inputName())$('value-length').focus({preventScroll:true});
});
$('new-fitting-button').addEventListener('click',requestNewFitting);
$('pick-garment').addEventListener('click',openGarments);
$('undo-button').addEventListener('click',()=>runCommand('undo','controls'));
$('review-button').addEventListener('click',()=>runCommand('read back','controls',{speak:true}));
$('confirm-button').addEventListener('click',()=>runCommand('confirm','controls',{speak:!state.pendingConfirmation}));
$('edit-button').addEventListener('click',()=>{const order=currentOrder();if(order)runCommand(`edit order ${order.id}`,'controls');});
$('due-date').addEventListener('change',event=>{if(inputName())fieldCommand(event.target.value?'due '+event.target.value:'due none');});
$('backup-button').addEventListener('click',backupMenu);
$('backup-file').addEventListener('change',event=>previewBackup(event.target.files[0]));
$('search').addEventListener('input',()=>{orderFilter='all';renderOrders();});
$('show-all').onchange=e=>{orderFilter=e.target.value;$('search').value='';renderOrders();};
$('rename').onclick=()=>{
  const d=state.draft;
  if(!d?.customer || d.copiedFrom || d.orderId)return;
  const name=element('input',{value:d.customer,maxlength:60,'aria-label':t('person'),autocomplete:'off'});
  const save=()=>{
    const value=name.value.trim();
    if(!value || !/^[\p{L}\p{M} .’'\-]+$/u.test(value)){
      name.setCustomValidity(words('Enter a name.','नाम लिखें।'));name.reportValidity();return;
    }
    closeDialog();
    if(value!==d.customer)runCommand('customer '+value,'controls');
  };
  name.oninput=()=>name.setCustomValidity('');
  name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save();}};
  openDialog($('rename').textContent,name,{actions:[{label:t('cancel'),action:closeDialog},{label:words('Apply','दर्ज करें'),primary:true,action:save}]});
  name.select();
};
$('customer-input').oninput=suggestFits;
$('customer-input').onfocus=suggestFits;
$('customer-input').onkeydown=e=>{if(e.key==='Escape')$('prior-fits').hidden=true;};
document.addEventListener('click',event=>{if(!$('customer-form').contains(event.target))$('prior-fits').hidden=true;});
$('orders-tab').onclick=()=>{stopVoice();renderOrders();showView('orders');};
$('sheet-tab').onclick=()=>showView('sheet');
$('tomorrow').onclick=()=>{if(inputName())fieldCommand('due '+dayOffset(dateToday(),1));};
$('in-week').onclick=()=>{if(inputName())fieldCommand('due '+dayOffset(dateToday(),7));};
$('discard-button').onclick=discard;
$('voice-settings').onclick=()=>{
  const options=$('speech-options');options.hidden=!options.hidden;
  $('voice-settings').setAttribute('aria-expanded',String(!options.hidden));
};
$('type-toggle').onclick=()=>{
  const panel=$('command-details');
  panel.open=!panel.open;
  if(panel.open){stopVoice();$('command-input').focus();}
};
$('command-details').ontoggle=()=>$('type-toggle').setAttribute('aria-expanded',String($('command-details').open));
$('pad-close').onclick=()=>$('pad').close();
$('pad-next').onclick=applyPad;
$('pad').addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(/^[0-9.]$/.test(e.key)){e.preventDefault();digit(e.key);}
  else if(e.key==='Backspace'){e.preventDefault();digit('erase');}
  else if(e.key==='Enter' && buffer){e.preventDefault();applyPad();}
});
$('pad').addEventListener('click',e=>{
  if(e.target!==$('pad'))return;
  const b=$('pad').getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('pad').close();
});
let lastDay=dateToday();
function refreshDay(){
  const day=dateToday();
  if(day!==lastDay){lastDay=day;renderOrders();}
}
document.addEventListener('visibilitychange',refreshDay);
setInterval(refreshDay,60000);

$('start-sample').addEventListener('click',loadPractice);
$('trial-button').addEventListener('click',setupTrial);
$('tape-check').addEventListener('click',()=>showTape(currentOrder()));
$('reset-practice').addEventListener('click',clearPractice);
$('help-commands').addEventListener('click',showGuide);
$('basis').addEventListener('change',event=>{const val=event.target.value;if(inputName())fieldCommand('basis '+val);});
$('job-note').addEventListener('change',event=>{
  const note=event.target.value.trim();
  if(inputName())fieldCommand(note?'note '+note:'clear note');
  event.target.value=currentItem()?.notes||'';
});
$('job-note').addEventListener('keydown',event=>{if(event.key==='Enter')event.target.blur();});
$('repeat-button').addEventListener('click',()=>{const o=currentOrder();if(o){runCommand('repeat order '+o.id,'controls');goToSheet();}});
$('slip-button').addEventListener('click',()=>{const o=currentOrder();if(o)openOrderDialog(o.id);});
$('practice-button').addEventListener('click',loadPractice);
$('clear-practice').addEventListener('click',()=>{if(practiceRoute)location.assign('./?book=1&lang='+preferences.language);else clearPractice();});
$('about-button').addEventListener('click',openAbout);
$('dialog-close').addEventListener('click',closeDialog);
$('details-dialog').addEventListener('click',event=>{if(event.target===$('details-dialog')){const rect=event.target.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(sessionWanted||pendingFit)){stopVoice();showToast(t('sessionPaused'));}});
window.addEventListener('pagehide',()=>stopVoice());
window.addEventListener('storage',event=>{
  if((event.key===null || event.key===STORAGE_KEY) && localStorage.getItem(STORAGE_KEY)!==savedRaw){crossTabConflict=true;stopVoice();if($('details-dialog').open)closeDialog();if($('pad').open)$('pad').close();renderStorage();render();}
});
window.addEventListener('offline',()=>showToast(t('offline')));
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1')) {
  const register=()=>navigator.serviceWorker.register('./sw.js').catch(()=>{});
  if(document.readyState==='complete') register(); else window.addEventListener('load',register);
}

function words(en,hi) { return preferences.language==='hi' ? hi : en; }
function goToSheet() {
  showView('sheet');
  window.scrollTo({top:0,behavior:reduceMotion()?'instant':'smooth'});
}

function renderFitting(item, draft, order) {
  const ref=referenceFit(item,state.orders);
  const diff=differences(item,ref);
  const saved=!!item && !draft;
  $('saved-actions').hidden=!saved;
  $('undo-button').hidden=saved && !state.undoStack?.length;
  $('basis').value=item?.basis || 'unspecified';
  if (document.activeElement!==$('job-note')) $('job-note').value=item?.notes || '';
  $('source-panel').hidden=!ref;
  if (ref) {
    const name = draft && !draft.orderId ? t('newOrder') : (item.orderId || item.id);
    const changeList=diff.map(({field,from,to})=>fieldLabel(field)+' '+displayNumber(from)+'″ → '+displayNumber(to)+'″');
    if(ref.basis && ref.basis!==item.basis) changeList.push(basisName(item,preferences.language));
    $('source-panel').replaceChildren(
      element('strong',{text:name+' · '+t('source')+' '+ref.orderId+' v'+ref.version}),
      element('span',{text:changeList.join(' · ') || t('sameFit')})
    );
  }
  const box=$('choice-box');
  box.hidden=!state.pendingChoice;
  box.replaceChildren();
  if (state.pendingChoice) {
    box.append(element('strong',{text:t('askChoice')}));
    for (const id of state.pendingChoice.orderIds) {
      const job=state.orders.find(entry=>entry.id===id);
      if(!job) continue;
      const values=[id,job.customer, dateLabel(job.dueDate), summarySize(job)];
      box.append(element('button',{type:'button',class:'button button-outline',text:values.join(' · '),onclick:()=>runCommand(id,'controls')}));
    }
  }
  $('start-sample').hidden=practiceBook;
  $('start-sample').textContent=t('sampleStart');
  $('tape-check').textContent=words('Check garment','पोशाक जाँचें');
  $('try-check').hidden=practiceBook;
  for (const id of ['try-check','practice-check']) {
    $(id).href='./?check=demo&lang='+preferences.language;
    $(id).textContent=words('Try a sleeve check ↗','आस्तीन जाँचें ↗');
  }

  $('reset-practice').hidden=!practiceRoute;
  $('trial-button').hidden=!practiceRoute || Boolean(trial && !trial.result);
  $('clear-practice').textContent=practiceRoute?t('startEmpty'):words('Clear practice book','अभ्यास बही खाली करें');
  document.body.classList.toggle('working',Boolean(item || practiceBook || state.pendingChoice));
  return ref?Object.fromEntries(diff.map(({field,from,to})=>[field.key,{from,to}])):lastChanges;
}

function renderCoach() {
  const item=currentItem(), d=state.draft;
  const prompt=(example,hint)=>{ $('coach-text').textContent='“'+example+'”'; $('coach-note').textContent=hint; };
  const pick=(en,hi)=>preferences.speechLanguage==='hi-IN'?hi:en;
  if (state.dailyPending || ['remove','approve'].includes(state.memory?.kind))return prompt(pick('Confirm','पक्का'),'');
  if (state.memory?.kind==='choices')return prompt(pick('First one','पहला वाला'),'');
  if (state.memory?.kind==='found')return prompt(pick('Repeat preferred fit','इसी फिट में बनाओ'),'');
  if(state.lastIntent==='askBasis')return prompt(pick('Body or finished garment','शरीर या तैयार कपड़ा'),'');
  if (state.fitHold)return prompt(pick('Say the final number','पूरा नाप फिर बोलें'),'');
  if (state.pendingCheck) return prompt(pick('Keep previous','पहले जैसा रखो'),words('Or say the final measurement in inches.','या पूरा नाप इंच में बोलें।'));
  if (state.pendingChoice) return prompt(pick('First one','पहला वाला'),words('Example only. Check the slip number and choose the correct one.','यह एक उदाहरण है। पर्ची का सही नंबर जाँचकर चुनें।'));
  if (state.pendingAdjustment) return prompt(pick(primaryField(item).label,primaryField(item).hi),words('Name the measurement to adjust.','बदलने वाले नाप का नाम बोलें।'));
  if (state.pendingField) {
    const f=FIELDS.find(field=>field.key===state.pendingField);
    if (f) return prompt(pick(f.label+' 22',f.hi+' 22'),words('Give the final value in inches.','पूरा नाप इंच में बोलें।'));
  }
  if (!item) {
    if(trial && !trial.result) return prompt(pick('Repeat order one','रवि के पिछले नाप से नया कुर्ता'),t('taskOnly'));
    if (practiceBook) return prompt(pick('Repeat order one','रवि के पिछले नाप से नया कुर्ता'),t('demoPrompt'));
    return prompt(pick('New kurta for Meera','मीरा का नया कुर्ता'),words('Start with a name, then speak the measurements.','पहले नाम बोलें, फिर नाप।'));
  }
  if (!d && trial && !trial.result) return prompt(pick('Repeat order one','रवि के पिछले नाप से नया कुर्ता'),t('taskOnly'));
  if (!d && item.basis==='finished'&&!state.approvedFits?.some(f=>sameFit(f,item))) return prompt(pick('Remember this fit','यह फिट याद रखो'),'');
  if (!d) return prompt(pick('Repeat this order', 'इसी नाप से नया ऑर्डर'),
    words('Keep this slip and reuse its measurements.','यह पर्ची रखकर नाप फिर इस्तेमाल करें।'));
  if (state.pendingConfirmation) return prompt(pick('Confirm','पक्का'),t('reviewHint'));
  if (trial && !trial.result) {
    const f=KURTA_FIELDS.find(field=>field.key===trial.field);
    const target=trial.original.measurements[f.key]+trial.delta;
    if (d.orderId || d.copiedFrom?.orderId!=='N001') return prompt(pick('Discard draft','ड्राफ्ट हटाओ'),
      words('The task needs a separate kurta from N001. Check this draft before discarding it.','अभ्यास के लिए N001 से नया कुर्ता चाहिए। हटाने से पहले ड्राफ्ट जाँचें।'));
    if (d.measurements[f.key]!==target) {
      const amount=Math.abs(trial.delta)===.25?pick('a quarter','एक चौथाई'):pick('half','आधा');
      const direction=trial.delta<0?pick('less','कम'):pick('more','ज़्यादा');
      const initial=trial.original.measurements[f.key]===d.measurements[f.key];
      return prompt(pick(f.label,f.hi)+' '+(initial?amount+pick(' inch ',' इंच ')+direction:target),t('taskOnly'));
    }
    const other=KURTA_FIELDS.find(field=>field.key!==trial.field && d.measurements[field.key]!==trial.original.measurements[field.key]);
    if (other) return prompt(pick(other.label,other.hi)+' '+trial.original.measurements[other.key],t('taskOnly'));
    return prompt(pick('Read back','नाप सुनाओ'),t('taskOnly'));
  }
  if (!item.customer) return prompt(pick('Customer Meera','ग्राहक मीरा'),t('startWithName'));
  if (missingFields().length) {
    const values=exampleSizes(item);
    const example=missingFields().map(f=>pick(f.label,f.hi)+' '+values[f.key]).join(', ');
    return prompt(example,words('Example numbers only. Say your own measurements.','ये उदाहरण हैं। अपने नाप बोलें।'));
  }
  if ((d.orderId || d.copiedFrom) && !differences(d,referenceFit(d,state.orders)).length)
    return prompt(pick(primaryField(item).label+' half an inch shorter',primaryField(item).hi+' आधा इंच कम'),
      words('Or say “read back” to check the current fit.','या “नाप सुनाओ” बोलकर जाँचें।'));
  return prompt(pick('Read back','नाप सुनाओ'),words('Check the values and confirm in a separate turn.','नाप जाँचें और फिर अलग से पुष्टि करें।'));
}

function showGuide() {
  const hi=preferences.speechLanguage==='hi-IN';
  const rows=[
    ['New sari for Ravi','रवि के लिए नई साड़ी'],
    ['New pants for Asha, waist 32, hip 38','आशा के लिए पैंट, कमर 32, हिप 38'],
    ['New kurta for Meera','मीरा का नया कुर्ता'],
    ['Length 40, chest 38, waist 36','लंबाई 40, सीना 38, कमर 36'],
    ['Shoulder 17, sleeve 22.5','कंधा 17, आस्तीन साढ़े बाईस'],
    ['Sleeve half an inch shorter','आस्तीन आधा इंच कम'],
    ['Note side pockets','नोट दोनों तरफ जेब'],
    ['Undo','वापस'],
    ['Read back','नाप सुनाओ'],
    ['Confirm','पक्का'],
    ['Show Ravi','रवि दिखाओ'],
    ['Remember this fit as blue Diwali','यह फिट याद रखो'],
    ['Repeat Ravi’s preferred kurta','रवि का एक और कुर्ता, पिछली पसंद वाली फिटिंग'],
    ['Keep previous','पहले जैसा रखो'],
    ['What’s due today?','आज क्या काम है?'],
    ['What should I do first?','सबसे पहले क्या करना चाहिए?'],
    ['Mark N001 ready','N001 तैयार करो'],
    ['Repeat order one','रवि के पिछले नाप से नया कुर्ता'],
    ['Edit order one','नाप बदलो'],
    ['Stop listening','माइक बंद']
  ];
  const body=element('div',{class:'dialog-body'},[element('p',{text:t('helpIntro')})]);
  const list=element('ol',{class:'examples'});
  rows.forEach(line=>list.append(element('li',{text:line[hi?1:0]})));
  body.append(list);
  openDialog(t('allPhrases'),body,{actions:[{label:t('close'),action:closeDialog,primary:true}]});
}

function backupMenu() {
  const canRestore= !state.orders.length && !state.draft && persistentStorage && !crossTabConflict;
  const body=element('div',{class:'dialog-body'},[element('p',{text:t('backupExplanation')})]);
  const actions=[{label:t('download'),action:downloadBackup,primary:true}];
  if(canRestore) actions.push({label:t('restore'),action:()=>{ $('backup-file').value=''; $('backup-file').click(); }});
  else body.append(element('p',{text:t('restoreNeedsEmpty')}));
  openDialog(t('backupTitle'),body,{actions});
}

async function previewBackup(file) {
  if(!file) return;
  try {
    if(file.size>MAX_BACKUP_BYTES) throw Error('size');
    const incoming=parseBackup(await file.text());
    const sample=incoming.practiceBook;
    assertCanRestore(state,incoming,sample);
    if(practiceRoute || !persistentStorage || crossTabConflict) throw Error('book');
    const body=element('div',{class:'dialog-body'},[
      element('p',{text:dateLabel(incoming.exportedAt,true)+' · '+incoming.state.orders.length+' '+t('slips')}),
      element('p',{text:incoming.state.orders.slice(0,5).map(o=>o.id+' · '+o.customer+' v'+o.version).join(' / ')}),
      element('p',{text:incoming.state.draft?t('draft')+' · '+incoming.state.draft.customer:''}),
      element('strong',{text:sample?t('practiceNotice'):words('Check the date and names before restoring.','बही खोलने से पहले तारीख और नाम जाँचें।')})
    ]);
    openDialog(t('reviewRestore'),body,{actions:[
      {label:t('cancel'),action:closeDialog},
      {label:t(sample?'practiceRestore':'realRestore'),primary:true,action:()=>{
        try {
          assertCanRestore(state,incoming,sample);
          if(crossTabConflict || !persistentStorage || localStorage.getItem(STORAGE_KEY)!==savedRaw) throw Error('stale');
          const data=JSON.stringify({...incoming,updatedAt:new Date().toISOString()});
          localStorage.setItem(STORAGE_KEY,data);
          savedRaw=data;
          state=checkAgainstHistory(incoming.state,incoming.preferences.language==='hi');
          preferences=incoming.preferences;
          practiceBook=sample;lastChanges={};latestSource='';customFeedback='restored';
          $('search').value='';closeDialog();translateInterface();render();showToast(t('restored'));
        } catch { closeDialog();showToast(t('restoreFail')); }
      }}
    ]});
  } catch {
    openDialog(t('backupTitle'),t('restoreError'),{actions:[{label:t('close'),action:closeDialog}]});
  }
}

function currentSlip(order) {
  if (!crossTabConflict && state.orders.find(o=>o.id===order.id)?.version===order.version) return true;
  closeDialog();showToast(t('staleSlip'));return false;
}

async function handoff(order,share) {
  if (!currentSlip(order)) return;
  const text=shareText(order,preferences.language,practiceBook);
  if (share && navigator.share) {
    try {await navigator.share({title:'Naap · '+order.id+' v'+order.version,text});return;}
    catch(error) { if (error.name==='AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    $('handoff-status').textContent=t('copied');
  } catch {
    const area=element('textarea',{class:'manual-copy',readonly:true,rows:9,'aria-label':t('copySlip')});
    area.value=text;
    $('handoff-status').replaceChildren(t('manualCopy'),area);
    area.focus();area.select();
  }
}

function setupTrial(){
  if (!practiceRoute || !practiceBook || crossTabConflict) return;
  if (state.draft) {showToast(t('needsDraftEnd'));return;}
  const original=state.orders.find(o=>o.id==='N001');
  if(!original) {showToast(t('resetPractice'));return;}
  const field=element('select',{id:'task-field'},KURTA_FIELDS.map(f=>element('option',{value:f.key,text:fieldLabel(f)})));
  field.value='sleeve';
  const delta=element('select',{id:'task-delta'},[-.25,-.5,.25,.5].map(d=>element('option',{
    value:d,text:(d<0?'−':'+')+displayNumber(Math.abs(d))+'″'
  })));
  const target=element('p',{class:'source-panel'});
  function updateTarget(){
    const start=original.measurements[field.value];
    target.textContent=original.customer+' · '+original.id+' v'+original.version+' · '+
      displayNumber(start)+'″ → '+displayNumber(start+Number(delta.value))+'″';
  }
  updateTarget();field.onchange=delta.onchange=updateTarget;
  const body=element('div',{class:'dialog-body'},[
    element('p',{text:t('taskExplain')}),element('div',{class:'task-options'},[
      element('label',{for:'task-field',text:t('measurement')},[field]),
      element('label',{for:'task-delta',text:t('change')},[delta])
    ]),target,element('p',{text:t('trialHelp')})
  ]);
  openDialog(t('tryTask'),body,{actions:[{label:t('cancel'),action:closeDialog},
    {label:t('startTask'),primary:true,action:()=>{
      closeDialog();
      if(!runCommand('show order N001','controls')) return;
      trial=beginTrial(state,field.value,Number(delta.value),performance.now());
      if(!trial) {showToast(t('resetPractice'));return;}
      render();
      $('fitting-workspace').scrollIntoView({block:'start',behavior:'instant'});
    }}
  ]});
}
function renderTrial(){
  const panel=$('trial-panel');
  panel.hidden=!trial;
  if(!trial) return;
  const field=KURTA_FIELDS.find(f=>f.key===trial.field);
  const base=trial.original.measurements[trial.field],result=trial.result;
  const goal=t('newOrder')+' · N001 v'+trial.original.version+' · '+fieldLabel(field)+' '+displayNumber(base)+'″ → '+displayNumber(base+trial.delta)+'″';
  const label=result?t(result.matched?'resultDone':'resultMiss')+' · '+result.order+' · '+result.seconds+' s':t('tryTask');
  panel.replaceChildren(element('strong',{text:label}),element('p',{text:goal}));
  if(result) {
    const checks={source:words('Original unchanged','पुरानी पर्ची सुरक्षित'),separate:words('Separate slip from N001','N001 से अलग पर्ची'),value:words('Target value','सही नाप'),rest:words('Other four unchanged','बाकी चार नाप वही')};
    panel.append(element('p',{text:Object.entries(result.checks).map(([key,ok])=>(ok?'✓ ':'✕ ')+checks[key]).join(' · ')}));
  } else panel.append(element('p',{text:t('taskOnly')}));
  const counts=Object.entries(trial.inputs).map(([key,n])=>t(key)+' '+n).join(' · ');
  panel.append(element('p',{text:t('attempts')+' · '+counts}),
    element('p',{text:words('Clarifications ','सवाल ')+trial.clarifications+' · '+words('Speech issues ','आवाज़ की दिक्कतें ')+trial.errors}),
    element('button',{type:'button',text:t(result?'close':'stopTask'),onclick:()=>{trial=null;render();}}));
}

$('customer-mobile').addEventListener('input',editMobile);
$('customer-mobile').addEventListener('blur',renderWhatsApp);
$('wa-connect').addEventListener('click',setupWhatsApp);
$('wa-share').addEventListener('click',openWhatsApp);
$('atelier').hidden=false;
$('opening').remove();

// A fresh start never silently replaces an existing draft. Consume the
// one-time link so a reload returns to the active slip.
const startup = new URL(location.href);
if (startup.searchParams.get('book')==='1' && startup.searchParams.get('new')==='1') {
  startup.searchParams.delete('new');
  history.replaceState(null,'',startup);
  if (!practiceRoute && !storageProblem && !startup.searchParams.has('whatsapp')) requestNewFitting();
}
if (waToken) void checkWhatsApp();
if (new URLSearchParams(location.search).get('whatsapp') === 'setup') setupWhatsApp();
