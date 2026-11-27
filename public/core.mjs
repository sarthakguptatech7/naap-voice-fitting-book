/** Naap's bounded command engine. All measurements are in inches. */
export const FIELDS = Object.freeze([
  { key: 'length', label: 'Length', hi: 'लंबाई' },
  { key: 'chest', label: 'Chest', hi: 'सीना' },
  { key: 'waist', label: 'Waist', hi: 'कमर' },
  { key: 'shoulder', label: 'Shoulder', hi: 'कंधा' },
  { key: 'sleeve', label: 'Sleeve', hi: 'आस्तीन' },
]);

const ALIASES = {
  length: ['length', 'lambai', 'lambaai', 'लंबाई', 'लम्बाई', 'लंबाइ', 'लेंथ'],
  chest: ['chest', 'seena', 'sina', 'सीना', 'छाती', 'चेस्ट'],
  waist: ['waist', 'kamar', 'कमर', 'वेस्ट'],
  shoulder: ['shoulder', 'shoulders', 'kandha', 'kandhe', 'कंधा', 'कंधे', 'कन्धा', 'शोल्डर'],
  sleeve: ['sleeve', 'sleeves', 'aasteen', 'asteen', 'baju', 'bazu', 'आस्तीन', 'आस्तिन', 'बाजू', 'बांह'],
  dueDate: ['due date', 'delivery date', 'due', 'delivery', 'डिलीवरी तारीख', 'डिलीवरी', 'तारीख'],
};

const HINDI_NUMBERS = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पांच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे', 'सौ',
];

const ROMAN_NUMBERS = [
  'shunya', 'ek', 'do', 'teen', 'char', 'paanch', 'chhe', 'saat', 'aath', 'nau',
  'das', 'gyarah', 'barah', 'terah', 'chaudah', 'pandrah', 'solah', 'satrah', 'atharah', 'unnis',
  'bees', 'ikkis', 'baais', 'teis', 'chaubis', 'pachis', 'chhabbis', 'sattais', 'atthais', 'untis',
  'tees', 'ikattis', 'battis', 'taintis', 'chauntis', 'paintis', 'chhattis', 'saintis', 'adtis', 'untalis',
  'chalis', 'iktalis', 'bayalis', 'taintalis', 'chavalis', 'paintalis', 'chhiyalis', 'saintalis', 'adtalis', 'unchas',
  'pachas', 'ikyavan', 'bavan', 'tirpan', 'chauvan', 'pachpan', 'chhappan', 'sattavan', 'atthavan', 'unsath',
  'saath', 'iksath', 'basath', 'tirsath', 'chaunsath', 'painsath', 'chhiyasath', 'sadsath', 'adsath', 'unhattar',
  'sattar', 'ikhattar', 'bahattar', 'tihattar', 'chauhattar', 'pachhattar', 'chhihattar', 'sathattar', 'athhattar', 'unasi',
  'assi', 'ikyasi', 'bayasi', 'tirasi', 'chaurasi', 'pachasi', 'chhiyasi', 'sattasi', 'atthasi', 'navasi',
  'nabbe', 'ikyanve', 'banve', 'tiranve', 'chauranve', 'pachanve', 'chhiyanve', 'sattanve', 'atthanve', 'ninyanve', 'sau',
];

const ENGLISH_SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const ENGLISH_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const NUMBER_WORDS = new Map();
HINDI_NUMBERS.forEach((word, n) => NUMBER_WORDS.set(word.normalize('NFC'), n));
ROMAN_NUMBERS.forEach((word, n) => NUMBER_WORDS.set(word, n));
ENGLISH_SMALL.forEach((word, n) => NUMBER_WORDS.set(word, n));
Object.entries(ENGLISH_TENS).forEach(([word, n]) => NUMBER_WORDS.set(word, n));
Object.entries({
  'पाँच': 5, 'छः': 6, 'छ': 6, 'पन्द्रह': 15, 'अठारह': 18, 'इक्किस': 21, 'बाइस': 22,
  'अठाईस': 28, 'अट्ठाइस': 28, 'इकत्तीस': 31, 'चौतीस': 34, 'चौंतीस': 34, 'अड़तीस': 38,
  'अड़तीस': 38, 'अड़तालीस': 48, 'अड़तालीस': 48, 'चौवन': 54, 'सड़सठ': 67, 'अड़सठ': 68,
  'ब्यासी': 82, 'अठासी': 88, 'chaar': 4, 'panch': 5, 'paanch': 5, 'che': 6, 'chhah': 6,
  'gyara': 11, 'bara': 12, 'pandrah': 15, 'athara': 18, 'unnees': 19, 'ikkis': 21, 'ikkees': 21,
  'bais': 22, 'baees': 22, 'baayiis': 22, 'teees': 23, 'teyis': 23, 'chaubees': 24,
  'pachees': 25, 'pachchees': 25, 'chabbis': 26, 'chhabbis': 26, 'sattaees': 27,
  'atthaees': 28, 'untees': 29, 'ikatees': 31, 'battees': 32, 'chautees': 34,
  'chauntis': 34, 'chauntees': 34, 'paintees': 35, 'chhattis': 36, 'chattis': 36,
  'chhatees': 36, 'saintees': 37, 'adtees': 38, 'adhtees': 38, 'adhtis': 38,
  'arthis': 38, 'artees': 38, 'untaalis': 39, 'chaalis': 40, 'iktaalis': 41,
  'bayaalis': 42, 'taintaalis': 43, 'chavaalis': 44, 'paintaalis': 45, 'pachaas': 50,
  'one hundred': 100, 'एक सौ': 100, 'ek sau': 100, 'hundred': 100,
}).forEach(([word, n]) => NUMBER_WORDS.set(word.normalize('NFC'), n));

