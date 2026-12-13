// Search can propose a remembered version. It never chooses between matches,
// changes an order, or promotes an ordinary saved order to a preferred fit.
import { normalize, measurementMentions } from './core.mjs';
import { garmentMentions } from './garments.mjs';

const trim = s => s.replace(/^[\s,.:!]+|[\s,.:!]+$/gu, '');
const bad = action => ({action, invalid:true});
const names = /^[\p{L}\p{M}][\p{L}\p{M}' -]*$/u;
const terms = s => normalize(s).match(/[\p{L}\p{M}\d]+/gu) ?? [];
const vocabulary = new Map();
for (const row of [
  'diwali divali deepavali दीपावली दिवाली दीवाली',
  'wedding shaadi shadi शादी', 'eid ईद', 'holi होली',
  'blue नीला नीले नीली neela neeli neele nila nili nile ब्लू',
  'white सफेद सफ़ेद safed ह्वाइट व्हाइट वाइट',
  'red लाल laal lal रेड', 'green हरा हरी हरे hara hari hare ग्रीन',
  'black काला काले काली kala kaala kaale kaali ब्लैक',
  'yellow पीला पीली पीले peela peeli peele येलो',
  'pink गुलाबी gulabi पिंक', 'grey gray ग्रे',
  'orange नारंगी', 'purple बैंगनी', 'golden सुनहरा',
  'silk रेशम रेशमी सिल्क', 'cotton सूती कॉटन'
]) {
  const [word,...aliases] = terms(row);
  for (const alias of [word,...aliases]) vocabulary.set(alias,word);
}
const colors = new Set('blue white red green black yellow pink grey orange purple golden'.split(' '));

// Cross-script search only. Keep exact same-script spellings distinct and
// return every candidate when a name can be written more than one way.
const consonants = {क:'k',ख:'kh',ग:'g',घ:'gh',च:'ch',छ:'chh',ज:'j',झ:'jh',ट:'t',ठ:'th',ड:'d',ढ:'dh',ण:'n',त:'t',थ:'th',द:'d',ध:'dh',न:'n',प:'p',फ:'ph',ब:'b',भ:'bh',म:'m',य:'y',र:'r',ल:'l',व:'v',श:'sh',ष:'sh',स:'s',ह:'h'};
const vowels = {अ:'a',आ:'a',इ:'i',ई:'i',उ:'u',ऊ:'u',ए:'e',ऐ:'ai',ओ:'o',औ:'au','ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','े':'e','ै':'ai','ो':'o','ौ':'au','ं':'n','ँ':'n','्':''};
function roman(s) {
  let out = '';
  for (let i=0;i<s.length;i++) {
    const c=s[i];
    if (consonants[c]) out+=consonants[c]+(consonants[s[i+1]] || s[i+1]==='ं' ? 'a':'');
    else out+=vowels[c] ?? c;
  }
  return out.replace(/aa/g,'a').replace(/ee/g,'i').replace(/oo/g,'u').replace(/w/g,'v');
}
const hindi = s => /\p{Script=Devanagari}/u.test(s);
const same = (a,b) => a===b || (hindi(a)!==hindi(b) && roman(a)===roman(b));
const alias = w => vocabulary.get(w) ?? w;
const sameWord = (a,b) => same(a,b) || alias(a)===alias(b);
const slip = s => normalize(s).replace(/^(?:#|n|एन)\s*0*(?=[1-9]\d*$)/u,'n');
const idPattern = /(?:^|\s)((?:n|एन|#)\s*\d+)(?=\s|$)/gu;

export function findYaad(items,intent) {
  if (!intent || intent.invalid) return [];
  const customer = normalize(intent.customer);
  const raw = normalize(intent.query);
  const ids = [...raw.matchAll(idPattern)].map(m=>m[1]);
  if (intent.id) ids.push(intent.id);
  // Standalone digits are not a choice index, slip prefix or phone suffix.
  const query = raw.replace(idPattern,' ').trim();
  const requested = garmentMentions(query);
  const words = terms(requested.reduceRight((s,m)=>s.slice(0,m.index)+' '+s.slice(m.end),query));
  if ((raw && !ids.length && !requested.length && !words.length) ||
      (words.length && words.every(w=>/^\d+$/u.test(w)))) return [];
  return items.filter(item=>{
    if ((intent.garment && item.garment!==intent.garment) || requested.some(m=>item.garment!==m.key) ||
        (customer && !same(customer,normalize(item.customer))) || ids.some(id=>slip(id)!==slip(item.id))) return false;
    const pool = terms([item.customer,item.label,item.notes].join(' '));
    return words.every(word=>pool.some(w=>sameWord(w,word)));
  });
}

const mark = /^(?:remember (?:this|the) fit(?:ting)?|mark this fit(?:ting)? (?:as )?(?:preferred|favou?rite)|save (?:this )?(?:preferred|favou?rite) fit(?:ting)?)(?: as (.+))?$/iu;
const rememberHindi = /^(?:(.+?) (?:ko|को) )?(?:(?:ye|yeh|yahi|yehi|is|isi|इसी|इस|ये|यही|यह) )?(?:fit|fitting|naap|फिट|फ़िट|फिटिंग|फ़िटिंग|नाप)(?: (?:ko|को))?(?: (?:perfect|sahi|pasand|परफेक्ट|पसंद|सही)(?: hai| है)?)?[, ]+(?:yaad|yad|याद) (?:rakho|rakhna|rakh lo|रखो|रखना|रख लो|रखें)$/u;
const forget = /^(?:forget this (?:preferred )?fit(?:ting)?|remove (?:this )?(?:preferred fit|favou?rite)|(?:ye|yeh|is|ये|यह|इस) (?:fit|fitting|फिट|फिटिंग)(?: ko| को)? (?:bhool jao|भूल जाओ|hata do|हटा दो))$/u;
const again = /^(?:(?:keep|use) (?:the )?)?(?:same|wahi|wohi|वही|सेम) (?:fit|fitting|naap|फिट|फ़िट|फिटिंग|फ़िटिंग|नाप)(?: rakho| rakhna| रखो| रखना)?(?=$|[,\s])/u;
const preferred = /(?:^|\s)(?:preferred|remembered|approved|favou?rite|pasand(?:ida|eeda)?|पसंद(?:ीदा)?|पसन्द(?:ीदा)?|याद (?:रखी|रखा|वाली)|yaad (?:rakhi|rakha|wali))(?=\s|$)/u;
const more = /(?:^|\s)(?:ek aur|एक और|another)(?=\s|$)/u;
const findStart = /^(?:show|find|open|display|pull up|dikhao|दिखाओ|खोलो)(?: me)? /u;
const findEnd = / (?:dikhao|dikha do|दिखाओ|दिखा दो|खोलो|दिखाइए)$/u;
const repeatStart = /^(?:repeat|copy|use|रिपीट) /u;
const repeatEnd = / (?:repeat|रिपीट|दोहराओ)(?: karo| kar do| करो| कर दो)?$/u;

function changes(intent,tail) {
  if (!tail) return intent;
  if (intent.action!=='repeat') return bad(intent.action);
  // Only explicit colours are notes. Leave the entire numerical clause for
  // the normal command engine, including its unit and large-change guards.
  const color=tail.match(/(?:^|[,\s]+)(?:(?:in|and|aur|और) )?([\p{L}\p{M}]+)(?: (colou?r|कलर|रंग|rang))?(?: mein| me| में)?$/u);
  if (color && colors.has(alias(color[1])) && (color[2] || /(?:^|\s)in | (?:mein|me|में)$/u.test(color[0]))) {
    intent.notes = [color[1],color[2]].filter(Boolean).join(' ');
    tail=trim(tail.slice(0,color.index));
    if (!tail) return intent;
  }
  const marks=measurementMentions(tail,intent.garment);
  if (marks.length!==1 || marks[0].key==='dueDate' ||
      !/^(?:increase|decrease|reduce|shorten|lengthen|add|subtract|set|change)?$/u.test(trim(tail.slice(0,marks[0].index))) ||
      !trim(tail.slice(marks[0].end)) || /(?:^|[,\s])(?:note|notes|नोट|confirm|save|order|सेव|पक्का)(?=$|[,\s])/u.test(tail)) return bad(intent.action);
  return {...intent,edit:tail};
}

export function parseYaad(text) {
  if (typeof text!=='string' || text.length>700 || !text.trim()) return null;
  const raw=trim(text.normalize('NFC').replace(/[।;]/gu,',').replace(/\s+/gu,' ')).replace(/^(?:please|कृपया) /iu,'');
  const phrase=normalize(raw);
  if (/^(?:note|notes|नोट|customer|ग्राहक) /u.test(phrase)) return null;
  const m=raw.match(mark);
  if (m) {
    if (!m[1]) return {action:'remember'};
    const label=m[1].trim();
    if (!/^[\p{L}\p{M}\d -]+$/u.test(label) || !/\p{L}/u.test(label) || measurementMentions(label).length ||
        /(?:^|\s)(?:save|confirm|delete|repeat|and|aur|और|पक्का|सेव|नहीं|not|no)(?:\s|$)/iu.test(label)) return bad('remember');
    return {action:'remember',label};
  }
  const h=phrase.match(rememberHindi);
  if (h) return h[1] ? (names.test(h[1]) ? {action:'remember',customer:h[1]} : bad('remember')) : {action:'remember'};
  if (forget.test(phrase)) return {action:'forget'};
  if (/^(?:remember this fit|forget this fit|mark this fit)/u.test(phrase)) return bad(phrase.startsWith('forget')?'forget':'remember');
  if (/^(?:repeat this fit|repeat this fitting|इसी (?:फ़?िट|फ़?िटिंग|नाप) (?:से|में) (?:बनाओ|बना दो)|isi (?:fit|fitting|naap) (?:se|mein|me) (?:banao|bana do))$/u.test(phrase)) return {action:'repeat'};
  const sameFit=phrase.match(again);
  if (sameFit) {
    const rest=trim(phrase.slice(sameFit[0].length));
    if (/^(?:new|naya|nayi|नया|नई) /u.test(rest)) return null;
    return changes({action:'repeat'},rest);
  }

  let [main,...extra]=phrase.split(',').map(trim);
  if (more.test(main) && preferred.test(extra[0]??'')) main+=' '+extra.shift();
  const repeating=repeatStart.test(main) || repeatEnd.test(main) || (more.test(main)&&preferred.test(main));
  const finding=findStart.test(main) || findEnd.test(main);
  if (!repeating && !finding) return null;
  const action=repeating?'repeat':'find';
  const intent={action};
  const explicit=preferred.test(main);
  let rest=main.replace(findStart,'').replace(findEnd,'').replace(repeatStart,'').replace(repeatEnd,'');
  const [garment,other]=garmentMentions(rest);
  if (!explicit && !garment) return null;
  if (garment) {
    intent.garment=garment.key;
    rest=trim(rest.slice(0,garment.index)+' '+rest.slice(garment.end)).replace(/\s+/gu,' ');
  }
  const owner=rest.match(/^(.+?)(?:'s| (?:ka|ki|ke liye|ke|का|की|के लिए|के|wala|वाला))(?=\s|$)/u);
  if (owner && !preferred.test(owner[1]) && !vocabulary.has(owner[1])) {
    intent.customer=owner[1];
    rest=trim(rest.slice(owner[0].length));
  }
  const after=rest.match(/(?:^| )for (.+)$/u);
  if (after && !intent.customer && !preferred.test(after[1])) {
    intent.customer=after[1];
    rest=trim(rest.slice(0,after.index));
  }
  rest=trim(rest.replace(preferred,' ').replace(more,' '));
  // Remove the fit noun before extracting the slip ID, so “preferred fit N007”
  // is scoped by the full slip number, never a free-text substring match.
  rest=trim(rest.replace(/(?:^| )(?:fit|fits|fitting|fittings|naap|फिट|फिटिंग|नाप)(?= |$)/gu,' ').replace(/ +/gu,' '));
  const id=rest.match(/^(?:(?:order|slip|ऑर्डर|पर्ची) )?(?:#|n|एन)\s*0*([1-9]\d*)$/u);
  if (id) { intent.id='N'+id[1].padStart(3,'0'); rest=''; }
  const words=rest.split(/\s+/u).filter(w=>w && !/^(?:the|all|सभी|saare|sab|ka|ki|ke|का|की|के|wala|wali|wale|वाला|वाली|वाले|pichhli|pichli|पिछली|वही|wahi)$/u.test(w));
  // A plain lookup or repeat by name, ID or garment belongs to the order book.
  if (!explicit && !(words.length && (owner || words.some(w=>vocabulary.has(w))))) return null;
  if (other || (repeating && finding) || (intent.customer && !names.test(intent.customer)) ||
      measurementMentions(rest).length || /[?？]/u.test(phrase) ||
      words.some(w=>/^(?:not|no|nahi|mat|नहीं|मत|change|increase|decrease|badhao|kam|कम|बढ़ाओ|save|confirm|or|या|and|और)$/u.test(w))) return bad(action);
  if (words.length && words.every(w=>/^\d+$/u.test(w))) return bad(action);
  if (words.length) intent.query=words.join(' ');
  return changes(intent,trim(extra.join(', ')));
}

// A recognizer may flatten an English possessive or change a vowel. Use
// these variants only for a visible choice, even for a single candidate.
export function suggestYaad(items,intent) {
  if(intent.invalid||intent.ref||intent.id||!['find','repeat'].includes(intent.action))return [];
  const name=normalize(intent.customer || intent.query);
  if(!/^[a-z]{3,}(?: [a-z]{2,})?$/u.test(name))return [];
  const variants=[roman(name),roman(name.replace(/s$/u,''))];
  const constraints=intent.customer?{...intent,customer:''}:{...intent,query:''};
  return findYaad(items,constraints).filter(f=>variants.includes(roman(normalize(f.customer))));
}
