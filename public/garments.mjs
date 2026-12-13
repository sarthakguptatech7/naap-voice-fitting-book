// The order, voice grammar, work slip, visual guide and independent tape check
// all use these field IDs. Preserve field order for previously shared checks.
const fields = [
  ['length','Length','लंबाई'],['chest','Chest','सीना'],['waist','Waist','कमर'],
  ['shoulder','Shoulder','कंधा'],['sleeve','Sleeve','आस्तीन'],
  ['bust','Bust','बस्ट','bust size|bust round|बस्ट साइज़|बस्ट साइज'],
  ['hip','Hip','हिप','hips|hip round|hip size|seat|seat size|सीट|हिप्स|कूल्हा|कूल्हे|कुल्हा|कुल्हे|हिप राउंड|kulha|kulhe|nitamb'],
  ['neck','Neck','गला','neck size|neck round|collar size|collar|gala|galaa|गले का घेरा|गले|कॉलर|कालर|नेक'],
  ['armhole','Armhole','मुंढा','arm hole|armholes|arm hole round|armhole round|munda|mundha|mudha|muddha|आर्म होल|आर्महोल|मुंडा|मुंढे|मुंढा|मुड्ढा|मुढ़ा|मुंढ़ा|मुंडे'],
  ['bicep','Bicep','बाजू घेरा','biceps|upper arm|sleeve round|baju ka ghera|baju ghera|बाजू का घेरा|बाइसेप|बाइसेप्स'],
  ['frontNeck','Front neck','आगे गला','front neck depth|frontneck|front neckline|front gala|aage ka gala|aage gala|आगे का गला|फ्रंट नेक|फ्रंट गला|सामने का गला'],
  ['backNeck','Back neck','पीछे गला','back neck depth|backneck|back neckline|back gala|peeche ka gala|piche ka gala|peeche gala|piche gala|पीछे का गला|बैक नेक|बैक गला'],
  ['flare','Flare','घेरा','ghera|gher|gheera|hem sweep|sweep|घेर|फ्लेयर|फ्लेर'],
  ['thigh','Thigh','जांघ','thighs|thigh round|jaangh|jangh|jaang|thai|जाँघ|जांघों|थाई|थाइ'],
  ['knee','Knee','घुटना','knees|knee round|ghutna|ghutne|घुटने|नी'],
  ['rise','Rise','आसन','front rise|crotch|crotch length|seat depth|asan|aasan|आसन की लंबाई|राइज़|राइज|क्रॉच'],
  ['inseam','Inseam','अंदर लंबाई','in seam|in leg|inside leg|inside length|inner length|inside leg length|andar ki lambai|अंदर की लंबाई|अंदर की लम्बाई|इनसीम|इन सीम|इनसीम लंबाई'],
  ['bottom','Bottom','मोहरी','bottom width|leg opening|hem width|ankle|ankle opening|mohri|mori|mohari|pauncha|poncha|पायंचा|पौंचा|मोरी|बॉटम|बोटम|पोंचा|मोहरी की चौड़ाई'],
  ['width','Width','चौड़ाई','fabric width|breadth|choudai|chaudai|chaudayi|chaurai|chaudhai|चौडाई|चौड़ाइ|विड्थ|कपड़े की चौड़ाई'],
  ['drop','Drop','पहनाव लंबाई','drape length|wearing length|wear length|waist to floor|waist to ankle|sari drop|ड्रॉप|कमर से जमीन|कमर से ज़मीन|पहनने की लंबाई'],
  ['pallu','Pallu','पल्लू','pallu length|palla|palu|palloo|palle|पल्ला|पल्लु|पल्लू की लंबाई|पल्ले की लंबाई|पल्लू की लम्बाई|pallu ki lambai']
];
export const ALL_FIELDS = Object.freeze(fields.map(([key,label,hi])=>Object.freeze({key,label,hi})));
export const FIELD_ALIASES = Object.fromEntries(fields.slice(5).map(([k,l,h,a])=>
  [k,[...new Set([k.toLowerCase(),l.toLowerCase(),h,...a.split('|')])]]));