const clone = value => JSON.parse(JSON.stringify(value));
const edgePunctuation = /^[\s,;:।!?]+|[\s,;:।!?]+$/g;
const trimClause = text => text.trim().replace(edgePunctuation, '').replace(/^\.(?!\d)/, '').replace(/\.$/, '').trim();

function normalize(text) {
  return String(text ?? '').normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[।;]/g, ',').replace(/\s+/g, ' ').trim();
}

function integerWords(text) {
  const value = trimClause(text).replace(/-/g, ' ').replace(/\s+/g, ' ');
  if (/^\d+$/.test(value)) return Number(value);
  if (NUMBER_WORDS.has(value)) return NUMBER_WORDS.get(value);
  const words = value.split(' ');
  if (words.length === 2 && ENGLISH_TENS[words[0]] && ENGLISH_SMALL.indexOf(words[1]) > 0 && ENGLISH_SMALL.indexOf(words[1]) < 10) {
    return ENGLISH_TENS[words[0]] + ENGLISH_SMALL.indexOf(words[1]);
  }
  return null;
}

/** Strict number parsing: unknown or ambiguous material returns null. */
export function parseNumber(input) {
  let text = normalize(input);
  text = text.replace(/(?<=\d)½/g, ' 1/2').replace(/(?<=\d)¼/g, ' 1/4').replace(/(?<=\d)¾/g, ' 3/4');
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
  if (/^\.\d+$/.test(text)) return Number(text);
  if (/^\d+\s+[13]\/[24]$/.test(text)) {
    const [whole, fraction] = text.split(/\s+/);
    const [n, d] = fraction.split('/').map(Number);
    return Number(whole) + n / d;
  }
  const fractions = { 'half': .5, 'a half': .5, 'one half': .5, 'आधा': .5, 'आधी': .5, 'aadha': .5, 'adha': .5, 'aadhi': .5, 'quarter': .25, 'a quarter': .25, 'one quarter': .25, 'चौथाई': .25, 'chauthai': .25, 'three quarters': .75, 'three quarter': .75, 'पौना': .75, 'pauna': .75, '1/2': .5, '1/4': .25, '3/4': .75, '½': .5, '¼': .25, '¾': .75, 'डेढ़': 1.5, 'डेढ़': 1.5, 'dedh': 1.5, 'ढाई': 2.5, 'dhai': 2.5 };
  if (Object.hasOwn(fractions, text)) return fractions[text];
  let match = text.match(/^(?:साढ़े|साढ़े|साढे|saadhe|sadhe|saade|sade)\s+(.+)$/u);
  if (match) { const base = integerWords(match[1]); return base === null ? null : base + .5; }
  match = text.match(/^(?:सवा|sawa|sava)\s+(.+)$/u);
  if (match) { const base = integerWords(match[1]); return base === null ? null : base + .25; }
  match = text.match(/^(?:पौने|paune|pauney)\s+(.+)$/u);
  if (match) { const base = integerWords(match[1]); return base === null || base < 1 ? null : base - .25; }
  match = text.match(/^(.+?)\s+(?:and|और)\s+(?:a\s+)?(half|quarter|three quarters|आधा|आधी|चौथाई)$/u);
  if (match) { const base = integerWords(match[1]); const fraction = fractions[match[2]]; return base === null ? null : base + fraction; }
  match = text.match(/^(.+?)\s+(?:point|decimal|दशमलव)\s+(.+)$/u);
  if (match) {
    const whole = integerWords(match[1]);
    if (whole === null) return null;
    let decimal = match[2];
    if (!/^\d{1,2}$/.test(decimal)) {
      const numeric = integerWords(decimal);
      if (numeric === null || numeric < 0 || numeric > 99) return null;
      decimal = String(numeric);
    }
    return Number(`${whole}.${decimal}`);
  }
  return integerWords(text);
}

