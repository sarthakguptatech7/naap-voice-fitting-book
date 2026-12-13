import { garmentLabel } from './garments.mjs';
import { qrPath } from './qr.mjs';
import { makeCheck, verifyReturn, summary, observationText, inches } from './check.mjs';

export function qrTile(text, label) {
  const {path,size}=qrPath(text);
  const ns='http://www.w3.org/2000/svg';
  const tile=document.createElementNS(ns,'svg');
  tile.setAttribute('role','img');
  tile.setAttribute('aria-label',label);
  tile.setAttribute('viewBox','0 0 '+size+' '+size);
  tile.setAttribute('shape-rendering','crispEdges');
  tile.setAttribute('class','check-qr');
  const ink=document.createElementNS(ns,'path');
  ink.setAttribute('fill','#102e25');
  ink.setAttribute('d',path);
  tile.append(ink);
  return tile;
}

export function checkPanel({order,orders,practice,hi,current,el}) {
  const w=(a,b)=>hi?b:a;
  const view=el('div',{class:'pass-panel'});
  if(order.basis!=='finished'){
    view.append(el('p',{text:w('This slip has no finished-garment target. Body measurements and finished dimensions can differ. If you have the actual specification, make an alteration, choose Finished garment and confirm those measurements.','तैयार कपड़े का नाप दर्ज नहीं है। शरीर का नाप अलग हो सकता है। तैयार नाप पता हो तो पर्ची में सुधार करके उसका प्रकार और नाप पक्का करें।')}));
    return view;
  }
  const ticket=makeCheck(order,orders,practice);
  const url=new URL('./',location.href);
  url.search='?check=1'+(hi?'&lang=hi':'');
  url.hash=ticket.token;
  const id=order.id+' · v'+order.version;
  const label=w('Open tape check','नाप जाँचें');
  const meta=el('strong',{text:(ticket.practice?w('Practice · ','अभ्यास · '):'')+id+' · '+w('Finished ','तैयार ')+garmentLabel(ticket.garment,hi)});
  const note=el('p',{text:w('Ask the worker to scan and read the tape before seeing the target. Agree on measurement points and flat or full widths first.','कारीगर को स्कैन करके फीता पढ़ने दें। पर्ची के अंक बाद में दिखेंगे। पहले तय करें कि कहाँ से नापना है और चौड़ाई पूरी है या आधी।')});
  const status=el('span',{role:'status'});
  const open=el('a',{class:'button button-green',href:url.href,text:label,target:'_blank',rel:'noopener noreferrer',onclick:e=>{if(!current())e.preventDefault();}});
  const copy=el('button',{class:'button button-outline',type:'button',text:w('Copy check link','जाँच लिंक कॉपी करें'),onclick:async()=>{
    if(!current())return;
    try{await navigator.clipboard.writeText(url.href);status.textContent=w('Link copied.','लिंक कॉपी हुआ।');}
    catch{const area=el('textarea',{readonly:true,'aria-label':label});area.value=url.href;status.replaceChildren(area);area.focus();area.select();}
  }});
  const code=el('textarea',{rows:'2',maxlength:'300',placeholder:'NP1-…',id:'receipt-input',spellcheck:'false'});
  const message=el('div',{class:'pass-response',role:'status'});
  const verify=el('button',{type:'button',class:'button button-green',text:w('Compare readings','नाप मिलाएँ'),onclick:()=>{
    if(!current())return;
    message.replaceChildren();
    try {
      const result=verifyReturn(ticket,code.value);
      const report=summary(result);
      const history=result.seen.slice(0,result.seen.length-report.observations.length);
      const head=report.all?w('All '+ticket.fields.length+' readings match this slip.','सभी '+ticket.fields.length+' नाप मिल गए।'):
        w(report.differences+' different · '+report.missing+' unchecked',report.differences+' अलग · '+report.missing+' बाकी');
      message.append(el('b',{text:head}),el('p',{text:w('Tape / slip · difference','फीता / पर्ची · अंतर')}));
      for(const r of report.observations) {
        const old=history.find(t=>t.key===r.key);
        const line=el('p',{text:observationText(r,hi,ticket.garment)});
        if(old)line.append(el('small',{text:w('First reading ','पहली रीडिंग ')+inches(old.q)}));
        if(r.echo || old?.echo)line.append(el('small',{text:(r.echo?w('Matches ','इससे मिलता है '):w('First reading matched ','पहली रीडिंग इससे मिली '))+ticket.source.id+' v'+ticket.source.version}));
        message.append(line);
      }
      message.append(el('small',{text:w('The slip is unchanged. Confirm these self-reported readings with the worker.','पर्ची बदली नहीं है। कारीगर से इन नापों की पुष्टि करें।')}));
    } catch(e){
      message.textContent=({stale:w('Different version. Request a fresh check of this slip.','इस पर्ची का संस्करण अलग है। दोबारा जाँचें।'),wrong:w('Different order. Check the slip number.','दूसरा ऑर्डर है। पर्ची नंबर जाँचें।'),different:w('The measurements or book do not match this snapshot.','मौजूदा पर्ची से नाप नहीं मिलते।')})[e.message]||w('Invalid or incomplete return code. Copy it again.','कोड अधूरा या गलत है। फिर कॉपी करें।');
    }
    message.scrollIntoView({block:'nearest'});
  }});
  code.oninput=()=>message.replaceChildren();
  const privacy=el('small',{text:w('Only share with the worker. Anyone with the link can read the garment type, slip numbers, versions and measurements, including earlier changed values. No name or notes. A new version needs a new link.','लिंक सिर्फ कारीगर को दें। इसमें कपड़े का प्रकार, पर्ची नंबर, संस्करण, नाप और पुराने बदले हुए नाप हैं। नाम या नोट नहीं। नई पर्ची पर नया लिंक दें।')});
  view.append(meta,note);
  if(['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
    view.append(el('small',{text:w('Local copy. Open here, or use the hosted site for a second phone.','दूसरे फ़ोन पर जाँचने के लिए ऑनलाइन साइट खोलें।')}));
  }else view.append(qrTile(url.href,w('Scan for the independent tape check','नाप जाँचने के लिए स्कैन करें')));
  view.append(el('div',{class:'pass-actions'},[open,copy]),status,privacy,
    el('label',{for:'receipt-input',text:w('Received a return code? Paste it here.','कारीगर से मिला कोड यहाँ डालें।')}),code,verify,message);
  return view;
}
