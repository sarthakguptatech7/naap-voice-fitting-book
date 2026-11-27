import { FIELDS, createInitialState, processCommand, readback, seedDemoState } from './core.mjs';

const STORAGE_KEY = 'naap.fitting-book.v1';
const $ = id => document.getElementById(id);
const copy = value => JSON.parse(JSON.stringify(value));
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const hasRecognition = typeof SpeechRecognition === 'function';
const hasSynthesis = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
const strings = {
  en: {
    brandCaption:'THE FITTING BOOK',onDevice:'On this device',backup:'Backup',eyebrow:'MADE FOR THE MEASURING MOMENT',headlineA:'Keep your hands',headlineB:'on the tape.',intro:'Say the measurements. Check the fit. Save a work slip.<br>A little less writing between you and your craft.',marginNote:'Good work begins<br>with the right fit.',voiceStep:'YOUR VOICE',voiceHeading:'A fitting, out loud.',voiceIntro:'Say a name, then the measurements in Hindi or English. One short instruction at a time.',listeningIn:'Listen in',startSession:'Start voice session',micDetail:'Keep talking. We’ll listen between replies.',micReady:'Microphone is off',heardLabel:'WHAT I HEARD',transcriptPlaceholder:'Your words will appear here.',spokenReplies:'Read changes back to me',typeInstead:'Use Wispr Flow or type',commandLabel:'A fitting command',typedIsLabelled:'Text entries are labelled.',applyCommand:'Apply',voicePrivacy:'Audio isn’t saved by Naap. Your browser’s speech service may need internet.',fitStep:'THE FITTING BOOK',newFitting:'NEW FITTING',currentFit:'THE CURRENT FIT',yourNextFitting:'Your next fitting.',startWithName:'Start with a customer’s name',newKurta:'New kurta',newFittingSmall:'+ New fitting',measurement:'MEASUREMENT',inches:'INCHES',change:'THIS CHANGE',unitNote:'All measurements in inches. ½ and ¼ are welcome.',deliveryDate:'Delivery date <span>(optional)</span>',emptyPrompt:'Say “new kurta for Meera” to begin.',undo:'Undo',review:'Read it back',saveSlip:'Save work slip',editFitting:'Make an alteration',saveHint:'Review first. Nothing is saved until you confirm.',trySaying:'TRY SAYING',littleThings:'The little things<br>you say at work.',exampleOne:'“Length 42, chest 38,<br>sleeve 23 inches.”',exampleOneNote:'A few measurements at once.',exampleTwo:'“Sleeve aadha<br>inch kam.”',exampleTwoNote:'A change, not a new measurement.',exampleThree:'“Read it back.<br>Confirm.”',exampleThreeNote:'Hear it. Check it. Keep it.',yourRecords:'YOUR RECORDS',savedFittings:'The work slips.',tryPractice:'Try a practice book',emptyBookHeading:'A clean page, ready for your work.',emptyBookText:'Confirmed fittings will live here. Each alteration keeps the previous version.',footerTagline:'Made for the work of your hands.',footerPrivacy:'This book stays in this browser. Download a backup to keep a copy.',about:'About this prototype',practiceBook:'Practice book.',practiceNotice:'These are sample records, not real customers.',startEmpty:'Start an empty book',pending:'UNCONFIRMED',reviewed:'READY TO CONFIRM',saved:'CONFIRMED',garmentLabel:'KURTA · INCHES',draft:'Draft',version:'Version',newValue:'new value',unchanged:'unchanged',notSet:'not set',confirm:'Confirm & save',savedHint:'Confirmed work slip. Earlier versions stay in the history.',reviewHint:'Check the values, then say “confirm” to save.',listening:'Listening — say a fitting command',starting:'Asking for microphone access…',speaking:'Reading back — microphone paused',restarting:'Getting ready to listen again…',unsupported:'Voice input isn’t available in this browser',voiceUnavailable:'Voice input unavailable',useText:'Use Wispr Flow or the text box below.',stopSession:'Stop voice session',stopDetail:'Your microphone is on between spoken replies.',replyDetail:'Microphone pauses while Naap speaks.',textSource:'Text entry',voiceSource:'Live speech',buttonSource:'From the controls',exampleSource:'Example · not live speech',practiceSource:'Sample data · not live speech',slips:'work slips',slip:'work slip',due:'Due',noDue:'No delivery date',ready:'Ready',inWork:'In work',viewSlip:'Work slip & history',sample:'SAMPLE',close:'Close',print:'Print work slip',history:'Every confirmed fit.',latest:'Latest',created:'First confirmed fit',previousKept:'Previous measurements are kept with their version.',temporary:'Session only',storageWarning:'Your browser couldn’t save this book. It is held in memory for this tab only and may be lost if you close or reload it. Download a backup before leaving.',corruptWarning:'The saved book could not be read safely. It has not been overwritten. Download a backup of your existing data before starting again.',crossTab:'This book changed in another tab. Reload before saving more changes to avoid replacing its latest version.',backupReady:'Your backup download is ready.',backupFail:'The backup could not be created. Please keep this tab open and try again.',practiceToast:'Sample records loaded. This is a practice book.',emptyToast:'An empty fitting book is ready.',recoveredDraft:'Your unconfirmed draft is back. Review it again before saving.',namePlaceholder:'e.g. Meera',commandPlaceholder:'e.g. chest 38, sleeve 23',sessionPaused:'Voice session paused while this tab was hidden.',speechMissing:'Spoken replies aren’t supported here. Review the values on screen.',playbackFail:'The spoken reply couldn’t play. Please review the on-screen values.',micBlocked:'Microphone access was not allowed. Use the text box, or allow microphone access in your browser and try again.',micMissing:'No microphone was found. Connect a microphone, or use the text box.',micNetwork:'The browser’s speech service could not connect. Check your connection, or use Wispr Flow or the text box.',micSilent:'No speech was heard. Try again, or use the text box.',micService:'The browser could not start its speech service. Use the text box or try Chrome with microphone access.',micLanguage:'This speech language is not available in your browser. Try the other language or use text input.',genericError:'That instruction could not be applied. Your last fitting is unchanged. Please try a shorter instruction.',reviewFirst:'Review the fitting first',beginFirst:'Start a fitting first',newConfirmTitle:'Start a new fitting?',newConfirmText:'You have an unconfirmed draft. You can keep working on it, or discard it to start the next fitting. Confirmed work slips will stay in your book.',discardAndNew:'Discard draft & start',keepDraft:'Keep this draft',clearPracticeTitle:'Start with a clean page?',clearPracticeText:'This clears the practice book, including any changes you made to its sample records. Download a backup first if you want to keep a copy.',clearPracticeAction:'Clear practice book',cancel:'Cancel',aboutTitle:'A small book. A complete fitting.',aboutText:'Naap is a working prototype for taking and correcting kurta measurements by voice. It supports five fields in inches: length, chest, waist, shoulder and sleeve. Whole, half and quarter inches are supported.',aboutVoice:'Voice and your browser',aboutVoiceText:'The microphone uses the Web Speech API when your browser supports it. Recognition availability, language support and internet requirements depend on the browser’s provider. Naap does not store audio. Text entered with Wispr Flow or the keyboard goes through the same command engine and is labelled as text.',aboutData:'Your work stays here',aboutDataText:'Confirmed work slips, drafts and their history stay in this browser’s local storage. There is no account, cloud backup or sync. Clearing browser data can erase the book. JSON backup downloads preserve a copy; this prototype does not yet import backups.',aboutScope:'What this prototype promises',aboutScopeText:'No order is committed until the complete draft has been reviewed and then explicitly confirmed. An alteration creates a new confirmed version. Unknown commands and unsupported units are rejected rather than guessed. It is a bounded fitting tool, not a general conversation assistant.',aboutSample:'Practice records',aboutSampleText:'The optional practice book contains fictional customer records. Example commands are illustrative text, never evidence of recorded speech.',dateCleared:'To change the date, choose a new date or say “due none”.',manualSaved:'Changed through the measurement controls.',practiceOnlyEmpty:'The practice book is available when the book is empty, so your work is never replaced.',offline:'You are offline. Saved work remains available; browser voice input may need internet.'
  },
  hi: {
    brandCaption:'नाप की किताब',onDevice:'इसी डिवाइस पर',backup:'बैकअप',eyebrow:'नाप लेते समय, आपके साथ',headlineA:'हाथ नाप लें,',headlineB:'आवाज़ लिख ले।',intro:'नाप बोलें। सुनकर जाँचें। काम की पर्ची रखें।<br>आपके हुनर और काम के बीच, थोड़ा कम लिखना।',marginNote:'अच्छे काम की शुरुआत<br>सही नाप से।',voiceStep:'आपकी आवाज़',voiceHeading:'नाप लेते रहें, बोलते रहें।',voiceIntro:'हिन्दी या अंग्रेज़ी में पहले नाम, फिर नाप बोलें। एक बार में एक छोटा निर्देश दें।',listeningIn:'सुनने की भाषा',startSession:'आवाज़ से शुरू करें',micDetail:'हर जवाब के बाद फिर से सुनेंगे।',micReady:'माइक्रोफ़ोन बंद है',heardLabel:'आपने क्या कहा',transcriptPlaceholder:'आपकी बात यहाँ दिखाई देगी।',spokenReplies:'बदलाव मुझे बोलकर सुनाएँ',typeInstead:'Wispr Flow से बोलें या लिखें',commandLabel:'नाप का निर्देश',typedIsLabelled:'लिखे हुए निर्देश अलग दिखेंगे।',applyCommand:'लागू करें',voicePrivacy:'Naap आवाज़ सेव नहीं करता। ब्राउज़र को बोलने के लिए इंटरनेट चाहिए हो सकता है।',fitStep:'नाप की किताब',newFitting:'नया नाप',currentFit:'अभी का नाप',yourNextFitting:'अगला नाप, यहाँ।',startWithName:'ग्राहक का नाम लिखकर शुरू करें',newKurta:'नया कुर्ता',newFittingSmall:'+ नया नाप',measurement:'नाप',inches:'इंच',change:'यह बदलाव',unitNote:'सभी नाप इंच में। आधा और चौथाई इंच भी बोलें।',deliveryDate:'देने की तारीख <span>(ज़रूरी नहीं)</span>',emptyPrompt:'शुरू करने के लिए बोलें: “मीरा का नया कुर्ता”।',undo:'वापस',review:'नाप सुनाएँ',saveSlip:'पर्ची सेव करें',editFitting:'नाप में बदलाव करें',saveHint:'पहले जाँचें। आपकी पुष्टि के बाद ही पर्ची सेव होगी।',trySaying:'ऐसे बोलें',littleThings:'काम की बात,<br>आपकी भाषा में।',exampleOne:'“लंबाई बयालीस, सीना अड़तीस,<br>आस्तीन तेईस इंच।”',exampleOneNote:'कई नाप, एक बार में।',exampleTwo:'“आस्तीन आधा<br>इंच कम।”',exampleTwoNote:'पुराने नाप से बदलाव।',exampleThree:'“नाप सुनाओ।<br>पक्का।”',exampleThreeNote:'सुनें। जाँचें। रखें।',yourRecords:'आपका काम',savedFittings:'काम की पर्चियाँ।',tryPractice:'नमूने से आज़माएँ',emptyBookHeading:'साफ़ पन्ना, आपके काम के लिए।',emptyBookText:'पुष्टि किए हुए नाप यहाँ रहेंगे। हर बदलाव के साथ पुराना नाप भी रहेगा।',footerTagline:'आपके हाथों के हुनर के लिए।',footerPrivacy:'यह किताब इसी ब्राउज़र में रहती है। एक प्रति रखने के लिए बैकअप डाउनलोड करें।',about:'इस प्रोटोटाइप के बारे में',practiceBook:'अभ्यास की किताब।',practiceNotice:'ये नमूने हैं, असली ग्राहक नहीं।',startEmpty:'खाली किताब शुरू करें',pending:'पुष्टि बाकी',reviewed:'पुष्टि के लिए तैयार',saved:'पुष्टि की गई',garmentLabel:'कुर्ता · इंच',draft:'ड्राफ्ट',version:'संस्करण',newValue:'नया नाप',unchanged:'वही नाप',notSet:'बाकी',confirm:'पक्का करके सेव करें',savedHint:'पर्ची सेव है। पुराने नाप इतिहास में मौजूद हैं।',reviewHint:'नाप सही हों तो “पक्का” बोलकर सेव करें।',listening:'सुन रहे हैं — नाप का निर्देश बोलें',starting:'माइक्रोफ़ोन की अनुमति माँग रहे हैं…',speaking:'नाप सुना रहे हैं — माइक्रोफ़ोन रुका है',restarting:'फिर से सुनने की तैयारी…',unsupported:'इस ब्राउज़र में आवाज़ से लिखना उपलब्ध नहीं है',voiceUnavailable:'आवाज़ से लिखना उपलब्ध नहीं',useText:'नीचे Wispr Flow या लिखने का विकल्प इस्तेमाल करें।',stopSession:'आवाज़ रोकें',stopDetail:'जवाबों के बीच माइक्रोफ़ोन चालू है।',replyDetail:'Naap के बोलते समय माइक्रोफ़ोन रुका है।',textSource:'लिखा हुआ निर्देश',voiceSource:'माइक्रोफ़ोन से सुना',buttonSource:'बटन से निर्देश',exampleSource:'उदाहरण · लाइव आवाज़ नहीं',practiceSource:'नमूना · लाइव आवाज़ नहीं',slips:'काम की पर्चियाँ',slip:'काम की पर्ची',due:'तारीख',noDue:'तारीख नहीं रखी',ready:'तैयार',inWork:'काम चल रहा है',viewSlip:'पर्ची और पुराना नाप',sample:'नमूना',close:'बंद करें',print:'पर्ची प्रिंट करें',history:'हर पक्का नाप।',latest:'सबसे नया',created:'पहला पक्का नाप',previousKept:'पहले के नाप अपने संस्करण के साथ रखे गए हैं।',temporary:'केवल इस सत्र में',storageWarning:'ब्राउज़र यह किताब सेव नहीं कर पाया। यह अभी केवल इस टैब की मेमरी में है; टैब बंद या रीलोड करने पर खो सकती है। जाने से पहले बैकअप डाउनलोड करें।',corruptWarning:'पुरानी किताब सुरक्षित रूप से पढ़ी नहीं जा सकी। उसे बदला नहीं गया है। नई किताब शुरू करने से पहले पुराने डेटा का बैकअप डाउनलोड करें।',crossTab:'दूसरे टैब में यह किताब बदली है। और सेव करने से पहले रीलोड करें, ताकि उसका नया नाप न मिटे।',backupReady:'बैकअप डाउनलोड तैयार है।',backupFail:'बैकअप नहीं बन पाया। यह टैब खुला रखें और फिर कोशिश करें।',practiceToast:'नमूने खुल गए हैं। यह अभ्यास की किताब है।',emptyToast:'खाली किताब तैयार है।',recoveredDraft:'आपका अधूरा ड्राफ्ट वापस आ गया। सेव करने से पहले फिर जाँचें।',namePlaceholder:'जैसे: मीरा',commandPlaceholder:'जैसे: सीना 38, आस्तीन 23',sessionPaused:'टैब छिपने पर आवाज़ का सत्र रोक दिया गया।',speechMissing:'यहाँ बोलकर सुनाना उपलब्ध नहीं। स्क्रीन पर नाप जाँचें।',playbackFail:'आवाज़ नहीं चल पाई। स्क्रीन पर दिख रहे नाप जाँचें।',micBlocked:'माइक्रोफ़ोन की अनुमति नहीं मिली। नीचे लिखें या ब्राउज़र में अनुमति देकर फिर कोशिश करें।',micMissing:'माइक्रोफ़ोन नहीं मिला। माइक्रोफ़ोन जोड़ें या नीचे लिखें।',micNetwork:'ब्राउज़र की आवाज़ सेवा नहीं जुड़ पाई। इंटरनेट जाँचें या Wispr Flow से बोलें अथवा लिखें।',micSilent:'कोई आवाज़ नहीं सुनाई दी। फिर कोशिश करें या नीचे लिखें।',micService:'ब्राउज़र की आवाज़ सेवा शुरू नहीं हुई। नीचे लिखें या Chrome में माइक्रोफ़ोन की अनुमति दें।',micLanguage:'इस ब्राउज़र में यह भाषा उपलब्ध नहीं। दूसरी भाषा चुनें या नीचे लिखें।',genericError:'यह निर्देश लागू नहीं हुआ। पिछला नाप नहीं बदला। छोटा निर्देश देकर फिर कोशिश करें।',reviewFirst:'पहले नाप जाँचें',beginFirst:'पहले नया नाप शुरू करें',newConfirmTitle:'नया नाप शुरू करें?',newConfirmText:'एक ड्राफ्ट की पुष्टि अभी बाकी है। इसे जारी रखें या हटाकर अगला नाप शुरू करें। पक्की पर्चियाँ आपकी किताब में रहेंगी।',discardAndNew:'ड्राफ्ट हटाकर शुरू करें',keepDraft:'यही ड्राफ्ट रखें',clearPracticeTitle:'खाली पन्ने से शुरू करें?',clearPracticeText:'अभ्यास की किताब और नमूनों में किए बदलाव हट जाएँगे। प्रति चाहिए तो पहले बैकअप डाउनलोड करें।',clearPracticeAction:'अभ्यास की किताब हटाएँ',cancel:'रहने दें',aboutTitle:'छोटी किताब। पूरा नाप।',aboutText:'Naap कुर्ते का नाप बोलकर लेने और सुधारने का कार्यशील प्रोटोटाइप है। पाँच नाप इंच में रखता है: लंबाई, सीना, कमर, कंधा और आस्तीन। पूरा, आधा और चौथाई इंच बोल सकते हैं।',aboutVoice:'आपकी आवाज़ और ब्राउज़र',aboutVoiceText:'जहाँ ब्राउज़र में सुविधा हो, माइक्रोफ़ोन Web Speech API का उपयोग करता है। उपलब्ध भाषा और इंटरनेट की ज़रूरत ब्राउज़र की सेवा पर निर्भर है। Naap आवाज़ रिकॉर्ड नहीं रखता। Wispr Flow या कीबोर्ड से आया पाठ भी उसी कमांड इंजन से चलता है और लिखे हुए निर्देश के रूप में दिखता है।',aboutData:'आपकी किताब यहीं रहती है',aboutDataText:'पक्की पर्चियाँ, ड्राफ्ट और पुराने नाप इसी ब्राउज़र में रहते हैं। कोई खाता, क्लाउड बैकअप या सिंक नहीं है। ब्राउज़र का डेटा मिटाने पर किताब मिट सकती है। JSON बैकअप की प्रति डाउनलोड कर सकते हैं; इस प्रोटोटाइप में अभी बैकअप वापस खोलने की सुविधा नहीं है।',aboutScope:'इस प्रोटोटाइप का काम',aboutScopeText:'पूरा नाप पहले जाँचना और फिर पुष्टि करना ज़रूरी है। बदलाव एक नया संस्करण बनाता है। अनजान निर्देश और दूसरी इकाइयाँ बिना अनुमान लगाए रोक दी जाती हैं। यह सीमित नाप का औज़ार है, आम बातचीत का सहायक नहीं।',aboutSample:'अभ्यास के नमूने',aboutSampleText:'अभ्यास की किताब के ग्राहक काल्पनिक हैं। उदाहरण केवल समझाने के लिए हैं, रिकॉर्ड की गई आवाज़ के प्रमाण नहीं।',dateCleared:'तारीख बदलने के लिए नई तारीख चुनें या “due none” बोलें।',manualSaved:'नाप के बटन से बदला गया।',practiceOnlyEmpty:'आपका काम सुरक्षित रहे इसलिए नमूने केवल खाली किताब में खुलते हैं।',offline:'आप ऑफ़लाइन हैं। सेव किया काम खुलता रहेगा; आवाज़ के लिए इंटरनेट चाहिए हो सकता है।'
  }
};