export function createInitialState() {
  return {
    schemaVersion: 1, orders: [], draft: null, selectedOrderId: null, undoStack: [],
    lastTranscript: '', message: 'Start a kurta job. Say “new kurta for Ravi”.',
    needsClarification: [], pendingConfirmation: false, audit: [], lastIntent: 'idle',
  };
}

function blankDraft() {
  return { orderId: null, customer: '', garment: 'kurta', dueDate: '', measurements: {}, notes: '', baseVersion: 0 };
}

function nowDate(now) {
  const date = now instanceof Date ? new Date(now) : new Date(now ?? Date.now());
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function indiaDay(now) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const value = type => parts.find(p => p.type === type).value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function dateOffset(date, days) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

const MONTHS = {
  january: 1, jan: 1, जनवरी: 1, janvari: 1, february: 2, feb: 2, फरवरी: 2, फ़रवरी: 2,
  march: 3, mar: 3, मार्च: 3, april: 4, apr: 4, अप्रैल: 4, may: 5, मई: 5,
  june: 6, jun: 6, जून: 6, july: 7, jul: 7, जुलाई: 7, august: 8, aug: 8, अगस्त: 8,
  september: 9, sep: 9, sept: 9, सितंबर: 9, सितम्बर: 9, october: 10, oct: 10, अक्टूबर: 10,
  november: 11, nov: 11, नवंबर: 11, नवम्बर: 11, navambar: 11, december: 12, dec: 12, दिसंबर: 12, दिसम्बर: 12,
};

function validDate(year, month, day) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseDate(raw, now) {
  const text = trimClause(raw).replace(/^(?:is|on|by|for|को|है)\s+/u, '').replace(/\s+(?:तक|को|है)$/u, '');
  if (/^(?:today|आज|aaj)$/u.test(text)) return { value: indiaDay(now) };
  if (/^(?:tomorrow|आने वाला कल)$/u.test(text)) return { value: dateOffset(indiaDay(now), 1) };
  if (/^(?:kal|कल|parson|परसों)$/u.test(text)) return { error: '“Kal/parson” can name different days. Say the exact date, for example “due 30 November 2026”.' };
  if (/^(?:none|clear|remove|नहीं|हटाओ)$/u.test(text)) return { value: '' };
  let match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const value = validDate(Number(match[1]), Number(match[2]), Number(match[3]));
    return value ? { value } : { error: 'That calendar date does not exist. Use YYYY-MM-DD or a named month with year.' };
  }
  const monthPattern = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
  match = text.match(new RegExp(`^(.+?)\\s+(${monthPattern})\\s+(\\d{4})$`, 'u'));
  if (match) {
    const dayText = match[1].replace(/(\d)(?:st|nd|rd|th)$/, '$1');
    const day = parseNumber(dayText);
    const value = validDate(Number(match[3]), MONTHS[match[2]], day);
    return value ? { value } : { error: 'That calendar date does not exist. Please state the day, month and four-digit year.' };
  }
  match = text.match(new RegExp(`^(${monthPattern})\\s+(.+?),?\\s+(\\d{4})$`, 'u'));
  if (match) {
    const day = parseNumber(match[2].replace(/(\d)(?:st|nd|rd|th)$/, '$1'));
    const value = validDate(Number(match[3]), MONTHS[match[1]], day);
    return value ? { value } : { error: 'That calendar date does not exist.' };
  }
  return { error: 'Please give an unambiguous date with its year: “due 30 November 2026” or “due 2026-11-30”.' };
}

function snapshot(state) {
  return clone({ orders: state.orders, draft: state.draft, selectedOrderId: state.selectedOrderId, pendingConfirmation: state.pendingConfirmation });
}

function remember(state) {
  state.undoStack = [...state.undoStack.slice(-19), snapshot(state)];
}

function log(state, action, detail, context) {
  state.audit = [...state.audit.slice(-99), { action, detail, at: context.now.toISOString(), source: context.source }];
  state.lastIntent = action;
}

function refuse(state, reasons) {
  state.needsClarification = Array.isArray(reasons) ? reasons : [reasons];
  state.message = state.needsClarification.join(' ');
  state.pendingConfirmation = false;
  state.lastIntent = 'clarify';
  return state;
}

function selected(state) {
  return state.orders.find(order => order.id === state.selectedOrderId) ?? null;
}

function draftFromOrder(order) {
  return { orderId: order.id, customer: order.customer, garment: order.garment, dueDate: order.dueDate, measurements: clone(order.measurements), notes: order.notes, baseVersion: order.version };
}

function missingFields(draft) {
  if (!draft) return ['Start a job first. Say “new kurta for Ravi”.'];
  const missing = [];
  if (!draft.customer) missing.push('customer name');
  for (const field of FIELDS) if (!Number.isFinite(draft.measurements[field.key])) missing.push(field.label.toLowerCase());
  return missing;
}