const byField = new Map(ALL_FIELDS.map(f=>[f.key,f]));
const cut = {
  kurta:'length chest waist shoulder sleeve',
  top:'length bust waist shoulder sleeve hip',
  flared:'length bust waist shoulder sleeve armhole flare',
  long:'length chest waist hip shoulder sleeve neck',
  shirt:'length chest waist shoulder sleeve neck',
  tee:'length chest shoulder sleeve',
  blouse:'length bust waist shoulder sleeve armhole frontNeck backNeck',
  jacket:'length chest waist hip shoulder sleeve armhole',
  vest:'length chest waist shoulder armhole',
  dress:'length bust waist hip shoulder sleeve',
  jumpsuit:'length bust waist hip shoulder sleeve rise inseam',
  pants:'length waist hip thigh knee inseam bottom',
  jeans:'length waist hip thigh knee rise inseam bottom',
  shorts:'length waist hip thigh inseam bottom',
  easy:'length waist hip rise bottom',
  fitted:'length waist hip thigh knee bottom',
  full:'length waist hip rise flare',
  skirt:'length waist hip flare',
  drape:'length width',
  sari:'length width waist drop pallu',
  wrap:'length width waist'
};
export const GROUPS = [
  ['Kurtas & traditional wear','कुर्ते और पारंपरिक पोशाक'],
  ['Saris & drapes','साड़ी और बिना सिले कपड़े'],
  ['Shirts, blouses & tops','शर्ट, ब्लाउज़ और टॉप'],
  ['Pants & bottoms','पैंट और सलवार'],
  ['Skirts & dresses','लहंगे और ड्रेस'],
  ['Jackets & coats','जैकेट और कोट']
];
const rows = [
  [0,'kurta','Kurta','कुर्ता','kurta','kurtaa|kurte|कुर्ते|कुरता|कुरते'],
  [0,'kurti','Kurti','कुर्ती','top','kurtee|कुरती'],
  [0,'kameez','Kameez','कमीज़','top','kameej|kamiz|kamees|कमीज|suit top|सूट टॉप'],
  [0,'anarkali','Anarkali','अनारकली','flared','anarkali suit|अनारकली सूट'],
  [0,'sherwani','Sherwani','शेरवानी','long','sherwaani|शेरवानी सूट'],
  [0,'achkan','Achkan','अचकन','long','achakan'],
  [0,'pathani','Pathani','पठानी','long','pathani kurta|पठानी कुर्ता|pathani suit|पठानी सूट'],
  [0,'angarkha','Angarkha','अंगरखा','flared','angrakha|अंगरखा कुर्ता'],
  [1,'sari','Sari','साड़ी','sari','saree|sarees|saris|sare|saari|sarey|सारी|साडि|साडी|सारि|ready to wear saree|pre stitched saree|pre-stitched sari|रेडीमेड साड़ी'],
  [1,'dhoti','Dhoti','धोती','wrap','dhothi|dhotis|dhoti pants|धोती पैंट'],
  [1,'lungi','Lungi','लुंगी','wrap','lungi cloth|lungii|लुंग़ी'],
  [1,'mundu','Mundu','मुंडु','wrap','veshti|veshthi|veshtee|vetti|मुंडू|वेष्टी|वेश्टी|वेट्टी'],
  [1,'dupatta','Dupatta','दुपट्टा','drape','dupatta scarf|chunri|odhani|chunni|odhni|orhni|चुन्नी|ओढ़नी|दुपटा'],
  [1,'shawl','Shawl','शॉल','drape','stole|scarf|shawls|शाल|स्टोल|स्कार्फ'],
  [2,'shirt','Shirt','शर्ट','shirt','shirts|formal shirt|dress shirt|फॉर्मल शर्ट'],
  [2,'tshirt','T-shirt','टी-शर्ट','tee','tee|t shirt|tee shirt|tee-shirt|t-shirts|t shirts|tees|टी शर्ट|टीशर्ट|टी सर्ट'],
  [2,'polo','Polo shirt','पोलो शर्ट','tee','polo|polo t shirt|polo t-shirt|पोलो|पोलो टी शर्ट'],
  [2,'blouse','Blouse','ब्लाउज़','blouse','sari blouse|saree blouse|blouse piece|ब्लाउज|ब्लाउज पीस|साड़ी का ब्लाउज|साड़ी ब्लाउज|साड़ी का ब्लाउज़|साड़ी ब्लाउज़'],
  [2,'choli','Choli','चोली','blouse','lehenga choli|लहंगा चोली'],
  [2,'top','Top','टॉप','dress','ladies top|crop top|क्रॉप टॉप'],
  [2,'tunic','Tunic','ट्यूनिक','top','tunics'],
  [2,'hoodie','Hoodie','हुडी','kurta','hoody|hoodies|हूडी'],
  [2,'sweatshirt','Sweatshirt','स्वेटशर्ट','kurta','sweat shirt|स्वेट शर्ट|sweatshirts'],
  [3,'pants','Pants','पैंट','pants','pant|formal pants|pair of pants|पैन्ट|पेंट|पैंट्स|पेन्ट|पैण्ट'],
  [3,'trousers','Trousers','ट्राउज़र','pants','trouser|formal trousers|pair of trousers|ट्राउजर|ट्राउज़र्स|ट्राउजर्स'],
  [3,'jeans','Jeans','जींस','jeans','jean|denim|pair of jeans|denims|जीन्स|जीन्ज़|जींज'],
  [3,'chinos','Chinos','चीनो','pants','chino|चिनोज़|चीनोस'],
  [3,'shorts','Shorts','शॉर्ट्स','shorts','short pants|half pant|half pants|nikker|nikkar|निकर|हाफ पैंट|शॉर्ट'],
  [3,'pyjama','Pyjama','पायजामा','easy','pajama|pyjamas|pajamas|payjama|pyjama pants|पजामा|पाजामा|पायजामे'],
  [3,'salwar','Salwar','सलवार','easy','shalwar|salwaar|सलवार पैंट'],
  [3,'churidar','Churidar','चूड़ीदार','fitted','churidar pyjama|chudidar|chooridar|churidar pajama|चूडीदार|चुड़ीदार|चूड़ीदार पायजामा'],
  [3,'patiala','Patiala','पटियाला','full','patiala salwar|पटियाला सलवार'],
  [3,'palazzo','Palazzo','पलाज़ो','full','palazzos|plazo|palazo|plazzo|palazzo pants|प्लाजो|पलाजो|प्लाज़ो'],
  [3,'leggings','Leggings','लेगिंग्स','fitted','legging|tights|लेगिंग|लेगिंस'],
  [3,'sharara','Sharara','शरारा','full','sharara pants|शरारा पैंट'],
  [3,'gharara','Gharara','गरारा','full','garara|घरारा'],
  [3,'joggers','Joggers','जॉगर्स','fitted','jogger|track pants|track pant|trackpants|sweatpants|ट्रैक पैंट|जॉगर'],
  [4,'skirt','Skirt','स्कर्ट','skirt','skirts|स्करट'],
  [4,'lehenga','Lehenga','लहंगा','skirt','lehnga|lahanga|lehanga|ghagra|ghaghra|लहँगा|लेंगा|घाघरा'],
  [4,'petticoat','Petticoat','पेटीकोट','skirt','peticoat|saya|sari petticoat|saree petticoat|साया|पेटिकोट'],
  [4,'dress','Dress','ड्रेस','dress','dresses|one piece|वन पीस'],
  [4,'gown','Gown','गाउन','flared','gowns|evening gown'],
  [4,'frock','Frock','फ्रॉक','flared','frocks|फ्राक'],
  [4,'nighty','Nighty','नाइटी','dress','nightie|night dress|nightgown|night gown|नाइट गाउन'],
  [4,'jumpsuit','Jumpsuit','जंपसूट','jumpsuit','jump suit|जम्पसूट|जंप सूट'],
  [5,'jacket','Jacket','जैकेट','jacket','jackets|जैकेट्स'],
  [5,'nehru','Nehru jacket','नेहरू जैकेट','vest','nehru coat|modi jacket|bandi|sadri|सदरी|बंडी|मोदी जैकेट'],
  [5,'blazer','Blazer','ब्लेज़र','jacket','suit jacket|blazers|ब्लेजर|सूट जैकेट'],
  [5,'coat','Coat','कोट','jacket','coats|overcoat|suit coat|bandhgala|बंदगला|बंद गला'],
  [5,'waistcoat','Waistcoat','वेस्टकोट','vest','waist coat|वेस्ट कोट|vest jacket']
];
const clean = str=>str.toLowerCase().normalize('NFC').trim().replace(/\s+/g,' ');
const aliases=new Map();
export const GARMENTS=Object.freeze(rows.map(([group,key,label,hi,style,more])=>{
  const names=[...new Set([key,label,hi,...more.split('|')].map(clean))];
  for(const name of names) aliases.set(name,key);
  const list=cut[style].split(' ').map(k=>byField.get(k));
  return Object.freeze({group,key,label,hi,aliases:names,fields:Object.freeze(list)});
}));
const map=new Map(GARMENTS.map(g=>[g.key,g]));
const template=item=>map.get(typeof item==='string'?item:item?.garment)??GARMENTS[0];
export const validGarment=key=>map.has(key);
export const garmentLabel=(item,hi=false)=>template(item)[hi?'hi':'label'];
export const garmentKey=alias=>aliases.get(clean(String(alias)))??null;
export const fieldsFor=item=>template(item).fields;
export const maxInches=(item,field)=>field==='flare'||(field==='length'&&template(item).group===1)?400:100;
const rx=new RegExp('(?<![\\p{L}\\p{M}])(?:'+[...aliases.keys()].sort((a,b)=>b.length-a.length)
  .map(s=>s.replace(/ /g,'\\s+')).join('|')+')(?![\\p{L}\\p{M}])','giu');
export function garmentMentions(text){
  return [...text.matchAll(rx)].map(m=>({key:garmentKey(m[0]),index:m.index,end:m.index+m[0].length,label:m[0]}));
}