let state = createInitialState();
let preferences = { language:'en', speechLanguage:'en-IN', autoReadback:true };
let practiceBook = false;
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
let lastSpeech = { text:'', at:0 };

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
function displayNumber(value) {
  if (!finite(value)) return '—';
  const whole = Math.floor(value), part = Math.round((value - whole) * 100);
  const fraction = ({25:'¼',50:'½',75:'¾'})[part];
  return fraction ? `${whole || ''}${fraction}` : number(value);
}
function fieldLabel(field) { return preferences.language === 'hi' ? field.hi : field.label; }
function currentOrder() { return state.orders.find(order => order.id === state.selectedOrderId) ?? null; }
function currentItem() { return state.draft ?? currentOrder(); }
function dateLabel(value, withYear = false) {
  if (!value) return t('noDue');
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+05:30` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(preferences.language === 'hi' ? 'hi-IN':'en-IN', {day:'numeric',month:'short',...(withYear ? {year:'numeric'} : {}),timeZone:'Asia/Kolkata'}).format(date);
}
function validSavedState(candidate) {
  if (!candidate || candidate.schemaVersion !== 1 || !Array.isArray(candidate.orders) || candidate.orders.length > 10000) return false;
  if (candidate.orders.some(order => !order || typeof order.id !== 'string' || typeof order.customer !== 'string' || !order.measurements || typeof order.measurements !== 'object' || !Array.isArray(order.versions))) return false;
  if (candidate.draft && (typeof candidate.draft.customer !== 'string' || !candidate.draft.measurements)) return false;
  return true;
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
      const saved = JSON.parse(savedRaw);
      if (!validSavedState(saved.state)) throw new Error('invalid-book');
      state = { ...createInitialState(), ...saved.state, pendingConfirmation:false };
      preferences = { ...preferences, ...saved.preferences };
      if (!['en','hi'].includes(preferences.language)) preferences.language = 'en';
      if (!['en-IN','hi-IN'].includes(preferences.speechLanguage)) preferences.speechLanguage = 'en-IN';
      practiceBook = Boolean(saved.practiceBook || state.demo);
      latestSource = typeof saved.lastInputSource === 'string' ? saved.lastInputSource : state.audit?.at(-1)?.source || '';
      if (state.draft) customFeedback = 'recoveredDraft';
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
    localStorage.setItem(STORAGE_KEY,JSON.stringify({state,preferences,practiceBook,lastInputSource:latestSource,updatedAt:new Date().toISOString()}));
    return true;
  } catch {
    persistentStorage = false;
    storageProblem = 'storageWarning';
    return false;
  }
}

function makeMeasurementRows() {
  $('measurement-rows').replaceChildren(...FIELDS.map((field,index) => {
    const input = element('input',{id:`value-${field.key}`,type:'text',inputmode:'decimal',autocomplete:'off',maxlength:'8',placeholder:'—','aria-label':`${field.label} in inches`,disabled:true});
    input.addEventListener('change', () => {
      const value = input.value.trim();
      if (!value) { render(); return; }
      runCommand(`${field.key} ${value}`, 'controls');
    });
    input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); input.blur(); } });
    return element('div',{class:'measurement-row',id:`row-${field.key}`},[
      element('div',{class:'measurement-label'},[element('div',{},[element('strong',{id:`label-${field.key}`,text:field.label}),element('small',{id:`translation-${field.key}`,text:field.hi})])]),
      element('div',{class:'measurement-value'},[input]),
      element('div',{class:'measurement-change',id:`change-${field.key}`,text:'—'})
    ]);
  }));
}
function translateInterface() {
  document.documentElement.lang = preferences.language === 'hi' ? 'hi' : 'en';
  document.body.dataset.language = preferences.language;
  document.querySelectorAll('[data-i18n]').forEach(node => { node.innerHTML = t(node.dataset.i18n); });
  $('lang-en').classList.toggle('active',preferences.language === 'en');
  $('lang-hi').classList.toggle('active',preferences.language === 'hi');
  $('lang-en').setAttribute('aria-pressed',String(preferences.language === 'en'));
  $('lang-hi').setAttribute('aria-pressed',String(preferences.language === 'hi'));
  $('customer-input').placeholder = t('namePlaceholder');
  $('command-input').placeholder = t('commandPlaceholder');
  $('speech-language').value = preferences.speechLanguage;
  $('auto-readback').checked = Boolean(preferences.autoReadback);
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
function readbackHindi() {
  const item = currentItem();
  if (!item) return 'पहले बोलें, मीरा का नया कुर्ता।';
  const fields = FIELDS.map(field => `${field.hi} ${finite(item.measurements[field.key]) ? number(item.measurements[field.key]) : 'अभी नहीं रखा'}`).join(', ');
  return `${item.customer || 'ग्राहक का नाम बाकी'}, कुर्ता। ${fields}। सभी नाप इंच में।${item.dueDate ? ` देने की तारीख ${dateLabel(item.dueDate,true)}।` : ''}`;
}
function localizedProblem(problem) {
  if (preferences.language !== 'hi') return problem;
  const translations = {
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
function feedbackMessage() {
  if (customFeedback) return strings.en[customFeedback] ? t(customFeedback) : customFeedback;
  if (!persistentStorage && state.lastIntent === 'confirm') return preferences.language === 'hi' ? 'नाप की पुष्टि हुई, लेकिन ब्राउज़र उसे सेव नहीं कर पाया। जाने से पहले बैकअप डाउनलोड करें।' : 'Fitting confirmed, but the browser could not save it. Download a backup before leaving.';
  if (preferences.language !== 'hi') return state.lastIntent === 'idle' ? t('emptyPrompt') : state.message;
  const item = currentItem();
  if (state.needsClarification?.length) return localizedProblem(state.needsClarification[0]);
  if (state.pendingConfirmation) return `${readbackHindi()} सही हो तो “पक्का” बोलें।`;
  if (state.lastIntent === 'readback' || state.lastIntent === 'open') return readbackHindi();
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
function render() {
  const item = currentItem();
  const draft = state.draft;
  const order = currentOrder();
  const isSaved = !draft && Boolean(order);
  const status = $('sheet-status');
  status.textContent = t(state.pendingConfirmation ? 'reviewed' : draft ? 'pending' : isSaved ? 'saved':'newFitting');
  status.className = `sheet-status ${state.pendingConfirmation || draft ? 'pending' : isSaved ? 'saved':''}`;
  $('sheet-heading').textContent = item?.customer || t('yourNextFitting');
  $('customer-form').hidden = Boolean(item?.customer);
  $('fitting-meta').hidden = !item;
  $('garment-label').textContent = t('garmentLabel');
  $('revision-label').textContent = draft ? `${t('draft')}${draft.baseVersion ? ` · v${draft.baseVersion + 1}`:''}` : order ? `${order.id} · v${order.version}` : '';
  $('due-row').hidden = !item;
  if (document.activeElement !== $('due-date')) $('due-date').value = item?.dueDate || '';
  $('due-date').disabled = !draft;
  for (const field of FIELDS) {
    const value = item?.measurements[field.key];
    const input = $(`value-${field.key}`);
    if (document.activeElement !== input) input.value = finite(value) ? number(value) : '';
    input.disabled = !draft;
    const change = lastChanges[field.key];
    $(`row-${field.key}`).classList.toggle('changed',Boolean(change && draft));
    const target = $(`change-${field.key}`);
    if (change && draft) {
      target.replaceChildren(element('span',{class:'change-values',text:`${displayNumber(change.from)} → ${displayNumber(change.to)}`}),element('span',{class:'change-kind',text:finite(change.from) ? (change.to > change.from ? '+' : '') + number(change.to-change.from) + '″' : t('newValue')}));
    } else if (finite(value)) {
      target.replaceChildren(element('span',{class:'check-mark',text:isSaved ? '✓' : '·'}),element('span',{class:'change-kind',text:isSaved ? t('saved').toLowerCase() : t('unchanged')}));
    } else target.textContent = '—';
  }
  $('undo-button').disabled = !state.undoStack?.length;
  $('review-button').disabled = !item;
  $('confirm-button').hidden = isSaved;
  $('confirm-button').disabled = !draft || crossTabConflict;
  $('confirm-button').firstElementChild.textContent = t(state.pendingConfirmation ? 'confirm':'saveSlip');
  $('edit-button').hidden = !isSaved;
  $('save-hint').textContent = t(state.pendingConfirmation ? 'reviewHint' : isSaved ? 'savedHint':'saveHint');
  $('feedback-message').textContent = feedbackMessage();
  const feedback = $('fit-feedback');
  feedback.className = `fit-feedback${state.needsClarification?.length ? ' error-feedback' : state.pendingConfirmation ? ' review-ready' : state.lastIntent === 'confirm' ? ' saved-feedback' : ''}`;
  const reasons = state.needsClarification?.slice(1) || [];
  $('clarification-list').hidden = !reasons.length;
  $('clarification-list').replaceChildren(...reasons.map(reason=>element('li',{text:localizedProblem(reason)})));
  $('last-transcript').textContent = state.lastTranscript || t('transcriptPlaceholder');
  $('last-transcript').classList.toggle('empty-transcript',!state.lastTranscript);
  $('transcript-source').hidden = !latestSource || !state.lastTranscript;
  $('transcript-source').textContent = sourceLabel(latestSource);
  renderOrders();
  renderStorage();
  renderSpeech();
}
function sourceLabel(source) {
  if (source === 'voice') return t('voiceSource');
  if (source === 'text') return t('textSource');
  if (source === 'example') return t('exampleSource');
  if (source === 'fictional-demo') return t('practiceSource');
  return t('buttonSource');
}
function renderOrders() {
  $('book-empty').hidden = state.orders.length > 0;
  $('order-count').textContent = state.orders.length ? `${state.orders.length} ${t(state.orders.length===1 ? 'slip':'slips')}` : '';
  $('practice-button').hidden = state.orders.length > 0 || Boolean(state.draft);
  const sorted = [...state.orders].sort((a,b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  $('order-list').replaceChildren(...sorted.map(order => {
    const select = element('button',{class:'order-select',type:'button','aria-label':`${order.customer}, ${order.id}, ${t('version')} ${order.version}`},[
      element('div',{class:'order-card-heading'},[element('span',{class:'order-id',text:order.id}),element('span',{class:'version-badge',text:`v${order.version}`})]),
      element('h3',{text:order.customer}),
      element('div',{class:'order-meta'},[element('span',{text:preferences.language==='hi'?'कुर्ता · 5 नाप':'Kurta · 5 measurements'}),element('span',{text:order.dueDate ? `${t('due')} ${dateLabel(order.dueDate)}` : t('noDue')})])
    ]);
    select.addEventListener('click',()=>{ runCommand(`show order ${order.id}`,'controls'); $('fitting-workspace').scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'start'}); });
    const details = element('button',{type:'button',text:t('viewSlip')});
    details.addEventListener('click',()=>openOrderDialog(order.id));
    return element('article',{class:`order-card${state.selectedOrderId===order.id?' is-selected':''}`},[
      select,
      element('div',{class:'order-card-footer'},[element('span',{class:practiceBook||order.demo?'practice-tag':'',text:practiceBook||order.demo ? t('sample') : t(order.status==='ready'?'ready':'inWork')}),details])
    ]);
  }));
}
function reduceMotion() { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
function showToast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(()=>{ $('toast').hidden = true; },4200);
}

function runCommand(text,source='text',{speak=false}={}) {
  const command = String(text || '').trim();
  if (!command) return false;
  if (crossTabConflict) { customFeedback='crossTab'; render(); return false; }
  customFeedback='';
  if (/^(stop listening|stop voice|stop session|माइक बंद|सुनना बंद|बस|रुको)$/i.test(command)) {
    stopVoice();
    return true;
  }
  const before = copy(currentItem()?.measurements || {});
  try {
    state = processCommand(state,command,{now:new Date(),source});
    latestSource = source;
    lastChanges={};
    const after=currentItem()?.measurements || {};
    if (!state.needsClarification?.length) for (const field of FIELDS) {
      if (finite(after[field.key]) && after[field.key] !== before[field.key]) lastChanges[field.key]={from:before[field.key],to:after[field.key]};
    }
    if (state.lastIntent==='edit' || state.lastIntent==='open' || state.lastIntent==='discard') lastChanges={};
    persist();
    render();
    if (state.lastIntent==='list') $('order-book-title').scrollIntoView({behavior:reduceMotion()?'auto':'smooth',block:'center'});
    if ((source==='voice' && preferences.autoReadback) || speak) say(feedbackMessage());
    return !state.needsClarification?.length;
  } catch (error) {
    console.error('Naap could not process a command.',error);
    customFeedback='genericError';
    render();
    if (source==='voice' && preferences.autoReadback) say(t('genericError'));
    return false;
  }
}

function renderSpeech() {
  const active=sessionWanted;
  $('mic-button').classList.toggle('is-active',active);
  $('mic-button').classList.toggle('is-speaking',speaking);
  $('mic-button').setAttribute('aria-pressed',String(active));
  $('mic-button').disabled = !hasRecognition;
  $('mic-label').textContent = t(!hasRecognition?'voiceUnavailable':active?'stopSession':'startSession');
  $('mic-detail').textContent = t(!hasRecognition?'useText':speaking?'replyDetail':active?'stopDetail':'micDetail');
  const labelKey = !hasRecognition ? 'unsupported' : speechStatus==='listening'?'listening':speechStatus==='starting'?'starting':speechStatus==='speaking'?'speaking':speechStatus==='restarting'?'restarting':'micReady';
  $('mic-status').textContent=t(labelKey);
  $('mic-state-dot').className=`mic-state-dot ${voiceErrorKey?'error':speechStatus==='listening'?'listening':speaking?'speaking':''}`;
  $('voice-error').hidden=!voiceErrorKey;
  if(voiceErrorKey) $('voice-error').textContent=t(voiceErrorKey);
}
function restartListening(delay=350) {
  clearTimeout(restartTimer);
  if (!sessionWanted || speaking || !hasRecognition) return;
  speechStatus='restarting';
  renderSpeech();
  restartTimer=setTimeout(()=>{ if(sessionWanted && !speaking && !listening && !starting) beginListening(); },delay);
}
function beginListening() {
  if(!hasRecognition || !sessionWanted || speaking || listening || starting) return;
  voiceErrorKey='';
  starting=true;
  speechStatus='starting';
  renderSpeech();
  const instance=new SpeechRecognition();
  recognition=instance;
  instance.lang=preferences.speechLanguage;
  instance.continuous=true;
  instance.interimResults=true;
  instance.maxAlternatives=1;
  instance.onstart=()=>{
    if(instance!==recognition || !sessionWanted || speaking){try{instance.abort();}catch{}return;}
    starting=false;listening=true;speechStatus='listening';renderSpeech();
  };
  instance.onresult=event=>{
    if(instance!==recognition || !sessionWanted || speaking) return;
    let interim='',final='';
    for(let i=event.resultIndex;i<event.results.length;i++) {
      const result=event.results[i];
      if(result.isFinal) final+=`${result[0].transcript} `;
      else interim+=`${result[0].transcript} `;
    }
    $('interim-transcript').textContent=interim.trim();
    $('interim-transcript').hidden=!interim.trim();
    final=final.trim();
    if(!final) return;
    const now=Date.now();
    // A recognizer restart can repeat its last final result. Relative changes
    // must never be applied twice merely because the provider repeats it.
    if(final.toLowerCase()===lastSpeech.text && now-lastSpeech.at<1600) return;
    lastSpeech={text:final.toLowerCase(),at:now};
    silenceRestarts=0;
    $('interim-transcript').hidden=true;
    runCommand(final,'voice');
  };
  instance.onerror=event=>{
    if(instance!==recognition || event.error==='aborted' || speaking) return;
    starting=false;listening=false;
    if(event.error==='no-speech' && sessionWanted && silenceRestarts<1) {silenceRestarts++;return;}
    const errors={'not-allowed':'micBlocked','service-not-allowed':'micBlocked','audio-capture':'micMissing','network':'micNetwork','no-speech':'micSilent','language-not-supported':'micLanguage'};
    voiceErrorKey=errors[event.error] || 'micService';
    sessionWanted=false;speechStatus='idle';
    $('command-details').open=true;
    renderSpeech();
  };
  instance.onend=()=>{
    if(instance!==recognition) return;
    listening=false;starting=false;
    if(sessionWanted && !speaking) restartListening();
    else if(!speaking) {speechStatus='idle';renderSpeech();}
  };
  try{instance.start();}catch{
    starting=false;sessionWanted=false;speechStatus='idle';voiceErrorKey='micService';$('command-details').open=true;renderSpeech();
  }
}
function stopVoice({cancelSpeech=true}={}) {
  sessionWanted=false;listening=false;starting=false;
  clearTimeout(restartTimer);
  try{recognition?.abort();}catch{}
  recognition=null;
  if(cancelSpeech){
    speechEpoch++;clearTimeout(speechTimer);speaking=false;
    if(hasSynthesis) speechSynthesis.cancel();
  }
  speechStatus=speaking?'speaking':'idle';
  $('interim-transcript').hidden=true;
  renderSpeech();
}
function say(text) {
  if(!text) return;
  if(!hasSynthesis){showToast(t('speechMissing'));return;}
  speechEpoch++;
  const epoch=speechEpoch;
  clearTimeout(restartTimer);clearTimeout(speechTimer);
  speaking=true;speechStatus='speaking';
  try{recognition?.abort();}catch{}
  recognition=null;listening=false;starting=false;
  speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=preferences.language==='hi'?'hi-IN':'en-IN';
  utterance.rate=preferences.language==='hi'?.88:.94;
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
    if(sessionWanted) restartListening(700);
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
  const dialog=$('details-dialog');
  $('dialog-eyebrow').textContent=eyebrow || 'NAAP / नाप';
  const content=$('dialog-content');
  content.replaceChildren(element('h2',{class:'dialog-title',text:title}));
  if(typeof body==='string') content.append(element('p',{class:'confirmation-copy',text:body}));
  else if(body) content.append(body);
  if(actions.length) content.append(element('div',{class:'dialog-actions'},actions.map(action=>{
    const button=element('button',{type:'button',class:`button ${action.primary?'button-green':'button-outline'}`,text:action.label});
    button.addEventListener('click',action.action);
    return button;
  })));
  if(!dialog.open) dialog.showModal();
}
function closeDialog(){ $('details-dialog').close(); }
function requestNewFitting() {
  const begin=()=>{
    if(state.draft) runCommand('discard draft','controls');
    runCommand('new kurta','controls');
    closeDialog();
    $('customer-input').focus();
  };
  if(state.draft) openDialog(t('newConfirmTitle'),t('newConfirmText'),{actions:[{label:t('keepDraft'),action:closeDialog},{label:t('discardAndNew'),primary:true,action:begin}]});
  else begin();
}
function openOrderDialog(id) {
  const order=state.orders.find(o=>o.id===id);
  if(!order) return;
  const body=element('div');
  body.append(element('p',{class:'dialog-subtitle',text:`${order.id} · ${preferences.language==='hi'?'कुर्ता':'Kurta'} · ${t('version')} ${order.version}${order.dueDate?` · ${t('due')} ${dateLabel(order.dueDate,true)}`:''}${practiceBook||order.demo?` · ${t('sample')}`:''}`}));
  const table=element('table',{class:'slip-table'},[
    element('thead',{},[element('tr',{},[element('th',{text:t('measurement')}),element('th',{text:t('inches')})])]),
    element('tbody',{},FIELDS.map(field=>element('tr',{},[element('td',{text:fieldLabel(field)}),element('td',{text:displayNumber(order.measurements[field.key])})])))
  ]);
  body.append(table);
  if(order.notes) body.append(element('p',{class:'slip-note',text:order.notes}));
  body.append(element('h3',{class:'history-heading',text:t('history')}));
  const versions=Array.isArray(order.versions)?[...order.versions].reverse():[];
  versions.forEach((version,index)=>{
    const previous=versions[index+1];
    const changes=previous?FIELDS.filter(f=>previous.measurements?.[f.key]!==version.measurements?.[f.key]).map(f=>`${fieldLabel(f)} ${displayNumber(previous.measurements?.[f.key])} → ${displayNumber(version.measurements?.[f.key])}`).join(' · '):t('created');
    body.append(element('div',{class:'history-item'},[
      element('div',{class:'history-top'},[element('strong',{text:`${t('version')} ${version.version}${index===0?` · ${t('latest')}`:''}`}),element('span',{text:dateLabel(version.confirmedAt||order.createdAt,true)})]),
      element('p',{class:'history-values',text:FIELDS.map(f=>`${fieldLabel(f)} ${displayNumber(version.measurements?.[f.key])}″`).join(' · ')}),
      element('p',{class:'history-change',text:changes})
    ]));
  });
  const actions=[{label:t('close'),action:closeDialog},{label:t('print'),primary:true,action:()=>printSlip(order)}];
  openDialog(order.customer,body,{eyebrow:`NAAP / ${t('slip').toUpperCase()}`,actions});
}
function printSlip(order) {
  const target=$('print-slip');
  const rows=FIELDS.map(field=>`<tr><td>${escapeHtml(fieldLabel(field))}</td><td>${escapeHtml(displayNumber(order.measurements[field.key]))}″</td></tr>`).join('');
  target.innerHTML=`<h1>naap.</h1><p class="print-meta">${escapeHtml(t('brandCaption'))} · ${escapeHtml(order.id)} · ${escapeHtml(t('version'))} ${order.version}</p><h2>${escapeHtml(order.customer)}</h2><p>${preferences.language==='hi'?'कुर्ता':'Kurta'}${order.dueDate?` · ${escapeHtml(t('due'))} ${escapeHtml(dateLabel(order.dueDate,true))}`:''}</p>${practiceBook||order.demo?`<p><strong>${escapeHtml(t('practiceNotice'))}</strong></p>`:''}<table><thead><tr><th>${escapeHtml(t('measurement'))}</th><th>${escapeHtml(t('inches'))}</th></tr></thead><tbody>${rows}</tbody></table>${order.notes?`<p>${escapeHtml(order.notes)}</p>`:''}<footer>${escapeHtml(t('previousKept'))}<br>${escapeHtml(dateLabel(order.updatedAt,true))} · ${escapeHtml(t('unitNote'))}</footer>`;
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
function loadPractice() {
  if(state.orders.length || state.draft){showToast(t('practiceOnlyEmpty'));return;}
  stopVoice();
  state=seedDemoState(new Date());practiceBook=true;latestSource='fictional-demo';lastChanges={};customFeedback='';
  persist();render();showToast(t('practiceToast'));
}
function clearPractice() {
  openDialog(t('clearPracticeTitle'),t('clearPracticeText'),{actions:[
    {label:t('backup'),action:downloadBackup},
    {label:t('cancel'),action:closeDialog},
    {label:t('clearPracticeAction'),primary:true,action:()=>{
      stopVoice();state=createInitialState();practiceBook=false;lastChanges={};customFeedback='';latestSource='';persist();closeDialog();render();showToast(t('emptyToast'));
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
  preferences.speechLanguage=language==='hi'?'hi-IN':'en-IN';
  stopVoice();
  translateInterface();persist();render();
}

loadBook();
makeMeasurementRows();
translateInterface();
render();
if(!hasRecognition) $('command-details').open=true;

$('lang-en').addEventListener('click',()=>changeLanguage('en'));
$('lang-hi').addEventListener('click',()=>changeLanguage('hi'));
$('speech-language').addEventListener('change',event=>{stopVoice();preferences.speechLanguage=event.target.value;persist();renderSpeech();});
$('auto-readback').addEventListener('change',event=>{
  preferences.autoReadback=event.target.checked;persist();
  if(!preferences.autoReadback && speaking){
    speechEpoch++;clearTimeout(speechTimer);speaking=false;if(hasSynthesis)speechSynthesis.cancel();
    if(sessionWanted)restartListening(700);else{speechStatus='idle';renderSpeech();}
  }
});
$('mic-button').addEventListener('click',()=>{
  if(sessionWanted){stopVoice();return;}
  sessionWanted=true;silenceRestarts=0;voiceErrorKey='';
  if(hasSynthesis){speechEpoch++;speechSynthesis.cancel();speaking=false;clearTimeout(speechTimer);}
  beginListening();
});
$('command-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(runCommand($('command-input').value,'text')) $('command-input').value='';
});
$('command-input').addEventListener('keydown',event=>{if(event.key==='Enter' && (event.ctrlKey||event.metaKey)){event.preventDefault();$('command-form').requestSubmit();}});
$('customer-form').addEventListener('submit',event=>{
  event.preventDefault();const name=$('customer-input').value.trim();
  if(!name)return;
  if(runCommand(state.draft && !state.draft.customer ? `customer ${name}` : `new kurta for ${name}`,'controls')){$('customer-input').value='';$('value-length').focus();}
});
$('new-fitting-button').addEventListener('click',requestNewFitting);
$('undo-button').addEventListener('click',()=>runCommand('undo','controls'));
$('review-button').addEventListener('click',()=>runCommand('read back','controls',{speak:true}));
$('confirm-button').addEventListener('click',()=>runCommand('confirm','controls',{speak:!state.pendingConfirmation}));
$('edit-button').addEventListener('click',()=>{const order=currentOrder();if(order)runCommand(`edit order ${order.id}`,'controls');});
$('due-date').addEventListener('change',event=>{if(event.target.value)runCommand(`due ${event.target.value}`,'controls');else{showToast(t('dateCleared'));render();}});
$('backup-button').addEventListener('click',downloadBackup);
$('practice-button').addEventListener('click',loadPractice);
$('clear-practice').addEventListener('click',clearPractice);
$('about-button').addEventListener('click',openAbout);
$('dialog-close').addEventListener('click',closeDialog);
$('details-dialog').addEventListener('click',event=>{if(event.target===$('details-dialog')){const rect=event.target.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&sessionWanted){stopVoice();showToast(t('sessionPaused'));}});
window.addEventListener('pagehide',()=>{stopVoice();persist();});
window.addEventListener('storage',event=>{
  if(event.key===STORAGE_KEY && event.newValue!==event.oldValue){crossTabConflict=true;stopVoice();renderStorage();render();}
});
window.addEventListener('offline',()=>showToast(t('offline')));
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1')) {
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