function prettyNumber(value) {
  return Number.isFinite(value) ? String(Number(value.toFixed(2))) : 'not set';
}

export function readback(state) {
  const item = state.draft ?? selected(state);
  if (!item) return 'No job is selected. Say “new kurta for Ravi”.';
  const measurements = FIELDS.map(f => `${f.label} ${prettyNumber(item.measurements[f.key])}`).join(', ');
  return `${item.customer || 'Customer not set'}, kurta. ${measurements}. All measurements in inches.${item.dueDate ? ` Due ${item.dueDate}.` : ' Due date not set.'}${item.notes ? ` Note: ${item.notes}.` : ''}`;
}

function validCustomer(raw) {
  const text = trimClause(raw).replace(/^(?:named|name is|का नाम|नाम)\s+/u, '');
  if (!text || text.length > 60 || !/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(text)) return null;
  if (/\b(?:order|kurta|new|please|customer|shirt|trouser|pants)\b/u.test(text) || /(?:कुर्ता|नया|ग्राहक)/u.test(text)) return null;
  return text.replace(/(^|[\s'-])([a-z])/g, (_, space, letter) => space + letter.toUpperCase());
}

function parseHead(raw) {
  const text = trimClause(raw);
  if (!text) return {};
  if (/^(?:please\s+)?(?:correct|change|update|set|make|बदलो|बदलें|सुधारो|ठीक करो)$/u.test(text)) return {};
  if (/^(?:increase|add|lengthen|बढ़ाओ|बढाओ|badhao)$/u.test(text)) return { delta: 1 };
  if (/^(?:decrease|reduce|subtract|shorten|घटाओ|ghatao)$/u.test(text)) return { delta: -1 };
  let match = text.match(/^(?:(?:start|create|make|add|शुरू करो)\s+)?(?:a\s+)?(?:new|naya|nayi|नया|नई|नयी)\s+(?:kurta(?:\s+order)?|order|job|कुर्ता|ऑर्डर|आर्डर)\s*(?:(?:for|customer|grahak|ग्राहक)\s+)?(.*)$/u);
  if (match) {
    const name = trimClause(match[1]);
    if (!name) return { newOrder: true, customer: '' };
    const customer = validCustomer(name);
    return customer ? { newOrder: true, customer } : { error: 'Please state only the customer name after “new kurta for”.' };
  }
  match = text.match(/^(.+?)\s+(?:ke liye|ka|ki|के लिए|का|की)\s+(?:(?:ek|एक)\s+)?(?:naya|nayi|नया|नई|नयी)\s+(?:kurta|कुर्ता|order|ऑर्डर|आर्डर)$/u);
  if (match) {
    const customer = validCustomer(match[1]);
    return customer ? { newOrder: true, customer } : { error: 'Please say a clear customer name.' };
  }
  match = text.match(/^(?:customer(?: name)?|name|grahak|ग्राहक|नाम)\s*(?:is|है|:)?\s+(.+)$/u);
  if (match) {
    const customer = validCustomer(match[1]);
    return customer ? { customer } : { error: 'Customer names can contain letters, spaces, apostrophes and hyphens; no numbers or instructions.' };
  }
  return { error: `I could not understand “${text}”. Try “new kurta for Ravi”, “chest 38.5”, “read back” or “show Ravi”.` };
}

function markers(text) {
  const lookup = new Map(Object.entries(ALIASES).flatMap(([key, values]) => values.map(value => [value, key])));
  const pattern = [...lookup.keys()].sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const regex = new RegExp(`(?<![\\p{L}\\p{N}])(${pattern})(?![\\p{L}\\p{N}])`, 'gu');
  return [...text.matchAll(regex)].map(match => ({ key: lookup.get(match[1]), index: match.index, end: match.index + match[0].length }));
}

function removeMeasurementGrammar(raw) {
  let text = trimClause(raw);
  text = text.replace(/\b(?:an|a)\s+inch(?:es)?\b/gu, ' ');
  text = text.replace(/\b(?:inches|inch)\b/gu, ' ').replace(/इंच/gu, ' ');
  text = text.replace(/^(?:(?:is|at|equals|to|by|of|it|the|measurement|ko|ka|ki|hai|है|को|का|की|में|से|करो|करें|रखो|रखें|कर|रख|बनाओ)\s+)+/u, '');
  text = text.replace(/(?:\s+(?:is|it|please|and|aur|और|kar|karo|karen|rakho|rakhen|hai|kardo|करो|करें|कर|रखो|रखें|है|कर दो|रख दो|चाहिए|हो))+$/u, '');
  return trimClause(text).replace(/\s+/g, ' ');
}

function parseMeasurement(raw, previous, globalDelta) {
  let text = trimClause(raw);
  if (/(?:\b(?:or|maybe|perhaps|about|around|approximately|approx)\b|(?:^|\s)(?:या|लगभग|शायद)(?:\s|$))/u.test(text)) return { error: 'The measurement is uncertain. Please give one exact value.' };
  if (/[<>]|\d\s*[-–]\s*\d/u.test(text)) return { error: 'Please give one exact measurement, not a range.' };
  // Hindi / Hinglish self-correction: the value following “nahi” replaces the rejected value.
  const corrected = text.match(/^(.+?)\s+(?:nahi|nahin|नहीं|नहि|no)\s*[, ]\s*(.+)$/u);
  if (corrected) {
    const discarded = parseNumber(removeMeasurementGrammar(corrected[1]));
    if (discarded === null) return { error: 'I could not identify the rejected measurement. Say the field and its final value.' };
    text = corrected[2].replace(/^(?:but|instead|बल्कि)\s+/u, '');
  } else if (/\b(?:not|nahi|nahin|no)\b|नहीं|नहि/u.test(text)) {
    return { error: 'That correction is ambiguous. Please say the field and its final value, for example “chest 38.5”.' };
  }
  const plus = /(?:\b(?:increase|add|plus|more|lengthen|longer|badhao|badhaao|zyada|jyada)\b|बढ़ाओ|बढाओ|बढ़ा दो|बढा दो|बढ़ाएं|बढ़ाएँ|जोड़ो|ज्यादा(?: करो)?|ज़्यादा(?: करो)?)/u.test(text);
  const minus = /(?:\b(?:decrease|reduce|subtract|minus|less|shorten|shorter|ghatao|kam(?: karo)?)\b|घटाओ|घटा दो|कम(?: करो| करें)?)/u.test(text);
  if ((plus && minus) || (globalDelta === 1 && minus) || (globalDelta === -1 && plus)) return { error: 'Increase and decrease were both mentioned. Please state one direction.' };
  const delta = plus ? 1 : minus ? -1 : globalDelta ?? 0;
  text = text.replace(/\b(?:increase|add|plus|more|lengthen|longer|badhao|badhaao|zyada|jyada|decrease|reduce|subtract|minus|less|shorten|shorter|ghatao|kam(?: karo)?)\b/gu, ' ')
    .replace(/बढ़ाओ|बढाओ|बढ़ा दो|बढा दो|बढ़ाएं|बढ़ाएँ|जोड़ो|ज्यादा(?: करो)?|ज़्यादा(?: करो)?|घटाओ|घटा दो|कम(?: करो| करें)?/gu, ' ');
  const value = parseNumber(removeMeasurementGrammar(text));
  if (value === null || !Number.isFinite(value)) return { error: `I could not read “${trimClause(raw)}” as one measurement. Nothing was changed.` };
  if (value < 0 || !Number.isInteger(value * 4)) return { error: 'Use whole, half or quarter inches, for example 22, 22.5 or 22.25.' };
  if (delta && !Number.isFinite(previous)) return { error: 'A relative change needs an existing measurement. Set its full value first.' };
  const result = delta ? previous + delta * value : value;
  if (result < 1 || result > 100) return { error: 'This prototype accepts measurements from 1 to 100 inches. Please check the value and unit.' };
  return { value: result, delta: !!delta };
}

function review(state) {
  const missing = missingFields(state.draft);
  if (missing.length) {
    state.pendingConfirmation = false;
    return refuse(state, [`Before saving, add: ${missing.join(', ')}.`]);
  }
  state.pendingConfirmation = true;
  state.needsClarification = [];
  state.message = `${readback(state)} Check these values, then say “confirm” to save.`;
  state.lastIntent = 'review';
  return state;
}

function commit(state, context) {
  const draft = state.draft;
  if (!draft) return refuse(state, 'There is no unconfirmed draft to save. Your confirmed jobs are unchanged.');
  if (!state.pendingConfirmation) return review(state);
  if (missingFields(draft).length) return review(state);
  const original = draft.orderId ? state.orders.find(order => order.id === draft.orderId) : null;
  if (draft.orderId && (!original || original.version !== draft.baseVersion)) {
    state.pendingConfirmation = false;
    return refuse(state, 'This job changed after the draft was opened. Reopen the current job before correcting it.');
  }
  const unchanged = original && original.customer === draft.customer && original.garment === draft.garment
    && original.dueDate === draft.dueDate && original.notes === draft.notes
    && FIELDS.every(field => original.measurements[field.key] === draft.measurements[field.key]);
  if (unchanged) {
    state.draft = null;
    state.pendingConfirmation = false;
    state.undoStack = [];
    state.selectedOrderId = original.id;
    state.message = `${original.id} already has these values. No duplicate version was created.`;
    state.lastIntent = 'unchanged';
    return state;
  }
  const identical = state.orders.find(order => order.id !== draft.orderId && order.status === 'open'
    && normalize(order.customer) === normalize(draft.customer) && order.garment === draft.garment
    && order.dueDate === draft.dueDate && order.notes === draft.notes
    && FIELDS.every(f => order.measurements[f.key] === draft.measurements[f.key]));
  if (identical) {
    state.pendingConfirmation = false;
    return refuse(state, `An identical open job already exists: ${identical.id}. Say “discard draft”, then “show order ${identical.id}” to open it.`);
  }
  const time = context.now.toISOString();
  const largest = state.orders.reduce((max, order) => Math.max(max, Number(order.id.replace(/^N/u, '')) || 0), 0);
  const id = original?.id ?? `N${String(largest + 1).padStart(3, '0')}`;
  const version = (original?.version ?? 0) + 1;
  const record = { customer: draft.customer, garment: 'kurta', dueDate: draft.dueDate, measurements: clone(draft.measurements), notes: draft.notes };
  const versionRecord = { ...clone(record), version, confirmedAt: time, source: context.source };
  const order = { ...record, id, status: original?.status ?? 'open', version, versions: [...(original?.versions ?? []), versionRecord], createdAt: original?.createdAt ?? time, updatedAt: time };
  state.orders = original ? state.orders.map(existing => existing.id === id ? order : existing) : [...state.orders, order];
  state.selectedOrderId = id;
  state.draft = null;
  state.pendingConfirmation = false;
  state.undoStack = [];
  state.needsClarification = [];
  state.message = `${id} · ${order.customer} confirmed as version ${version}. ${original ? `Version ${original.version} remains in the history.` : 'The job is saved in this browser.'}`;
  log(state, 'confirm', { orderId: id, version }, context);
  return state;
}

function findOrder(state, query) {
  let name = trimClause(query).replace(/^(?:order|job|ऑर्डर|आर्डर|काम)\s+/u, '').replace(/^(?:number|नंबर)\s+/u, '');
  name = name.replace(/\s+(?:ka|ki|के|का|की)\s+(?:kurta|order|job|कुर्ता|ऑर्डर)$/u, '').replace(/\s+(?:kurta|कुर्ता)$/u, '');
  const idMatch = name.match(/^#?(?:n\s*)?(\d+)$/u);
  if (idMatch) return state.orders.filter(order => Number(order.id.slice(1)) === Number(idMatch[1]));
  return state.orders.filter(order => normalize(order.customer) === name);
}

function openOrder(state, query, edit, context) {
  if (state.draft) return refuse(state, 'You have an unconfirmed draft. Save it or say “discard draft” before opening another job.');
  const matches = findOrder(state, query);
  if (!matches.length) return refuse(state, `No exact customer or job matched “${query}”. Use the customer name or a job number such as “show order N001”.`);
  if (matches.length > 1) return refuse(state, `${matches.length} jobs match. Please name the job number: ${matches.map(order => `${order.id}${order.dueDate ? ` due ${order.dueDate}` : ''}`).join('; ')}.`);
  const order = matches[0];
  state.selectedOrderId = order.id;
  state.pendingConfirmation = false;
  if (edit) {
    remember(state);
    state.draft = draftFromOrder(order);
    state.message = `Editing ${order.id}, draft for version ${order.version + 1}. The confirmed version is unchanged.`;
  } else {
    state.message = `${order.id}, version ${order.version}. ${readback(state)}`;
  }
  log(state, edit ? 'edit' : 'open', { orderId: order.id }, context);
  return state;
}

/** Process one finite command atomically. The input state is never mutated. */
export function processCommand(inputState, input, { now, source = 'text' } = {}) {
  const state = clone(inputState ?? createInitialState());
  const context = { now: nowDate(now), source: String(source).slice(0, 40) };
  const raw = String(input ?? '').trim();
  state.lastTranscript = raw.slice(0, 2000);
  state.needsClarification = [];
  const text = trimClause(normalize(raw));
  // Spoken short commands often acquire commas/full stops from a dictation engine.
  // Normalize punctuation only for these exact control phrases, never for numbers.
  const commandWords = text.replace(/[,;:.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return refuse(state, 'No words were received. Your job is unchanged.');
  if (raw.length > 2000) return refuse(state, 'That command is too long. Please give one short instruction.');
  if (/(?:\b(?:cm|centimetres?|centimeters?|centimetre|feet|foot|millimetres?|mm)\b|सेंटीमीटर|सेंटीमेटर|सेमी|फुट|फ़ुट)/u.test(text)) return refuse(state, 'Naap currently records inches only. Please convert and say the measurement explicitly in inches; nothing was changed.');

  if (/^(?:undo|undo last|undo last change|go back|वापस|पिछला बदलाव हटाओ|पिछला बदलाव वापस(?: करो)?|pichh?la badlav wapas(?: karo)?|wapas)$/u.test(commandWords)) {
    const previous = state.undoStack.at(-1);
    if (!previous) return refuse(state, 'There is no unconfirmed change to undo. Confirmed version history is preserved.');
    const remaining = state.undoStack.slice(0, -1);
    Object.assign(state, clone(previous), { undoStack: remaining, pendingConfirmation: false });
    state.message = 'Last unconfirmed change undone. Review the draft before saving.';
    log(state, 'undo', {}, context);
    return state;
  }
  if (/^(?:discard draft|cancel draft|draft hatao|ड्राफ्ट हटाओ|ड्राफ्ट रद्द करो)$/u.test(text)) {
    if (!state.draft) return refuse(state, 'There is no draft to discard.');
    remember(state);
    state.draft = null;
    state.pendingConfirmation = false;
    state.message = 'Unconfirmed draft discarded. Confirmed jobs are unchanged. Say “undo” to restore the draft.';
    log(state, 'discard', {}, context);
    return state;
  }
  if (/^(?:read back|readback|review|review draft|read it|read it back|read measurements|सुनाओ|नाप सुनाओ|पढ़ो|(?:नाप )?पढ़ ?कर सुनाओ|(?:naap |nap )?padh? ?kar sunao|naap sunao|sunao)$/u.test(commandWords)) {
    if (state.draft) return review(state);
    state.message = readback(state);
    state.lastIntent = 'readback';
    return state;
  }
  if (/^(?:confirm|confirm save|save|save order|save job|save it|save karo|save kar do|yes|yes save|(?:haan|han)(?: pakka| save karo| save kar do)?|(?:हाँ|हां)(?: पक्का| सेव करो| सेव कर दो)?|सेव करो|सेव कर दो|सेव|पक्का|सब ठीक है(?: सेव करो)?|sab theek hai(?: save karo)?|sahi hai(?: save karo)?)$/u.test(commandWords)) return commit(state, context);
  if (/^(?:show jobs|show orders|list jobs|list orders|all jobs|सभी काम|सभी ऑर्डर|सारे ऑर्डर|saare order|sab order|काम दिखाओ)$/u.test(text)) {
    state.message = state.orders.length ? `${state.orders.length} confirmed ${state.orders.length === 1 ? 'job' : 'jobs'}. ${state.orders.map(order => `${order.id}: ${order.customer}, ${order.status}${order.dueDate ? `, due ${order.dueDate}` : ''}`).join('. ')}` : 'No confirmed jobs yet.';
    state.lastIntent = 'list';
    return state;
  }
  let match = text.match(/^(?:show|find|open|retrieve|दिखाओ|खोलो|dikhao)\s+(.+)$/u);
  if (!match) match = text.match(/^(.+?)\s+(?:दिखाओ|dikhao|खोलो)$/u);
  if (match) return openOrder(state, match[1], false, context);
  match = text.match(/^(?:edit|edit measurements|change order|सुधारो)\s+(.+)$/u);
  if (match) return openOrder(state, match[1], true, context);
  if (/^(?:edit|edit selected|edit this|नाप बदलो)$/u.test(text)) {
    const order = selected(state);
    return order ? openOrder(state, order.id, true, context) : refuse(state, 'Open a confirmed job before editing it.');
  }
  if (/^(?:mark ready|ready|job ready|तैयार|तैयार है|तैयार करो|taiyar|taiyar hai)$/u.test(text)) {
    if (state.draft) return refuse(state, 'Review and save or discard the draft before marking a job ready.');
    const order = selected(state);
    if (!order) return refuse(state, 'Open the exact job before marking it ready.');
    if (order.status === 'ready') { state.message = `${order.id} is already marked ready.`; return state; }
    state.orders = state.orders.map(item => item.id === order.id ? { ...item, status: 'ready', updatedAt: context.now.toISOString() } : item);
    state.message = `${order.id} · ${order.customer} is marked ready. Measurement history is unchanged.`;
    log(state, 'ready', { orderId: order.id }, context);
    return state;
  }
  match = text.match(/^(?:note|notes|नोट)\s+(.+)$/u);
  if (match) {
    const target = state.draft ?? (selected(state) ? draftFromOrder(selected(state)) : null);
    if (!target) return refuse(state, 'Start or open a job before adding a note.');
    if (match[1].length > 300) return refuse(state, 'Keep the job note under 300 characters.');
    remember(state);
    state.draft = { ...target, notes: match[1] };
    state.pendingConfirmation = false;
    state.message = 'Note added to the draft. Review before saving.';
    log(state, 'draft', { fields: ['notes'] }, context);
    return state;
  }

  const found = markers(text);
  if (found.some(marker => marker.key === 'sleeve' || marker.key === 'shoulder')
    && /\b(?:left|right|baaya|daaya|baaye|daaye|baayan|daayan)\b|(?:^|\s)(?:बायाँ|बायां|बायें|बाएं|बायीं|बाईं|बाया|दायाँ|दायां|दायें|दाएं|दायीं|दाईं|दाया|दाहिना|दाहिनी)(?:\s|$)/u.test(text)) {
    return refuse(state, 'This kurta template has one sleeve and one shoulder value, not separate left/right measurements. Please state one shared value, or keep an asymmetry note; nothing was changed.');
  }
  const head = parseHead(found.length ? text.slice(0, found[0].index) : text);
  if (head.error) return refuse(state, head.error);
  if (!found.length && !head.newOrder && head.customer === undefined) return refuse(state, 'No supported action was found. Please say a field and an exact measurement.');
  if (head.newOrder && state.draft) return refuse(state, 'An unconfirmed draft is already open. Save it or say “discard draft” before starting another.');
  let candidate = head.newOrder ? blankDraft() : state.draft ? clone(state.draft) : selected(state) ? draftFromOrder(selected(state)) : null;
  if (!candidate) return refuse(state, 'Start a job first: “new kurta for Ravi”. No measurements were changed.');
  if (head.customer !== undefined) candidate.customer = head.customer;
  const problems = [];
  const updates = [];
  const seen = new Set();
  for (let i = 0; i < found.length; i += 1) {
    const marker = found[i];
    const clause = text.slice(marker.end, found[i + 1]?.index ?? text.length);
    if (seen.has(marker.key)) { problems.push(`You named ${marker.key === 'dueDate' ? 'the due date' : marker.key} more than once. Say its final value once.`); continue; }
    seen.add(marker.key);
    if (marker.key === 'dueDate') {
      const parsed = parseDate(clause, context.now);
      if (parsed.error) problems.push(parsed.error);
      else { candidate.dueDate = parsed.value; updates.push('due date'); }
    } else {
      const parsed = parseMeasurement(clause, candidate.measurements[marker.key], head.delta);
      if (parsed.error) problems.push(`${FIELDS.find(field => field.key === marker.key).label}: ${parsed.error}`);
      else { candidate.measurements[marker.key] = parsed.value; updates.push(marker.key); }
    }
  }
  if (problems.length) return refuse(state, problems);
  if (!head.newOrder && JSON.stringify(candidate) === JSON.stringify(state.draft)) {
    state.message = 'Those values already match the draft. Say “read back” to review them.';
    state.lastIntent = 'unchanged';
    return state;
  }
  remember(state);
  state.draft = candidate;
  if (head.newOrder) state.selectedOrderId = null;
  state.pendingConfirmation = false;
  const missing = missingFields(candidate);
  const change = updates.length ? `${updates.map(field => field === 'due date' ? `Due ${candidate.dueDate || 'not set'}` : `${field} ${prettyNumber(candidate.measurements[field])}`).join(' · ')}.` : '';
  state.message = `${head.newOrder ? `New kurta draft${candidate.customer ? ` for ${candidate.customer}` : ''}.` : `Draft updated${candidate.orderId ? ` for version ${candidate.baseVersion + 1}` : ''}.`} ${change} ${missing.length ? `Still needed: ${missing.join(', ')}.` : 'Say “read back”, then “confirm” to save.'}`.replace(/\s+/g, ' ').trim();
  log(state, 'draft', { fields: updates, newOrder: !!head.newOrder }, context);
  return state;
}

/** Explicitly requested fictional examples, never loaded silently. */
export function seedDemoState(now) {
  const time = nowDate(now);
  const stamp = time.toISOString();
  const today = indiaDay(time);
  const state = createInitialState();
  state.orders = [
    { id: 'N001', customer: 'Ravi', garment: 'kurta', dueDate: today, measurements: { length: 40, chest: 38, waist: 36, shoulder: 17, sleeve: 22.5 }, notes: 'Fictional sample — blue cotton', status: 'open', version: 1 },
    { id: 'N002', customer: 'Asha', garment: 'kurta', dueDate: dateOffset(today, 1), measurements: { length: 42, chest: 36, waist: 32, shoulder: 14.5, sleeve: 20.25 }, notes: 'Fictional sample — side pockets', status: 'ready', version: 1 },
  ].map(order => ({ ...order, demo: true, createdAt: stamp, updatedAt: stamp, versions: [{ customer: order.customer, garment: order.garment, dueDate: order.dueDate, measurements: clone(order.measurements), notes: order.notes, version: 1, confirmedAt: stamp, source: 'fictional-demo' }] }));
  state.message = 'Fictional sample jobs loaded. These are demonstration records, not real customers.';
  state.lastIntent = 'demo';
  state.demo = true;
  return state;
}
