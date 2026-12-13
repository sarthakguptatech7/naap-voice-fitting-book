import { FIELDS } from './core.mjs';
import { exampleCheck,readCheck,startCheck,checkTurn,summary,latest,inches,observationText,codeFor } from './check.mjs';
import { qrTile } from './pass.mjs';
import { readerVoice } from './reader-voice.mjs';
import { speechProvider } from './provider.mjs';

const params=new URLSearchParams(location.search),demo=params.get('check')==='demo';
const $=id=>document.getElementById(id);
let hi=params.get('lang')==='hi';
const w=(en,h)=>hi?h:en;
const label=k=>FIELDS.find(f=>f.key===k)[hi?'hi':'label'];
const idText=o=>o.id+' · v'+o.version;
const log=(tag,text,cls='')=>{const item=document.createElement(tag);item.className=cls;item.textContent=text;return item;};
function button(text,fn,cls=''){
  const b=log('button',text,cls);b.type='button';b.onclick=fn;return b;
}
document.querySelector('link[rel="stylesheet"]').href='./reader.css';
document.title='Naap · Tape check';
let check;
try{
  if(demo && !location.hash)check=exampleCheck();
  else if(params.get('check')==='1')check=readCheck(location.hash.slice(1));
  else throw Error('invalid');
}catch{
  const back=log('a',w('Open Naap','नाप खोलें'));back.href='./';
  document.body.append(log('main',w('This check link is incomplete or damaged. Ask for the latest link from the work slip.','जाँच लिंक अधूरा या खराब है। नई पर्ची का लिंक माँगें।')),back);
}
if(check) openReader();
function openReader(){
  let s=startCheck(check),failure='',status='idle';
  // The receiver never reads from or writes to the fitting book.
  document.body.innerHTML='<div class="tape"></div><header><a class="logo" href="./">Naap</a><span id="tag"></span><button id="lang"></button><a id="book"></a></header>'+
  '<main><div class="head"><div><p class="eyebrow" id="slip"></p><h1 id="title"></h1><p id="subtitle"></p></div><button id="showqr"></button></div>'+
  '<div class="work"><section class="desk"><div class="lead"><div><p class="eyebrow" id="action"></p><h2 id="field"></h2><p id="method"></p></div><div id="drawing" aria-hidden="true"></div></div>'+
  '<div id="verdict" aria-live="polite" role="status"></div><div id="choices"></div>'+
  '<div id="provider-controls" hidden></div>'+
  '<div class="voice"><button id="mic" class="primary"></button><button id="speak"></button><span id="status" role="status"></span></div>'+
  '<p id="warning" role="alert"></p><button type="button" id="speech-fallback" hidden></button><p id="partial"></p>'+
  '<form id="entry"><label id="label" for="answer"></label><div><input id="answer" maxlength="700" autocomplete="off" enterkeyhint="send"><button class="primary" id="send" type="submit"></button></div></form>'+
  '<p id="heard"></p></section>'+
  '<aside><p class="eyebrow" id="ledger"></p><h2 id="score"></h2><div id="rows"></div><div id="counts"></div><div id="returns"></div><div id="trail"></div></aside></div>'+
  '<footer><p id="limits"></p><p id="privacy"></p></footer></main>'+
  '<dialog id="pop"><button id="close"></button><div id="popup"></div></dialog>';
  const content={
    length:['Use the agreed shoulder point and hem.','तय कंधे से नीचे के किनारे तक।'],
    chest:['Use the same chest level and width convention as the tailor.','छाती उसी जगह नापें। चौड़ाई पूरी या आधी, दर्ज़ी से मिलाएँ।'],
    waist:['Use the agreed waistline. Check whether the tailor uses flat width or full girth.','तय कमर पर नापें। दर्ज़ी से पूछें कि आधी चौड़ाई चाहिए या पूरी।'],
    shoulder:['Use the agreed endpoints across the shoulders.','कंधे के तय दोनों बिंदुओं के बीच नापें।'],
    sleeve:demo?['Measure shoulder seam to cuff. For a practice reading, try 22½ inches.','कंधे की सिलाई से कफ़ तक। अभ्यास में साढ़े बाईस इंच बोलें।']:
      ['Use the same start and end points as the tailor.','दर्ज़ी के बताए शुरू और अंत के बिंदुओं से नापें।']
  };
  let transcriptProvider='';
  const provider=speechProvider({
    words:w,
    onEnd:()=>voice.stop(),
    onChange(){voice.stop();failure='';render();},
    onReady(){if(status==='unsupported')status='idle';render();}
  });
  const voice=readerVoice({
    provider,
    lang:()=>hi?'hi-IN':'en-IN',
    onTurn:text=>accept(text,'voice'),
    onPartial:text=>{$('partial').textContent=text;},
    onFailure:(reason, transcript)=>{
      if(reason==='too-long' && transcript){
        if(!$('answer').value.trim())$('answer').value=transcript;
        else { s={...s,last:transcript,mode:'voice'};transcriptProvider=provider.id; }
      }
      failure=reason;
      if(reason!=='tts'){s={...s,pending:null,event:'retry'};}
      render();
    },
    onStatus:key=>{status=key;paintStatus();}
  });
  function paintStatus(){
    const map={
      idle:['Mic off','माइक बंद'],listening:['Listening…','सुन रहे हैं…'],starting:['Starting…','शुरू हो रहा है…'],
      transcribing:['Sarvam is transcribing… Mic paused','Sarvam आवाज़ लिख रहा है… माइक रुका है'],
      checking:['Checking your words… Mic paused','निर्देश जाँच रहे हैं… माइक रुका है'],
      speaking:['Reading back… Mic paused','सुना रहे हैं… माइक रुका है'],unsupported:['Use the text field below','नीचे लिखकर जाँचें']
    };
    $('status').textContent=w(...(map[status]||map.idle));
    $('mic').textContent=voice.active()||status==='speaking'?w('Stop','रोकें'):w('Start mic','माइक शुरू करें');
    $('mic').classList.toggle('hot',status==='listening');
    $('mic').disabled=!voice.available || provider.checking;
    $('mic').hidden=!voice.available;
    $('speak').disabled=voice.active();
    if(provider.checking) $('status').textContent=w('Checking voice input…','आवाज़ की सुविधा जाँच रहे हैं…');
    else if(!voice.available) $('status').textContent=w('Mic unsupported here. Open in Chrome or Safari, or use text.','Chrome या Safari में खोलें या नीचे लिखें।');
    provider.paint({active:voice.active(),status,button:$('mic'),message:$('status')});
  }
  const voiceMsg=q=>String(q/4);
  function talk(){
    const f=label(s.key),r=latest(s,s.key);
    if(s.pending)return w(f+' '+voiceMsg(s.pending.q)+' inches. Say confirm, or give a new reading.', f+' '+voiceMsg(s.pending.q)+' इंच। पक्का बोलें या सही नाप बताएं।');
    if(s.event==='compared'&&r){
      if(r.match)return summary(s).all?w('All five numbers match this slip.','इस पर्ची के पाँचों नाप मिले।'):w(f+' matches. Say next to check another measurement.',f+' मिला। दूसरे नाप के लिए अगला बोलें।');
      const source=r.echo?w(' This matches the earlier slip.',' यह पुरानी पर्ची से मिलता है।'):'';
      return w(f+' differs by '+voiceMsg(Math.abs(r.difference))+' inches.'+source+' Check the slip and measure again.',f+' में '+voiceMsg(Math.abs(r.difference))+' इंच का अंतर है।'+source+' पर्ची देखें और फिर नापें।');
    }
    if(s.event==='end')return w('All five checked. '+summary(s).differences+' differ.','पाँचों जाँचे। '+summary(s).differences+' अलग हैं।');
    return w('Say one '+f.toLowerCase()+' reading in inches.',f+' का एक नाप इंच में बोलें।');
  }
  function accept(text,mode='button'){
    if(!text.trim())return talk();
    if(mode!=='voice')voice.stop();
    if(/^(stop|stop listening|माइक बंद|रुको)[.।!]*$/iu.test(text.trim())){voice.stop();return '';}
    failure='';
    s=checkTurn(s,text,mode);
    if(mode==='voice')transcriptProvider=provider.id;
    $('answer').value='';
    render();
    return talk();
  }
  function draw(){
    const d={sleeve:'M144 29L190 104',length:'M65 32V171',shoulder:'M54 30H145',chest:'M55 69H145',waist:'M55 112H145'};
    const ticks={sleeve:'M138 33l12 -8M184 108l12 -8',length:'M58 32h14M58 171h14',shoulder:'M54 22v16M145 22v16',chest:'M55 61v16M145 61v16',waist:'M55 104v16M145 104v16'};
    $('drawing').innerHTML='<svg viewBox="0 0 200 190" fill="none" stroke="#426e60" stroke-width="2.5" stroke-linejoin="round"><path fill="#f0efdf" d="M83 14Q100 30 117 14L146 28L193 105L170 118L145 76L148 174H52L55 76L30 118L7 105L54 28Z"/><path d="M83 14Q100 51 117 14M96 33v32h8V33M54 28L55 76M146 28L145 76M53 162H147M13 96L36 109M187 96L164 109" stroke-width="1.75"/><path d="'+d[s.key]+' '+ticks[s.key]+'" stroke="#a44219" stroke-linecap="round" stroke-width="5.5"/></svg>';
  }
  function paintResult(){
    const v=$('verdict'),actions=$('choices'),r=latest(s,s.key);
    v.replaceChildren();actions.replaceChildren();v.className='';
    const add=(str,cmd,css='')=>actions.append(button(str,()=>accept(cmd),css));
    if(s.pending){
      v.className='review';
      v.append(log('strong',label(s.key)+'   '+inches(s.pending.q)),log('p',w('Check your reading. Say “confirm” or give another number.','अपना नाप जाँचें। “पक्का” बोलें या दूसरा नाप दें।')));
      add(w('Confirm reading','नाप पक्का करें'),'confirm','primary');
      add(w('Measure again','दोबारा नापें'),'measure again');
    } else if(s.event==='compared'&&r){
      v.className=r.match?'matched':'differs';
      const delta=(r.difference>0?'+':'−')+inches(Math.abs(r.difference));
      v.append(log('strong',r.match?w('Exact match for this field','यह नाप बराबर है'):delta+w(' from this slip',' का अंतर')));
      const nums=log('div','','nums');
      for(const [name,value] of [[w('Tape','फीता'),r.q],[check.target.id+' v'+check.target.version,r.goal],...(r.old?[[check.source.id+' v'+check.source.version,r.old]]:[])]){
        const x=log('div','');x.append(log('small',name),log('b',inches(value)));nums.append(x);
      }
      v.append(nums);
      if(r.echo)v.append(log('b',w('This reading matches the earlier slip. Check the tag and measure again.','यह नाप पुरानी पर्ची से मिलता है। टैग देखें और दोबारा नापें।')));
      else if(!r.match)v.append(log('p',w('Check the endpoints and agreed tolerance with the tailor.','दर्ज़ी से नाप के बिंदु और स्वीकार्य अंतर पूछें।')));
      else v.append(log('p',summary(s).all?w('All five readings match. The tailor decides fit.','पाँचों नाप मिले। फिट का फैसला दर्ज़ी करेंगे।'):w('Only this field was checked in this step. Say “next” or name a field.','अभी सिर्फ यह नाप जाँचा। “अगला” या नाप का नाम बोलें।')));
      add(w('Measure again','दोबारा नापें'),'measure again',r.match?'':'primary');
      if(summary(s).missing)add(w('Next measurement','अगला नाप'),'next',r.match?'primary':'');
    } else {
      const blocked=['invalid','need','retry'].includes(s.event);
      v.className=blocked?'differs':'neutral';
      v.append(log('b',blocked?w('No reading recorded.','नाप दर्ज नहीं हुआ।'):s.event==='end'?w('All fields checked. Review the differences.','सभी नाप जाँचे। अंतर देखें।'):w('Read the tape first.','पहले फीता पढ़ें।')));
      v.append(log('p',blocked?w('Give one absolute measurement in inches, in quarter-inch steps. Then confirm separately.','चौथाई इंच के हिसाब से एक पूरा नाप बोलें। फिर अलग से पक्का करें।'):w('Say the number in inches, then confirm it. The target stays hidden until you confirm.','इंच में नाप बोलें। “पक्का” बोलने के बाद ही पर्ची का नाप दिखेगा।')));
    }
  }
  function render(){
    document.documentElement.lang=hi?'hi':'en';
    $('lang').textContent=hi?'English':'हिन्दी';
    $('book').textContent=w('Fitting book','नाप बही');
    $('book').href=check.practice?'./?practice=1&lang='+(hi?'hi':'en'):'./';
    $('tag').textContent=w('Tape check','नाप जाँच');
    $('slip').textContent=(check.practice?w('Practice  /  ','अभ्यास  /  '):'')+idText(check.target)+w('   /   Finished kurta','   /   तैयार कुर्ता');
    $('title').textContent=w('Check the finished kurta.','तैयार कुर्ता जाँचें।');
    $('subtitle').textContent=w('Confirm the slip number and version on the garment tag. This check leaves the order unchanged.','टैग पर पर्ची का नंबर और संस्करण मिलाएँ। जाँच से ऑर्डर नहीं बदलेगा।');
    $('showqr').textContent=w('Check on another phone','दूसरे फ़ोन पर जाँचें');
    $('action').textContent=w('Measure  /  inches','नापें  /  इंच');
    $('field').textContent=label(s.key);
    $('method').textContent=w(...content[s.key]);
    draw();paintResult();paintStatus();
    provider.render(['sarvam-failed','limit','network','silent','capture','other'].includes(failure));
    $('speak').textContent=w('Read aloud','सुनें');
    $('speak').hidden=!window.speechSynthesis;
    const issues={
      'too-long':['Recording reached 28 seconds. Check the text and enter one complete reading.','28 सेकंड पूरे हुए। लिखे शब्द जाँचें और एक पूरा नाप डालें।'],
      limit:['Sarvam’s speech limit was reached. Switch to Browser if available, or type below.','Sarvam की सीमा पूरी हुई। ब्राउज़र चुनें या नीचे लिखें।'],
      'sarvam-failed':['Sarvam couldn’t transcribe that clip. Start the mic to say it again, or type below.','Sarvam आवाज़ नहीं लिख सका। माइक शुरू करके फिर बोलें या नीचे लिखें।'],
      capture:['No microphone audio. Check the selected mic, close apps using it, and try again in Safari or Chrome.','माइक से आवाज़ नहीं मिली। सही माइक चुनें, दूसरे ऐप बंद करें और Safari या Chrome में फिर कोशिश करें।'],
      denied:['Microphone blocked. Allow it in site settings or use the text field.','माइक की अनुमति दें या नीचे लिखें।'],
      silent:['No clear speech came through. Move closer and try “Tap to send” if available.','आवाज़ साफ़ नहीं मिली। माइक के पास बोलें और हो सके तो “बटन दबाकर” चुनें।'],
      incomplete:['Incomplete audio. Repeat the full reading.','आवाज़ अधूरी रही। पूरा नाप फिर बोलें।'],
      repeated:['Possible audio replay. Repeat with “again” first.','आवाज़ फिर से आई। “दोबारा” लगाकर नाप बोलें।'],
      network:['Speech connection failed. You can continue by text.','आवाज़ का कनेक्शन टूटा। नीचे लिखकर जारी रखें।'],
      tts:['Audio playback unavailable. Check the displayed reading.','आवाज़ उपलब्ध नहीं। स्क्रीन पर नाप देखें।'],
      other:['Speech unavailable. Restart or use the command field.','माइक फिर शुरू करें या नीचे लिखें।']
    };
    $('warning').textContent=failure?w(...(issues[failure]||issues.other)):'';
    $('label').textContent=w('Or type a reading or command','या नाप अथवा निर्देश लिखें');
    $('answer').placeholder=w('Tape reading in inches','फीते का नाप इंच में');
    $('send').textContent=w('Enter','भेजें');
    const source=k=>({voice:w('Mic','माइक'),text:w('Text','लिखा'),button:w('Button','बटन')})[k];
    const origin=s.mode==='voice'?source(s.mode)+' · '+provider.name(transcriptProvider):source(s.mode);
    $('heard').textContent=s.last?origin+' · '+s.last:'';
    const report=summary(s);
    $('ledger').textContent=w('Latest confirmed readings','पक्के किए हुए नाप');
    $('score').textContent=(5-report.missing)+w(' of 5 checked',' / 5 जाँचे')+(report.differences?' · '+report.differences+w(' different',' अलग'):'');
    const rows=$('rows');rows.replaceChildren();
    for(const k of check.fields){
      const r=latest(s,k);
      const row=button('',()=>accept(k),'row'+(k===s.key?' selected':''));
      row.setAttribute('aria-pressed',String(k===s.key));
      row.append(log('span',label(k)),log('b',r?inches(r.q):'—'),log('span',r?(r.match?w('Exact','बराबर'):w('Differs','अलग')):w('Unchecked','बाकी'),r?(r.match?'ok':'flag'):''));
      row.disabled=Boolean(s.pending);
      rows.append(row);
    }
    $('counts').textContent=w('Commands   ','निर्देश   ')+Object.entries(s.counts).map(([k,n])=>source(k)+' '+n).join('  ·  ');
    $('trail').replaceChildren();
    $('returns').replaceChildren();
    if(s.seen.length){
      if(!s.pending)$('returns').append(button(w('Return readings to tailor','दर्ज़ी को नाप लौटाएँ'),showReturn,'primary'));
      $('trail').append(log('p',w('Reading history','जाँच का इतिहास'),'eyebrow'),log('small',w('Tape / slip · difference','फीता / पर्ची · अंतर')));
      for(const row of s.seen.slice(-15).reverse())$('trail').append(log('p',observationText(row,hi)+(row.echo?' · '+w('matches ','मिला ')+idText(check.source):''),'record'));
    }
    $('limits').textContent=w('Check the same landmarks and width convention as the tailor. An exact number alone cannot establish fit.','दर्ज़ी के बताए बिंदुओं और चौड़ाई के हिसाब से नापें। सिर्फ अंक मिलना अच्छी फिट की गारंटी नहीं है।');
    $('privacy').textContent=w('Session only. Copy a return code before leaving. Naap saves no audio. Browser speech may use an online service. Share links only with the worker.','पेज छोड़ने से पहले कोड कॉपी करें। Naap ऑडियो सेव नहीं करता। ब्राउज़र आवाज़ पहचानने के लिए ऑनलाइन सेवा ले सकता है। लिंक केवल कारीगर को दें।');
  }
  function popup(title,body){
    voice.stop();
    $('close').textContent=w('Close','बंद करें');
    $('popup').replaceChildren(log('h2',title),...body);
    $('pop').showModal();
  }
  function showReturn(){
    if(!s.seen.length||s.pending)return;
    const code=codeFor(s);
    const out=log('textarea','');
    out.value=code;out.readOnly=true;out.rows=3;out.setAttribute('aria-label',w('Return code','वापसी कोड'));
    const status=log('p','');status.setAttribute('role','status');
    const copy=button(w('Copy return code','कोड कॉपी करें'),async()=>{
      try{await navigator.clipboard.writeText(code);status.textContent=w('Copied.','कॉपी हुआ।');}
      catch{out.focus();out.select();status.textContent=w('Copy the selected text.','चुना हुआ कोड कॉपी करें।');}
    },'primary');
    popup(w('Return readings','नाप लौटाएँ'),[
      log('b',idText(check.target)),log('p',w('Send this code back privately. On the saved slip, open Check garment and paste it to compare against the current version.','कोड दर्ज़ी को निजी तौर पर भेजें। पर्ची में “कुर्ता जाँचें” खोलकर कोड डालें।')),
      out,copy,status,log('small',w('Includes first and latest confirmed numbers and the slip reference. Anyone with the code can read them. It does not verify who took the measurements.','इसमें पहले और आखिरी पक्के नाप और पर्ची की पहचान है। यह नाप लेने वाले की पुष्टि नहीं करता।'))]);
  }
  $('showqr').hidden=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  $('showqr').onclick=()=>{
    const url=new URL(location.href);
    if(hi)url.searchParams.set('lang','hi');else url.searchParams.delete('lang');
    const safe=new URL('./',url.origin);
    safe.search='?check='+(demo?'demo':'1')+(hi?'&lang=hi':'');safe.hash=demo?'':check.token;
    const tip=log('p',w('Share only with the worker. This snapshot contains slip numbers, versions and measurements. A changed order needs a fresh link.','लिंक सिर्फ कारीगर को दें। इसमें पर्ची का नंबर, संस्करण और नाप हैं। बदलाव के बाद नया लिंक दें।'));
    popup(w('Scan to start a fresh check','नई जाँच के लिए स्कैन करें'),[qrTile(safe.href,w('Check link','जाँच लिंक')),tip]);
  };
  $('close').onclick=()=>$('pop').close();
  $('mic').onclick=()=>{
    if(voice.active() && provider.sarvam){
      if(status==='speaking') voice.say('');
      else if(status==='listening' && provider.canSend) voice.send();
    } else if(voice.active() || status==='speaking') voice.stop();
    else { failure=''; $('warning').textContent=''; provider.render(false); voice.start(); }
  };
  $('speak').onclick=()=>voice.say(talk());
  $('lang').onclick=()=>{voice.stop();hi=!hi;render();};
  $('entry').onsubmit=e=>{e.preventDefault();accept($('answer').value,'text');};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)voice.stop();});
  window.addEventListener('pagehide',()=>voice.stop());
  window.addEventListener('hashchange',()=>location.reload());
  render();
  provider.probe();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
