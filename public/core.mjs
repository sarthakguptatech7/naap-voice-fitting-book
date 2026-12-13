/** Naap's bounded command engine. All measurements are in inches. */
import { validMobile } from './mobile.mjs';
import {
  fieldsFor, garmentLabel, garmentKey, garmentMentions, FIELD_ALIASES, ALL_FIELDS, validGarment, maxInches
} from './garments.mjs';

// Legacy kurta checks import FIELDS. New work always follows the active garment.
export const FIELDS = fieldsFor('kurta');
const garmentOf = value => typeof value === 'string' ? value : value?.garment ?? 'kurta';

const ALIASES = {
  ...FIELD_ALIASES,
  length: ['length', 'lambai', 'lambaai', 'lambayi', 'लंबाई', 'लम्बाई', 'लंबाइ', 'लम्बाइ', 'लेंथ', 'लेंग्थ', 'लैन्थ', 'लेंथ्'],
  chest: ['chest', 'seena', 'sina', 'seene', 'chhati', 'chaati', 'chhaati', 'सीना', 'सीने', 'छाती', 'चेस्ट', 'चैस्ट'],
  waist: ['waist', 'waistline', 'kamar', 'कमर', 'वेस्ट', 'वेस्टलाइन'],
  shoulder: ['shoulder', 'shoulders', 'shoulder width', 'width of shoulders', 'width of the shoulders',
    'kandha', 'kandhe', 'kandhaa', 'कंधा', 'कंधे', 'कन्धा', 'कन्धे', 'कंधों', 'शोल्डर', 'शोल्डर्स',
    'कंधे की चौड़ाई', 'कंधों की चौड़ाई', 'कंधे की चौडाई', 'कंधों की चौडाई', 'शोल्डर विड्थ',
    'kandhe ki chaudai', 'kandhe ki chaudayi', 'kandhe ki chaurai'],
  sleeve: ['sleeve', 'sleeves', 'aasteen', 'asteen', 'aastin', 'astin',
    'baju', 'baaju', 'bazu', 'baazu', 'आस्तीन', 'आस्तिन', 'आस्तीनों', 'बाजू', 'बाज़ू', 'बांह', 'बाँह', 'स्लीव', 'स्लीव्स'],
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
  'अडतीस': 38, 'अडतालीस': 48, 'सत्रा': 17, 'सतरह': 17, 'बाईश': 22, 'बत्तिस': 32,
  'चालिस': 40, 'छत्तिस': 36, 'सैंतिस': 37, 'चौवालीस': 44, 'चवालीस': 44, 'चौवालिस': 44,
  'chauvalis': 44, 'chauwalis': 44, 'chauwaalis': 44, 'chawalis': 44, 'chavaalis': 44,
  'chiyalis': 46, 'chhiyalis': 46, 'sola': 16,
  'satra': 17, 'chhatis': 36, 'attis': 38, 'adthis': 38,
  'one hundred': 100, 'एक सौ': 100, 'ek sau': 100, 'hundred': 100,
}).forEach(([word, n]) => NUMBER_WORDS.set(word.normalize('NFC'), n));

// Hindi recognition can spell English numbers in Devanagari. Translate
// number tokens only, never guess words in names, labels or job notes.
const ENGLISH_TRANSCRIPTS = new Map(Object.entries({
  'ज़ीरो':'zero', 'जीरो':'zero', 'वन':'one', 'टू':'two', 'थ्री':'three', 'फोर':'four', 'फ़ोर':'four',
  'फाइव':'five', 'फ़ाइव':'five', 'सिक्स':'six', 'सेवन':'seven', 'एट':'eight', 'नाइन':'nine',
  'टेन':'ten', 'इलेवन':'eleven', 'ट्वेल्व':'twelve', 'थर्टीन':'thirteen', 'फोर्टीन':'fourteen',
  'फिफ्टीन':'fifteen', 'सिक्सटीन':'sixteen', 'सिक्स्टीन':'sixteen', 'सेवेंटीन':'seventeen',
  'सेवनटीन':'seventeen', 'एटीन':'eighteen', 'नाइनटीन':'nineteen', 'ट्वेंटी':'twenty', 'ट्वेन्टी':'twenty',
  'थर्टी':'thirty', 'फोर्टी':'forty', 'फ़ोर्टी':'forty', 'फॉर्टी':'forty', 'फिफ्टी':'fifty',
  'सिक्स्टी':'sixty', 'सेवेंटी':'seventy', 'एटी':'eighty', 'नाइंटी':'ninety',
}).map(([word, value]) => [word.normalize('NFC'), value]));

const clone = value => JSON.parse(JSON.stringify(value));
const edgePunctuation = /^[\s,;:।!?]+|[\s,;:।!?]+$/g;
const trimClause = text => text.trim().replace(edgePunctuation, '').replace(/^\.(?!\d)/, '').replace(/\.$/, '').trim();

export function normalize(text) {
  return String(text ?? '').normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[।;]/g, ',').replace(/\s+/g, ' ').trim()
    // Only the garment slot in an explicit new order. A conversational
    // “sorry” between measurements must remain a correction cue.
    .replace(/^((?:please )?(?:new|न्यू|नई|नयी|nayi) )(?:sorry|sarry|सॉरी|सोरी)(?= (?:for|फॉर) [\p{L}])/u, '$1sari');
}

function integerWords(text) {
  const value = trimClause(text).replace(/-/g, ' ').replace(/\s+/g, ' ');
  if (/^\d+$/.test(value)) return Number(value);
  if (NUMBER_WORDS.has(value)) return NUMBER_WORDS.get(value);
  const hundreds = value.match(/^(one|two|three|four|एक|दो|तीन|चार|ek|do|teen|char|chaar|[1-4]) (?:hundred|सौ|sau)(?: (?:and )?(.+))?$/u);
  if (hundreds) {
    const rest = hundreds[2] ?? '0';
    if (/(?:hundred|सौ|sau)/u.test(rest)) return null;
    const remainder = integerWords(rest);
    return remainder === null || remainder >= 100 ? null : 100 * integerWords(hundreds[1]) + remainder;
  }
  const words = value.split(' ');
  if (words.length === 2 && ENGLISH_TENS[words[0]] && ENGLISH_SMALL.indexOf(words[1]) > 0 && ENGLISH_SMALL.indexOf(words[1]) < 10) {
    return ENGLISH_TENS[words[0]] + ENGLISH_SMALL.indexOf(words[1]);
  }
  return null;
}

/** Strict number parsing: unknown or ambiguous material returns null. */
export function parseNumber(input) {
  let text = normalize(input);
  if (/\.\d{3,}/u.test(text)) return null;
  text = text.replace(/[\p{L}\p{M}]+/gu, word => ENGLISH_TRANSCRIPTS.get(word) ?? word)
    .replace(/^(?:साड़े|साडे)(?=\s|\d)/u, 'साढ़े')
    .replace(/^(saadhe|sadhe|saade|sade|sawa|sava|paune)(?=\d)/u, '$1 ')
    .replace(/^(.+?)\s+(हाफ़?|half|aadha|आधा|आधी)$/u, (all, whole, suffix) =>
      integerWords(whole) > 1 ? whole + ' and ' + suffix : all);
  text = text.replace(/¼/g, ' 1/4').replace(/½/g, ' 1/2').replace(/¾/g, ' 3/4')
    .replace(/(\d)\s*[/⁄]\s*(?=\d)/gu, '$1/')
    .replace(/^(साढ़े|साढे|सवा|पौने)(?=\d)/u, '$1 ')
    .replace(/(?:^|\s)हाफ़?$/u, ' half').replace(/(?:^|\s)क्वार्टर$/u, ' quarter')
    .replace(/\bone-(half|quarter)\b/gu, 'one $1')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(?:one|1)[ -]fourth$/u, 'quarter')
    .replace(/^(?:एक |ek )?(?:पाव|पौआ|paav|pav)$/u, 'quarter')
    .replace(/^(?:पौन|paun|तीन चौथाई|teen chauthai)$/u, 'three quarters');
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
  if (/^\.\d+$/.test(text)) return Number(text);
  if (/^\d+\s+(?:1\/[24]|3\/4)$/.test(text)) {
    const [whole, fraction] = text.split(/\s+/);
    const [n, d] = fraction.split('/').map(Number);
    return Number(whole) + n / d;
  }
  const fractions = { 'half': .5, 'a half': .5, 'one half': .5, 'आधा': .5, 'आधी': .5, 'aadha': .5, 'adha': .5, 'aadhi': .5, 'quarter': .25, 'a quarter': .25, 'one quarter': .25, 'चौथाई': .25, 'chauthai': .25, 'three quarters': .75, 'three quarter': .75, 'पौना': .75, 'pauna': .75, '1/2': .5, '1/4': .25, '3/4': .75, '½': .5, '¼': .25, '¾': .75, 'डेढ़': 1.5, 'डेढ़': 1.5, 'dedh': 1.5, 'ढाई': 2.5, 'dhai': 2.5 };
  if (/^(?:एक|ek|1)\s+(?:चौथाई|chauthai|chauthayi|chauthaii|quarter)$/u.test(text)) return .25;
  if (Object.hasOwn(fractions, text)) return fractions[text];
  const mixed = text.match(/^(.+?)\s+(?:and|और|aur)\s+(1\/4|1\/2|3\/4|one[ -]quarter|one[ -]fourth|one[ -]half|three[ -]quarters|एक चौथाई|तीन चौथाई|ek chauthai|teen chauthai)$/u);
  if (mixed) {
    const whole = integerWords(mixed[1]);
    if (whole === null) return null;
    return whole + (/^(?:1\/2|one[ -]half)$/u.test(mixed[2]) ? .5 : /^(?:3\/4|three|तीन|teen)/u.test(mixed[2]) ? .75 : .25);
  }
  let match = text.match(/^(?:साढ़े|साढ़े|साढे|saadhe|sadhe|saade|sade)\s+(.+)$/u);
  if (match) { const base = integerWords(match[1]); return base === null ? null : base + .5; }
  match = text.match(/^(?:सवा|sawa|sava)\s+(.+)$/u);
  if (match) { const base = integerWords(match[1]); return base === null ? null : base + .25; }
  match = text.match(/^(?:पौने|paune|pauney)\s+(.+)$/u);
  if (match) { const base = integerWords(match[1]); return base === null || base < 1 ? null : base - .25; }
  match = text.match(/^(.+?)\s+(?:and|और|aur)\s+(?:a\s+)?(half|quarter|three quarters|आधा|आधी|चौथाई|aadha|adha|aadhi|chauthai)$/u);
  if (match) { const base = integerWords(match[1]); const fraction = fractions[match[2]]; return base === null ? null : base + fraction; }
  match = text.match(/^(.+?)\s+(?:point|decimal|दशमलव|पॉइंट|पॉइण्ट|पॉइन्ट|प्वाइंट|प्वॉइंट)\s+(.+)$/u);
  if (match) {
    const whole = integerWords(match[1]);
    if (whole === null) return null;
    let decimal = match[2];
    if (!/^\d{1,2}$/.test(decimal)) {
      const digits = decimal.split(' ').map(integerWords);
      if (digits.length === 2 && digits.every(n => n !== null && n >= 0 && n < 10)) {
        decimal = digits.join('');
      } else {
        const numeric = integerWords(decimal);
        if (numeric === null || numeric < 0 || numeric > 99) return null;
        decimal = String(numeric);
      }
    }
    return Number(`${whole}.${decimal}`);
  }
  return integerWords(text);
}

export function createInitialState() {
  return {
    schemaVersion: 1, orders: [], draft: null, selectedOrderId: null, undoStack: [],
    lastTranscript: '', message: 'Start an order. Say “new kurta for Ravi”.',
    needsClarification: [], pendingConfirmation: false, pendingChoice: null, pendingField: null,
    pendingAdjustment: null, pendingCheck: null, audit: [], lastIntent: 'idle',
  };
}

function blankDraft(garment = 'kurta') {
  return { orderId: null, customer: '', garment, basis: 'unspecified', dueDate: '', measurements: {}, notes: '', baseVersion: 0 };
}

// Contact edits never enter dictation, the audit trail or measurement history.
export function changeMobile(state, canonical) {
  if (!state?.draft) throw new Error('Start a fitting before adding a mobile number.');
  if (canonical !== '' && !validMobile(canonical)) throw new Error('Invalid mobile number.');
  if ((state.draft.mobile ?? '') === canonical) return state;
  const draft = { ...state.draft };
  if (canonical) draft.mobile = canonical;
  else delete draft.mobile;
  return { ...state, draft, pendingConfirmation: false, lastIntent: 'draft',
    message: canonical ? 'Mobile number updated.' : 'Mobile number removed.' };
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
  // Confirmed orders are never undoable. Keeping just the working copy also
  // avoids serializing the whole customer book for each of the last 20 edits.
  const draft = clone(state.draft);
  if (draft) delete draft.mobile;
  return { draft, selectedOrderId: state.selectedOrderId };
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
  return { orderId: order.id, customer: order.customer, ...(order.mobile ? { mobile: order.mobile } : {}), garment: order.garment, basis: order.basis ?? 'unspecified',
    dueDate: order.dueDate, measurements: clone(order.measurements), notes: order.notes, baseVersion: order.version,
    ...(order.copiedFrom ? { copiedFrom: clone(order.copiedFrom) } : {}) };
}

const basisNames = { body: 'Body measurements', finished: 'Finished garment measurements', unspecified: 'Measurement basis unspecified' };

function parseBasis(text) {
  if (/^(?:basis body|body(?: measurements?)?|body ka naap|sharir ka naap|badan ka naap|(?:शरीर|बदन|बॉडी) (?:का नाप|के नाप|का माप))$/u.test(text)) return 'body';
  if (/^(?:basis finished|finished garment(?: measurements?)?|finished measurements?|garment measurements?|taiyar (?:kapde|kurte) ka naap|तैयार (?:कपड़े|कपडे|कुर्ते|कपड़ों) (?:का नाप|के नाप|का माप))$/u.test(text)) return 'finished';
  if (/^(?:basis unspecified|clear basis|नाप का आधार हटाओ)$/u.test(text)) return 'unspecified';
  return null;
}

function missingFields(draft) {
  if (!draft) return ['Start a job first. Say “new kurta for Ravi”.'];
  const missing = [];
  if (!draft.customer) missing.push('customer name');
  for (const field of fieldsFor(draft)) if (!Number.isFinite(draft.measurements[field.key])) missing.push(field.label.toLowerCase());
  return missing;
}

function prettyNumber(value) {
  return Number.isFinite(value) ? String(Number(value.toFixed(2))) : 'not set';
}

export function readback(state) {
  const item = state.draft ?? selected(state);
  if (!item) return 'No job is selected. Say “new kurta for Ravi”.';
  const measurements = fieldsFor(item).map(f => `${f.label} ${prettyNumber(item.measurements[f.key])}`).join(', ');
  const target = !state.draft ? `Order ${item.id}, version ${item.version}.`
    : item.orderId ? `Alteration to ${item.orderId}, version ${item.baseVersion + 1}.`
    : item.copiedFrom ? `New order using ${item.copiedFrom.orderId}, version ${item.copiedFrom.version}.` : 'New order.';
  return `${target} ${item.customer || 'Customer not set'}, ${garmentLabel(item).toLowerCase()}. ${basisNames[item.basis] || basisNames.unspecified}. ${measurements}. All measurements in inches.${item.dueDate ? ` Due ${item.dueDate}.` : ' Due date not set.'}${item.notes ? ` Note: ${item.notes}` : ''}`;
}

function validCustomer(raw) {
  const text = trimClause(raw).replace(/^(?:named|name is|का नाम|नाम)\s+/u, '');
  if (!text || text.length > 60 || garmentMentions(text).length || !/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(text)) return null;
  if (/\b(?:order|kurta|new|please|customer|shirt|trouser|pants)\b/u.test(text) || /(?:कुर्ता|नया|ग्राहक)/u.test(text)) return null;
  // Do not store an unfinished "for …" or another instruction as the name.
  if (/(?:^|\s)(?:for|and|save|confirm|banao|karo|के|लिए|और|बनाओ|करो|सेव|पक्का|फॉर|कृपया)(?:\s|$)/u.test(text)) return null;
  if (/^(?:name|named|is|grahak|नाम|है|का नाम)$/u.test(text) || /(?:^|\s)(?:ke liye|aur|with)$/u.test(text)) return null;
  // Reject a swallowed measurement, even when the recognizer spells out
  // every number or uses a period instead of a comma between fields.
  if (text.split(/[\s.'’-]+/u).some(word => NUMBER_WORDS.has(word) || ENGLISH_TRANSCRIPTS.has(word))) return null;
  if (/(?:^|\s)(?:is|are|hai|hain|है|हैं|था|थी|का|की|ka|ki|naam|नाम|नाप|माप|naap|maap|measurements?|साइज़?|size|inches|inch|इंच|बनाना|बना|banana|करना|लिखो|रखना|लेना|नहीं|नहि|नया|note|नोट|with|for|his|her|has|a|the|at|needs?|wants?|set|make|repeat|same|previous|measure|sleeves?|shorter|longer|less|more)(?:\s|$)/u.test(text)) return null;
  return text.replace(/(^|[\s'-])([a-z])/g, (_, space, letter) => space + letter.toUpperCase());
}

const politeRequest = text => trimClause(text.replace(/^(?:please|कृपया|प्लीज़?)[,\s]+/u, '')
  .replace(/[,\s]+(?:please|प्लीज़?)$/u, ''));

// Only remove connectors *before a known field*. A final “and” may
// belong to a fraction cut short by the microphone.
function beforeLabel(raw) {
  const text = trimClause(raw)
    .replace(/(?:^|[,\s])(?:the|his|her|its|इसकी|उसकी|इनकी|उनकी|इसका|उसका|इनका|उनका|इसके|उसके|इनके|उनके|इसमें|ismein|iska|uska|iski|uski|iske|uske|कुर्ते की|kurte ki)$/u, '');
  return trimClause(trimClause(text).replace(/(?:^|[,\s])(?:with|and|aur|और|then|फिर|phir|और फिर|and then)$/u, ''));
}

function parseHead(raw) {
  const text = politeRequest(trimClause(raw));
  if (!text || /^(?:please|कृपया|प्लीज़?)$/u.test(text)) return {};
  if (/^(?:(?:write down|record|take|note down|enter|put down)(?: the)?(?: measurements?)?|measurements?|(?:नाप|माप) (?:लिखो|लिख लो|नोट करो|ले लो)|(?:naap|maap) (?:likho|likh lo|note karo|le lo))$/u.test(text)) return {};
  if (/^(?:(?:can|could) you )?(?:please\s+)?(?:correct|change|update|set|make|बदलो|बदलें|सुधारो|ठीक करो)(?: the)?$/u.test(text)) return {};
  if (/^(?:(?:please )?(?:increase|add|lengthen)(?: the)?|बढ़ाओ|बढाओ|badhao)$/u.test(text)) return { delta: 1 };
  if (/^(?:(?:please )?(?:decrease|reduce|subtract|shorten)(?: the)?|घटाओ|ghatao)$/u.test(text)) return { delta: -1 };
  // Bind a single explicit garment to the order header. A second item or
  // a garment word inside a customer name cannot redirect measurements.
  const request = text.replace(/\s+(?:बनाओ|बना दो|बना दीजिए|बना देना|बनान[ाीे] हैं?|सिलन[ाीे] हैं?|सिल दो|शुरू करो|banao|bana do|bana dena|banan[ai] hai|siln[ai] hai)$/u, '');
  const items = garmentMentions(request);
  if (items.length === 1) {
    const { key: garment, index, end } = items[0];
    const left = trimClause(request.slice(0, index));
    const right = trimClause(request.slice(end)).replace(/^(?:order|ऑर्डर)(?=$|[\s,:.])/u, '').trim();
    let name;
    if (/^(?:(?:start|create|make|add|शुरू करो) )?(?:(?:a|an|एक|ek) )?(?:new|naya|nayi|nai|naye|नया|नई|नयी|नए|नये|न्यू)(?: pair of| order for)?$/u.test(left)
        || /^(?:start|create|make|add|select|choose|switch to|change garment to|garment|कपड़ा चुनो)(?: a| an| एक| ek)?$/u.test(left)
        || (!left && (!right || /^(?:for|फॉर|customer|कस्टमर) /u.test(right) || request !== text))) {
      name = trimClause(right).replace(/^(?:for|customer|grahak|ग्राहक|कस्टमर|फॉर|बनाओ|banao)\s+/u, '')
        .replace(/\s+(?:ke liye|के लिए)$/u, '');
    } else if (!right) {
      const person = left.match(/^(.+?)\s+(?:ke liye|ka|ki|ke|के लिए|का|की|के)(?: (?:ek|एक))?(?: (?:naya|nayi|nai|naye|नया|नई|नयी|नए|नये|new|न्यू))?$/u);
      if (person) name = person[1];
    }
    if (name === '') return { newOrder: true, garment, customer: '' };
    if (name) {
      const customer = validCustomer(name);
      return customer ? { newOrder: true, garment, customer }
        : { error: 'Please state only the customer name after “new ' + garmentLabel(garment).toLowerCase() + ' for”.' };
    }
  }
  let match = request.match(/^(?:(?:start|create|make|add|शुरू करो)\s+)?(?:(?:a|एक|ek)\s+)?(?:new|naya|nayi|नया|नई|नयी|न्यू)\s+(?:order|job|ऑर्डर|आर्डर)(?=$|[\s,:.])\s*(.*)$/u);
  if (match) {
    const tail = trimClause(match[1]);
    if (!tail) return { newOrder: true, customer: '' };
    const customer = validCustomer(tail.replace(/^(?:for|customer|grahak|ग्राहक|कस्टमर|फॉर|बनाओ|banao)\s+/u, '').replace(/\s+(?:ke liye|के लिए)$/u, ''));
    return customer ? { newOrder: true, customer } : { error: 'Please say a clear customer name.' };
  }
  match = request.match(/^(.+?)\s+(?:ke liye|ka|ki|के लिए|का|की)\s+(?:(?:ek|एक)\s+)?(?:naya|nayi|नया|नई|नयी|new|न्यू)\s+(?:order|ऑर्डर|आर्डर)$/u);
  if (match) {
    const customer = validCustomer(match[1]);
    return customer ? { newOrder: true, customer } : { error: 'Please say a clear customer name.' };
  }
  match = text.match(/^(?:(new|नया|naya) )?(?:(?:customer|grahak|ग्राहक|कस्टमर)(?: (?:का |ka )?(?:name|नाम|naam))?|(?:my )?name|(?:मेरा )?नाम|(?:mera )?naam)(?:\s+(?:is|है|hai))?\s*[:,]?\s+(.+)$/u);
  if (match) {
    const customer = validCustomer(match[2].replace(/\s+(?:है|hai)$/u, ''));
    return customer ? { customer, newOrder: !!match[1] } : { error: 'Customer names can contain letters, spaces, apostrophes and hyphens; no numbers or instructions.' };
  }
  return { error: `I could not understand “${text}”. Try “new kurta for Ravi”, “chest 38.5”, “read back” or “show Ravi”.` };
}

const fieldLookup = new Map(Object.entries(ALIASES).flatMap(([key, values]) =>
  [...values, key].map(value => [normalize(value), key])));
for (const f of ALL_FIELDS) {
  for (const name of [f.label, f.hi]) if (!fieldLookup.has(normalize(name))) fieldLookup.set(normalize(name), f.key);
}
const alternatives = words => [...words].map(normalize).sort((a, b) => b.length - a.length)
  .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
// Bind sleeve length before any standalone label. Mixed-script transcripts
// often say "sleeve की लेंथ", which is one sleeve value, never kurta length.
const sleeveWord = '(?:' + alternatives(ALIASES.sleeve) + ')';
const lengthWord = '(?:' + alternatives(ALIASES.length) + ')';
const sleeveLength = sleeveWord + ' (?:(?:की|का|ki|ka) )?' + lengthWord +
  '|length of (?:the )?' + sleeveWord;
// Either boundary may touch digits ("सीना38कमर36") but not a word.
const fieldMarker = new RegExp('(?<![\\p{L}\\p{M}])(?:(' + sleeveLength +
  ')|(' + alternatives(fieldLookup.keys()) + '))(?![\\p{L}\\p{M}])', 'gu');
function markers(text, garment = 'kurta') {
  const fields = fieldsFor(garment);
  const items = garmentMentions(text);
  return [...text.toLowerCase().matchAll(fieldMarker)].filter(m =>
    !items.some(g => g.index <= m.index && g.end >= m.index + m[0].length)).map(match => {
    let key = match[1] ? 'sleeve' : fieldLookup.get(match[2]);
    if (key === 'chest' && fields.some(f => f.key === 'bust')) key = 'bust';
    else if (key === 'bust' && fields.some(f => f.key === 'chest')) key = 'chest';
    return { key, label: match[0], index: match.index, end: match.index + match[0].length };
  });
}

/** Offsets refer to normalize(input), regardless of the script of the digits. */
export function measurementMentions(input, garment = 'kurta') {
  return markers(normalize(input), garment);
}

// Reject unsupported parts before a name or another field can absorb them.
// Remove only whole labels known to be valid on the current template.
export function unsupportedMeasurementScope(input, garment = 'kurta') {
  const text = normalize(input);
  const items = garmentMentions(text);
  if (items.some(m => m.key !== garmentOf(garment))) return true;
  const fields = fieldsFor(garment);
  const marks = markers(text, garment);
  if (marks.some(m => m.key !== 'dueDate' && !fields.some(f => f.key === m.key))) return true;
  let rest = text;
  for (const span of [...items, ...marks].sort((a,b) => b.index - a.index)) {
    rest = rest.slice(0, span.index) + ' '.repeat(span.end - span.index) + rest.slice(span.end);
  }
  const qualifiers = text.replace(/([\p{L}\p{M}]+|\d+) (?:and|और|aur) (?:a )?(?:half|आधा|आधी|aadha|aadhi|adha) /gu,
    (phrase, number) => integerWords(number) !== null ? number + ' ' : phrase);
  return /(?<![\p{L}\p{M}])(?:sides?|arms?|armholes?|armpits?|arm hole|haath|hath|hands?|cuffs?|necklines?|necks?|collars?|hips?|seat|biceps?|elbows?|wrists?|thighs?|inseam|leg|hem|slit|pockets?|pant(?:s)?|trousers?|shirts?|blouse|salwar|pyjamas?|pajamas?|kurti|pajama|paijama|gala|mori|ghera|हाथ|हाथों|गला|गले|कॉलर|कालर|कफ|कलाई|कोहनी|आर्महोल|बगल|आसन|मोहरी|कूल्हे|हिप्स?|पैंट|पेंट|पाजामा|पजामा|पायजामा|सलवार|कुर्ती|शर्ट|ब्लाउज|जेब)(?![\p{L}\p{M}])/u.test(rest)
    || /(?:^|[\s,])(?:flat|flat lay|half|आधा|आधी|aadha|aadhi|adha) (?:chest|waist|सीना|छाती|चेस्ट|कमर|वेस्ट|seena|kamar)(?![\p{L}\p{M}])/u.test(qualifiers);
}

export function measurementKey(input, garment = 'kurta') {
  const text = trimClause(normalize(input));
  const first = markers(text, garment)[0];
  return first?.key !== 'dueDate' && first?.label === text ? first.key : undefined;
}

// A verification reads one actual tape value. It has no edit grammar, no
// fallback to another field and no access to the expected number on the slip.
export function parseInspection(input, fieldKey, garment = 'kurta') {
  const field = fieldsFor(garment).find(f => f.key === fieldKey);
  if (!field) return { error: 'Select a measurement first.' };
  const error = 'Say one final ' + field.key + ' measurement in inches.';
  if ((typeof input !== 'string' && typeof input !== 'number') || String(input).length > 160) return { error };
  let text = trimClause(normalize(input));
  const found = markers(text, garment);
  if (found.length) {
    const mark = found[0];
    if (found.length !== 1 || mark.key !== fieldKey ||
        !/^(?:(?:the )?(?:actual |measured )?)$/u.test(text.slice(0, mark.index))) return { error };
    text = trimClause(text.slice(mark.end)).replace(/^(?:is|measures|का नाप|का माप|है|hai|ka naap|ka maap)\s+/u, '');
  }
  text = text.replace(/\s+(?:है|hai)$/u, '')
    .replace(/\s+(?:inch(?:es)?|इंच)(?=\s+(?:and|और|aur)\s+)/u, '')
    .replace(/(?:\s*(?:″|"|इंच)|(?:\s+|(?<=\d))(?:in|inch|inches))$/u, '').trim();
  // No alternate values, sign, range or trailing instructions. Keep lexical
  // hyphens in numbers such as twenty-two but never strip a numeric sign.
  if (!text || /\.\d{3,}/u.test(text) || /[,:;!?]|(?<![a-z])-|-(?![a-z])|\.(?!\d)/u.test(text)) return { error };
  const value = parseNumber(text);
  if (!Number.isFinite(value) || value < 1 || value > maxInches(garment,fieldKey) || !Number.isInteger(value * 4)) return { error };
  return { value };
}

// These are review thresholds for changes to a known value. They are not
// body-size limits. A legitimate large change can be restated and saved.
function largeChange(before, proposed) {
  if (!Number.isFinite(before)) return false;
  const amount = Math.abs(proposed - before);
  return amount > 4 || amount > before / 5;
}

function askCheck(state, check) {
  state.pendingField = check.key;
  state.pendingCheck = check;
  const change = check.proposed === null ? 'That change is unclear.' :
    'That would change ' + check.key + ' from ' + check.before + ' to ' + check.proposed + ' inches.';
  const extra = check.multiple ? ' Repeat the other fields separately.' : '';
  return refuse(state, change + ' Nothing changed. Say the final ' + check.key +
    ' in inches or say “keep previous”.' + extra);
}

function removeMeasurementGrammar(raw) {
  let text = trimClause(raw);
  text = text.replace(/(?<=\d)(?:in(?:ch(?:es)?)?)(?=\s|$)|\s+in$/gu, ' ')
    .replace(/^(?:(?:का|की|ka|ki) )?(?:नाप|माप|naap|maap|साइज़?|size|measurement)(?=[:,\s])/u, '')
    .replace(/\s+(?:(?:की|का|ki|ka)\s+)?(?:कर दो|कर दें|कर दीजिए|कर देना|करना है|करो|रख दो|रख दें|रख दीजिए|रख देना|रखिए|रखनी है|रखना है|रखना|रखनी|लिख दो|लिख लो|बनाओ|kar do|kar dena|karo|rakh do|rakhna hai|rakhna|rakhni hai|rakh dena|likh lo)$/u, '');
  text = text.replace(/\b(?:of\s+)?(?:an|a)\s+inch(?:es)?\b/gu, ' ');
  text = text.replace(/\b(?:inches|inch)\b/gu, ' ').replace(/इंच/gu, ' ');
  text = text.replace(/(?:″|")$/u, '').trim();
  text = trimClause(text).replace(/^(?:(?:is|are|should be|will be|measures?|at|equals|to|by|of|it|the|measurement|ko|ka|ki|hai|hain|hoga|hogi|है|हैं|होगा|होगी|को|का|की|में|से|करो|करें|रखो|रखें|कर|रख|बनाओ)[,:\s]+)+/u, '');
  text = text.replace(/(?:\s+(?:is|it|please|kar|karo|karen|rakho|rakhen|hai|hain|hoga|hogi|kardo|kar do|rakh do|करो|करें|कर|रखो|रखें|है|हैं|होगी|होगा|रहेगी|रहेगा|कर दो|रख दो|चाहिए|हो))+$/u, '');
  return trimClause(text).replace(/\s+/g, ' ');
}

const correctionCue = /^(.*?)[\s,]+(?:nahi|nahin|नहीं|नहि|no|actually|i mean|sorry|सॉरी|मतलब|बल्कि)[,\s]+(.+)$/u;
const correctionFiller = /^(?:(?:but|instead|actually|only|just|sirf|bas|बल्कि|सिर्फ़|सिर्फ|केवल|बस|मतलब)[,\s]+)+/u;

// “Chest 38, sorry, chest 39” is the existing correction grammar with
// the field repeated. Require the same adjacent field and a correction
// cue. Both measurements are still parsed and checked in one operation.
function foldCorrections(text, found) {
  for (let i = found.length - 1; i > 0; i--) {
    const a = found[i - 1], b = found[i];
    if (a.key !== b.key || a.key === 'dueDate') continue;
    const between = trimClause(text.slice(a.end, b.index));
    if (/[\s,](?:nahi|nahin|नहीं|नहि|no|actually|i mean|sorry|सॉरी|मतलब|बल्कि)$/u.test(between)) {
      text = text.slice(0, a.end) + ' ' + between + ' ' + trimClause(text.slice(b.end));
    }
  }
  return text;
}

// "40 length, 38 chest" is only a reverse list when *every* number has
// its own following label. Never infer a field from the order of numbers.
function valueFirstList(text, found, garment) {
  if (!found[0]?.index || found.at(-1).end !== text.length || found.length > fieldsFor(garment).length) return text;
  const pairs = [];
  let start = 0;
  for (const marker of found) {
    const pair = trimClause(text.slice(start, marker.index));
    let value = parseInspection(start ? pair.replace(/^(?:and|और|aur)\s+/u, '') : pair, marker.key, garment);
    // “New jeans for Mira, 30 waist, 38 hip” has a name before the first pair.
    if (!start && value.error) {
      for (const gap of [...pair.matchAll(/[,\s]+/gu)].slice(-10)) {
        const reading = parseInspection(pair.slice(gap.index + gap[0].length), marker.key, garment);
        if (reading.error) continue;
        const prefix = beforeLabel(pair.slice(0, gap.index));
        const head = parseHead(prefix);
        if (!head.newOrder && !head.customer) continue;
        pairs.push(prefix);
        value = reading;
        break;
      }
    }
    if (value.error) return text;
    pairs.push(marker.key + ' ' + value.value);
    start = marker.end;
  }
  return pairs.join(', ');
}

// A mid-utterance correction replaces the first proposal. Both proposals
// refer to the same original value, never to an intermediate changed draft.
function parseMeasurement(raw, previous, globalDelta, maximum) {
  const text = trimClause(raw);
  const correction = text.match(correctionCue);
  if (!correction) return parseSingleMeasurement(text, previous, globalDelta, 0, maximum);
  const first = parseSingleMeasurement(correction[1], previous, globalDelta, 0, maximum);
  if (first.error) return first;
  const replacement = trimClause(correction[2]).replace(correctionFiller, '');
  if (correctionCue.test(replacement)) return { error: 'Please repeat the field and its final value once.' };
  return parseSingleMeasurement(replacement, previous, undefined, first.direction, maximum);
}

function parseSingleMeasurement(raw, previous, globalDelta, correctedDirection = 0, maximum = 100) {
  let text = trimClause(raw).replace(/(\d|half|quarter|quarters)-inch(?:es)?\b/gu, '$1 inch')
    .replace(/(?:^|\s)(?:बढ़ा|बढा|badha|badhaa)\s+(?:दो|दें|दीजिए|देना|do|dena)(?=\s|$)/gu, ' बढ़ाओ ')
    .replace(/(?:^|\s)(?:घटा|ghata)\s+(?:दो|दें|दीजिए|देना|do|dena)(?=\s|$)/gu, ' घटाओ ').trim();
  if (/(?:\b(?:or|maybe|perhaps|about|around|approximately|approx)\b|(?:^|\s)(?:या|लगभग|शायद)(?:\s|$))/u.test(text)) return { error: 'The measurement is uncertain. Please give one exact value.' };
  if (/[<>]|\d\s*[-–]\s*\d/u.test(text)) return { error: 'Please give one exact measurement, not a range.' };
  if (/\b(?:not|nahi|nahin|no)\b|नहीं|नहि/u.test(text)) {
    return { error: 'That correction is ambiguous. Please say the field and its final value, for example “chest 38.5”.' };
  }
  // Common ASR forms of "shorter" and "longer", including loan words.
  text = text.replace(/(?:^|\s)(?:छोटी|छोटा|छोटे|chhoti|chhota|choti|chota|शॉर्टर)(?=\s|$)/gu, ' shorter ')
    .replace(/(?:^|\s)(?:लंबी|लम्बी|लंबा|लम्बा|lambi|lamba|लॉन्गर)(?=\s|$)/gu, ' longer ').trim();
  const plus = /(?:\b(?:increase|add|plus|more|lengthen|longer|badhao|badhaao|zyada|jyada)\b|बढ़ाओ|बढाओ|बढ़ा दो|बढा दो|बढ़ाएं|बढ़ाएँ|जोड़ो|ज्यादा(?: करो)?|ज़्यादा(?: करो)?)/u.test(text);
  const minus = /(?:\b(?:decrease|reduce|subtract|minus|less|shorten|shorter|ghatao|kam(?: karo)?)\b|घटाओ|घटा दो|कम(?: करो| करें)?)/u.test(text);
  if ((plus && minus) || (globalDelta === 1 && minus) || (globalDelta === -1 && plus)) return { error: 'Increase and decrease were both mentioned. Please state one direction.' };
  let delta = plus ? 1 : minus ? -1 : globalDelta ?? 0;
  const explicitSet = /^(?:set(?: it)? to|make it|to|रखो|कर दो)\s+/u.test(text);
  // Preserve the difference between a target ("increase to 40") and a
  // change ("increase by 2") before removing grammar words and directions.
  const target = explicitSet || /\bto\b|(?:^|\s)(?:तक|पर|पे|तक का|रखो|रखें)(?:\s|$)/u.test(text);
  if (target && delta) return { error: 'Say either the final value or the amount to change, not both.' };
  if (!delta && !correctedDirection && /\bby\b/u.test(text)) {
    return { error: 'Does this measurement go up or down? Say the direction or its final value.' };
  }
  if (explicitSet) text = text.replace(/^(?:set(?: it)? to|make it|to|रखो|कर दो)\s+/u, '');
  text = text.replace(/\b(?:increase|add|plus|more|lengthen|longer|badhao|badhaao|zyada|jyada|decrease|reduce|subtract|minus|less|shorten|shorter|ghatao|kam(?: karo)?)\b/gu, ' ')
    .replace(/बढ़ाओ|बढाओ|बढ़ा दो|बढा दो|बढ़ाएं|बढ़ाएँ|जोड़ो|ज्यादा(?: करो)?|ज़्यादा(?: करो)?|घटाओ|घटा दो|कम(?: करो| करें)?/gu, ' ');
  if (delta && /^(?:by\s+)?(?:an|a)\s+inch$/u.test(text.trim())) text = '1';
  const value = parseNumber(removeMeasurementGrammar(text));
  if (value === null || !Number.isFinite(value)) return { error: `I could not read “${trimClause(raw)}” as one measurement. Nothing was changed.` };
  if (value < 0 || !Number.isInteger(value * 4)) return { error: 'Use whole, half or quarter inches, for example 22, 22.5 or 22.25.' };
  if (!delta && correctedDirection && !explicitSet) {
    if (value >= 1) return { error: 'Did you mean a new length or a change? Say the final value or repeat the direction.' };
    delta = correctedDirection;
  }
  if (delta && value === 0) return { error: 'Please give a positive amount to increase or decrease.' };
  if (delta && !Number.isFinite(previous)) return { direction: delta, error: 'A relative change needs an existing measurement. Set its full value first.' };
  const result = delta ? previous + delta * value : value;
  if (result < 1 || result > maximum) return { error: 'This prototype accepts measurements from 1 to ' + maximum + ' inches. Please check the value and unit.' };
  return { value: result, direction: delta };
}

function review(state) {
  const missing = missingFields(state.draft);
  if (missing.length) {
    state.pendingConfirmation = false;
    if (missing.length === 1) state.pendingField = fieldsFor(state.draft).find(f => f.label.toLowerCase() === missing[0])?.key ?? null;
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
  if (draft.mobile !== undefined && !validMobile(draft.mobile)) return refuse(state, 'Check the mobile number before saving.');
  if (!state.pendingConfirmation) return review(state);
  if (missingFields(draft).length) return review(state);
  const original = draft.orderId ? state.orders.find(order => order.id === draft.orderId) : null;
  if (draft.orderId && (!original || original.version !== draft.baseVersion || original.garment !== draft.garment)) {
    state.pendingConfirmation = false;
    return refuse(state, 'This job changed after the draft was opened. Reopen the current job before correcting it.');
  }
  if (!validGarment(draft.garment) || Object.keys(draft.measurements).length !== fieldsFor(draft).length) {
    return refuse(state, 'Check the garment and measurements before saving.');
  }
  if (draft.copiedFrom) {
    const origin = draft.copiedFrom;
    const source = state.orders.find(order => order.id === origin.orderId && order.id !== draft.orderId);
    const fit = source?.versions?.find(entry => entry.version === origin.version);
    if (!fit || fit.garment !== draft.garment || !fieldsFor(draft).every(f => Number.isFinite(fit.measurements?.[f.key])
      && fit.measurements[f.key] === origin.measurements?.[f.key])) {
      return refuse(state, 'The original confirmed fit could not be verified. Choose the source order again.');
    }
  }
  const unchanged = original && original.customer === draft.customer && original.mobile === draft.mobile && original.garment === draft.garment
    && (original.basis ?? 'unspecified') === (draft.basis ?? 'unspecified')
    && original.dueDate === draft.dueDate && original.notes === draft.notes
    && fieldsFor(draft).every(field => original.measurements[field.key] === draft.measurements[field.key]);
  if (unchanged) {
    state.draft = null;
    state.pendingConfirmation = false;
    state.undoStack = [];
    state.selectedOrderId = original.id;
    state.message = `${original.id} already has these values. No duplicate version was created.`;
    state.lastIntent = 'unchanged';
    return state;
  }
  // An explicit repeat request is a deliberate second garment. It may have
  // exactly the same measurements as an open job, even for the same person.
  const identical = !draft.copiedFrom && state.orders.find(order => order.id !== draft.orderId && order.status === 'open'
    && normalize(order.customer) === normalize(draft.customer) && order.mobile === draft.mobile && order.garment === draft.garment
    && (order.basis ?? 'unspecified') === (draft.basis ?? 'unspecified')
    && order.dueDate === draft.dueDate && order.notes === draft.notes
    && fieldsFor(draft).every(f => order.measurements[f.key] === draft.measurements[f.key]));
  if (identical) {
    state.pendingConfirmation = false;
    return refuse(state, `An identical open job already exists: ${identical.id}. Say “discard draft”, then “show order ${identical.id}” to open it.`);
  }
  const time = context.now.toISOString();
  const largest = state.orders.reduce((max, order) => Math.max(max, Number(order.id.replace(/^N/u, '')) || 0), 0);
  const id = original?.id ?? `N${String(largest + 1).padStart(3, '0')}`;
  const version = (original?.version ?? 0) + 1;
  const record = { customer: draft.customer, ...(draft.mobile ? { mobile: draft.mobile } : {}), garment: draft.garment, basis: draft.basis ?? 'unspecified', dueDate: draft.dueDate,
    measurements: clone(draft.measurements), notes: draft.notes, ...(draft.copiedFrom ? { copiedFrom: clone(draft.copiedFrom) } : {}) };
  const versionRecord = { ...clone(record), version, confirmedAt: time, source: context.source };
  // A new version needs work again. The unchanged case above keeps the old status.
  const order = { ...record, id, status: 'open', version, versions: [...(original?.versions ?? []), versionRecord], createdAt: original?.createdAt ?? time, updatedAt: time };
  state.orders = original ? state.orders.map(existing => existing.id === id ? order : existing) : [...state.orders, order];
  state.selectedOrderId = id;
  state.draft = null;
  state.pendingConfirmation = false;
  state.undoStack = [];
  state.needsClarification = [];
  state.message = `${id} · ${order.customer} confirmed as version ${version}. ${original ? `Version ${original.version} remains in the history.` : 'The job is saved in this browser.'}`;
  if (original && original.status !== 'open') state.message += ' The order is back in work.';
  log(state, 'confirm', { orderId: id, version }, context);
  return state;
}

function changeStatus(state, action, context) {
  if (state.draft) return refuse(state, action === 'ready'
    ? 'Review and save or discard the draft before marking a job ready.'
    : 'Save or discard the draft before changing the order status.');
  const order = selected(state);
  if (!order) return refuse(state, action === 'ready'
    ? 'Open the exact job before marking it ready.'
    : 'Select an order before changing its status.');
  if (action === 'ready' && order.status === 'ready') {
    state.message = `${order.id} is already marked ready.`;
    state.lastIntent = 'ready';
    return state;
  }
  if (action === 'ready' && order.status === 'delivered') return refuse(state, 'Reopen this delivered order before marking it ready.');
  if (action === 'delivered' && order.status === 'delivered') return refuse(state, 'This order is already marked delivered.');
  if (action === 'delivered' && order.status !== 'ready') return refuse(state, 'Mark this order ready before marking it delivered.');
  if (action === 'reopen' && order.status === 'open') return refuse(state, 'This order is already in work.');

  // Status changes only affect the selected slip, never its confirmed versions.
  order.status = action === 'reopen' ? 'open' : action;
  order.updatedAt = context.now.toISOString();
  const result = action === 'reopen' ? 'back in work' : `marked ${action}`;
  state.message = `${order.id} · ${order.customer} is ${result}. Measurement history is unchanged.`;
  log(state, action, { orderId: order.id }, context);
  return state;
}

// A script change can come from the recognizer. This deliberately limited
// spelling key only suggests candidates. It never establishes identity.
const consonants = { क:'k', ख:'kh', ग:'g', घ:'gh', च:'ch', छ:'chh', ज:'j', झ:'jh',
  ट:'t', ठ:'th', ड:'d', ढ:'dh', ण:'n', त:'t', थ:'th', द:'d', ध:'dh', न:'n',
  प:'p', फ:'ph', ब:'b', भ:'bh', म:'m', य:'y', र:'r', ल:'l', व:'v', श:'sh', ष:'sh', स:'s', ह:'h' };
const vowels = { अ:'a', आ:'a', इ:'i', ई:'i', उ:'u', ऊ:'u', ए:'e', ऐ:'ai', ओ:'o', औ:'au',
  'ा':'a', 'ि':'i', 'ी':'i', 'ु':'u', 'ू':'u', 'े':'e', 'ै':'ai', 'ो':'o', 'ौ':'au', 'ं':'n', 'ँ':'n', '्':'' };
function spellingKey(name) {
  let key = '';
  for (let i = 0; i < name.length; i++) {
    const letter = name[i];
    if (Object.hasOwn(consonants, letter)) {
      key += consonants[letter];
      if (Object.hasOwn(consonants, name[i + 1]) || name[i + 1] === 'ं') key += 'a';
    } else if (Object.hasOwn(vowels, letter)) key += vowels[letter];
    else if (/[a-z ]/u.test(letter)) key += letter;
    else return null;
  }
  return key.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/w/g, 'v');
}

function orderNumber(query) {
  const name = trimClause(normalize(query));
  const id = name.replace(/^(?:order|job|ऑर्डर|आर्डर|काम)\s+/u, '').replace(/^(?:number|नंबर|नम्बर|no\.?)\s+/u, '');
  const digits = id.match(/^#?(?:n|एन)?\s*(\d+(?:\s+\d+)*)$/u);
  if (digits) return Number(digits[1].replace(/\s/g, ''));
  // Without an order prefix words such as “Do” can be a customer's name.
  if (name === id && !/^(?:n|एन)\s+/u.test(id)) return null;
  const words = id.replace(/^(?:n|एन)\s+/u, '').replace(/^(?:(?:zero|शून्य|जीरो|ज़ीरो)\s+)+/u, '');
  // English order numbers can be returned in Devanagari. Scope these to
  // explicit identifiers so a name is never interpreted as an order number.
  return integerWords(words.replace(/^वन$/u, 'one').replace(/^टू$/u, 'two').replace(/^थ्री$/u, 'three'));
}

function findOrder(state, query, requested) {
  let name = trimClause(normalize(query));
  const [item, extra] = garmentMentions(name);
  if (extra || (item && requested && item.key !== requested)) return { matches: [], suggested: false };
  if (item?.end === name.length) name = trimClause(name.slice(0, item.index)).replace(/(?:'s|\s+(?:ka|ki|ke|के|का|की))$/u, '');
  else if (item?.index === 0) name = trimClause(name.slice(item.end)).replace(/^for\s+/u, '');
  name = name.replace(/\s+(?:ka|ki|के|का|की)\s+(?:order|job|ऑर्डर|naap|maap|नाप|माप)$/u, '');
  const garment = requested ?? item?.key;
  const orders = garment ? state.orders.filter(o => o.garment === garment) : state.orders;
  const id = orderNumber(name);
  if (id !== null) return { matches: orders.filter(order => Number(order.id.slice(1)) === id), suggested: false };
  const key = spellingKey(name);
  let suggested = false;
  const matches = orders.filter(order => {
    const customer = normalize(order.customer);
    if (customer === name) return true;
    if (key && /[\u0900-\u097f]/u.test(name) !== /[\u0900-\u097f]/u.test(customer) && spellingKey(customer) === key) {
      suggested = true;
      return true;
    }
    return false;
  });
  return { matches, suggested };
}

function askWhich(state, action, matches) {
  state.selectedOrderId = null;
  state.pendingChoice = { action, orderIds: matches.map(order => order.id) };
  const options = matches.map((order, i) => `${i + 1}. ${order.customer}, ${garmentLabel(order)}, ${order.id}, version ${order.version}${order.dueDate ? ` due ${order.dueDate}` : ''}`);
  const question = matches.length === 1 ? 'Possible match in another script. Please confirm the job number.'
    : `${matches.length} jobs match. Which one? Say the job number or the place in this list.`;
  return refuse(state, `${question} ${options.join('. ')}.`);
}

function selectChoice(state, choice, answer, context) {
  const options = choice.orderIds.map(id => state.orders.find(order => order.id === id));
  if (options.some(order => !order)) return refuse(state, 'The list of jobs changed. Please look up the customer again.');
  const ordinal = answer.replace(/^(?:the|वो)\s+/u, '').replace(/\s+(?:one|वाला|वाली|wala|wali)$/u, '');
  const index = [
    /^(?:first|पहला|पहली|पहले|pehla|pahla|pehli)$/u,
    /^(?:second|दूसरा|दूसरी|दूसरे|dusra|doosra|doosri)$/u,
    /^(?:third|तीसरा|तीसरी|teesra|tisra)$/u,
    /^(?:fourth|चौथा|चौथी|chautha)$/u,
  ].findIndex(pattern => pattern.test(ordinal));
  const id = orderNumber(answer);
  const byGarment = options.length > 1 ? options.filter(order => order.garment === garmentKey(answer)) : [];
  const chosen = byGarment.length === 1 ? byGarment[0] :
    index >= 0 ? options[index] : options.find(order => Number(order.id.slice(1)) === id);
  if (!chosen) return askWhich(state, choice.action, options);
  return openOrder(state, chosen.id, choice.action, context);
}

function openOrder(state, query, action, context, garment) {
  if (state.draft) return refuse(state, 'You have an unconfirmed draft. Save it or say “discard draft” before opening another job.');
  const { matches, suggested } = findOrder(state, query, garment);
  if (!matches.length) {
    state.selectedOrderId = null;
    return refuse(state, `No exact customer or job matched “${query}”. Use the customer name or a job number such as “show order N001”.`);
  }
  if (matches.length > 1 || suggested) return askWhich(state, action, matches);
  const order = matches[0];
  state.pendingConfirmation = false;
  if (action === 'repeat') {
    const fit = order.versions.find(entry => entry.version === order.version);
    if (!fit || fit.garment !== order.garment || !fieldsFor(order).every(f => Number.isFinite(fit.measurements?.[f.key]) && fit.measurements[f.key] === order.measurements[f.key])) {
      return refuse(state, 'This job does not have a complete confirmed fit. Choose another job.');
    }
    remember(state);
    state.selectedOrderId = null;
    state.draft = { ...blankDraft(fit.garment), customer: fit.customer, basis: fit.basis ?? 'unspecified',
      measurements: clone(fit.measurements), copiedFrom: { orderId: order.id, version: fit.version, measurements: clone(fit.measurements) } };
    state.message = `New ${garmentLabel(fit).toLowerCase()} draft for ${fit.customer} using ${order.id}, version ${fit.version}. The old job is unchanged. Due date and notes are blank. Review the fit before saving.`;
  } else if (action === 'edit') {
    remember(state);
    state.selectedOrderId = order.id;
    state.draft = draftFromOrder(order);
    state.message = `Editing ${order.id}, draft for version ${order.version + 1}. The confirmed version is unchanged.`;
  } else {
    state.selectedOrderId = order.id;
    state.message = readback(state);
  }
  log(state, action, { orderId: order.id, version: order.version }, context);
  return state;
}

function repeatQuery(text) {
  const [item, extra] = garmentMentions(text);
  if (extra) return null;
  // Use one token for a multi-word garment while retaining its identity.
  const raw = politeRequest(item ? text.slice(0,item.index) + 'garment' + text.slice(item.end) : text);
  if (/^(?:repeat this(?: order| fit)?|repeat selected|same fit(?:,)? new garment|new garment (?:with|using) (?:the )?same (?:fit|measurements)|इसी नाप से (?:नया|नई|नयी) garment|isi naap se (?:naya|nayi|nai) garment)$/u.test(raw)) {
    return { query: '', garment: item?.key };
  }
  const patterns = [
    /^(?:repeat|रिपीट) ((?:order|ऑर्डर|आर्डर) .+?)(?: (?:करो|कर दो|karo|kar do))?$/u,
    /^((?:order|ऑर्डर|आर्डर) .+?) (?:repeat|रिपीट) (?:करो|कर दो|karo|kar do)$/u,
    /^(?:repeat|copy)(?: (?:the )?(?:fit|measurements|garment))?(?: from| for)? (.+)$/u,
    /^(?:(?:make|start|create) (?:a )?)?new (?:garment|order) (?:from|using|based on) (.+)$/u,
    /^(?:new garment for|another garment for) (.+?)[, ]+(?:same fit|same measurements|(?:using|with) (?:the )?(?:last|previous|same) (?:fit|measurements))$/u,
    /^(.+?) (?:ke|ka|ki|के|का|की) (?:pichh?le|pichh?la|purane|purana|पिछले|पिछला|पुराने|पुराना) (?:naap|nap|नाप|माप) (?:se|par|lekar|से|पर|लेकर) (?:ek |एक )?(?:naya|nai|nayi|नया|नई|नयी) garment(?: banao| बनाओ)?$/u,
    /^(.+?) (?:ka|ki|ke liye|का|की|के लिए) (?:ek aur|एक और|naya|nayi|nai|नया|नई|नयी) garment[, ]+(?:same fit|same naap|pichh?le naap se|ussi naap se|उसी नाप से|पिछले नाप से|पुराने नाप से)$/u,
    /^(?:naya|nayi|nai|नया|नई|नयी) garment (.+?) (?:ke|के) (?:pichh?le|पुराने|पिछले) (?:naap se|नाप से)$/u,
    /^(.+?) (?:ka|ki|का|की) (?:garment repeat karo|garment रिपीट करो|नाप दोहराओ)$/u,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match) return {
      query: trimClause(item ? match[1].replace(/\bgarment\b/u, item.label) : match[1]),
      garment: item?.key
    };
  }
  return null;
}

// The tape check and fitting book accept the same explicit confirmation
// words. A bare yes, a question, or a second instruction is not consent.
export function isExplicitConfirmation(input) {
  if (String(input).includes('?')) return false;
  const command = politeRequest(trimClause(normalize(input)));
  return /^(?:confirm|कंफ़?र्म|कन्फ़?र्म|पक्का|pakka|पुष्टि)(?: (?:करो|करें|कर दो|karo|kar do))?$/u.test(command);
}

function saveRequest(words) {
  const request = politeRequest(words).replace(/^(?:yes|हाँ|हां|haan|han|सब ठीक है|sab theek hai|sahi hai) /u, '');
  return isExplicitConfirmation(request) || /^(?:confirm save|save (?:order|job|it)|(?:save|सेव)(?: (?:करो|करें|कर दो|karo|kar do))?)$/u.test(request);
}

/** Process one finite command atomically. The input state is never mutated. */
export function processCommand(inputState, input, { now, source = 'text' } = {}) {
  const state = clone(inputState ?? createInitialState());
  delete state.fabricConversion;
  delete state.nameUnclear;
  const { pendingChoice, pendingField, pendingAdjustment } = state;
  state.pendingChoice = null;
  state.pendingField = null;
  state.pendingAdjustment = null;
  const context = { now: nowDate(now), source: String(source).slice(0, 40) };
  const raw = String(input ?? '').trim();
  state.lastTranscript = raw.slice(0, 2000);
  state.needsClarification = [];
  let text = trimClause(normalize(raw));
  // Spoken short commands often acquire commas/full stops from a dictation engine.
  // Normalize punctuation only for these exact control phrases, never for numbers.
  const commandWords = text.replace(/[,;:.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return refuse(state, 'No words were received. Your job is unchanged.');
  if (raw.length > 2000) return refuse(state, 'That command is too long. Please give one short instruction.');
  let restated = null;
  if (state.pendingCheck) {
    const check = state.pendingCheck;
    if (/^(?:keep previous|keep original|keep it|cancel|cancel change|पहले जैसा रखो|पुराना रखो|रहने दो|rehne do)$/u.test(commandWords)) {
      state.pendingCheck = null;
      state.pendingConfirmation = false;
      state.message = 'Kept the previous ' + check.key + ' at ' + check.before + ' inches. Review before saving.';
      state.lastIntent = 'unchanged';
      return state;
    }
    if ((source === 'controls' && text.startsWith('garment ')) || /^(?:discard draft|cancel draft|draft hatao|ड्राफ्ट हटाओ|ड्राफ्ट रद्द करो|undo|undo last|undo last change|go back|वापस|पिछला बदलाव हटाओ|पिछला बदलाव वापस(?: करो)?|pichh?la badlav wapas(?: karo)?|wapas)$/u.test(commandWords)
        || (!state.draft && /^(?:show|find|open|edit|repeat|new|नया|दिखाओ|खोलो|सुधारो)\s/u.test(text))) {
      state.pendingCheck = null;
    } else {
      const answer = parseInspection(text, check.key, state.draft ?? selected(state));
      const current = (state.draft ?? selected(state))?.measurements?.[check.key];
      if (answer.error || check.before !== current) return askCheck(state, check);
      if (largeChange(current, answer.value) && answer.value !== check.proposed) {
        return askCheck(state, { ...check, proposed: answer.value });
      }
      state.pendingCheck = null;
      restated = check;
      text = check.key + ' ' + answer.value;
    }
  }
  const note = raw.match(/^(?:note|notes|नोट)\s+([\s\S]+)$/iu);
  if (!note && /(?:\b(?:cm|centimetres?|centimeters?|metres?|meters?|yards?|feet|foot|millimetres?|mm)\b|मीटर|गज|सेंटीमीटर|सेंटीमेटर|सेमी|फुट|फ़ुट)/u.test(text)) return refuse(state, 'Naap currently records inches only. Please convert and say the measurement explicitly in inches; nothing was changed.');

  if (pendingChoice) {
    if (/^(?:cancel|cancel choice|never mind|रद्द करो|रहने दो|rehne do)$/u.test(commandWords)) {
      state.message = 'Job selection cancelled. No order was changed.';
      state.lastIntent = 'cancel';
      return state;
    }
    // Only an explicit lookup or fresh command may replace a pending choice.
    // Bare "yes" and unrelated measurements must never select a customer.
    const newRequest = /^(?:show|find|open|retrieve|edit|repeat|copy|new|नया|नई|नयी|naya|nayi|garment|दिखाओ|खोलो|सुधारो|undo|वापस)\s/u.test(text)
      || /\s+(?:दिखाओ|dikhao|खोलो|नया कुर्ता|naya kurta)$/u.test(text) || repeatQuery(text) !== null || (parseHead(text).newOrder && !garmentKey(text));
    if (!newRequest) return selectChoice(state, pendingChoice, text, context);
  }

  if (/^(?:undo|undo last|undo last change|go back|वापस|पिछला बदलाव हटाओ|पिछला बदलाव वापस(?: करो)?|pichh?la badlav wapas(?: karo)?|wapas)$/u.test(commandWords)) {
    const previous = state.undoStack.at(-1);
    if (!previous) return refuse(state, 'There is no unconfirmed change to undo. Confirmed version history is preserved.');
    const remaining = state.undoStack.slice(0, -1);
    // Old installations may still contain whole-book snapshots. Ignore their
    // order lists so a draft undo cannot roll a confirmed job backwards.
    const current = state.draft;
    state.draft = clone(previous.draft ?? null);
    // Undo a measurement without reviving a stale recipient or crossing customers.
    if (state.draft) {
      delete state.draft.mobile;
      if (current?.mobile && current.orderId === state.draft.orderId &&
          current.customer === state.draft.customer) state.draft.mobile = current.mobile;
    }
    state.selectedOrderId = previous.selectedOrderId ?? null;
    state.undoStack = remaining;
    state.pendingConfirmation = false;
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
  const request = politeRequest(commandWords);
  if (/^(?:read back(?: (?:the |my )?measurements)?|readback|review|review draft|read it(?: back)?|read (?:the |my )?measurements(?: back)?|रीड बैक|रीडबैक)$/u.test(request)
      || /^(?:पढ़ो|(?:(?:नाप|माप|naap|nap|maap) )?(?:(?:पढ़ ?(?:कर|के)|padh? ?(?:kar|ke)) )?(?:सुनाओ|sunao))$/u.test(request)) {
    if (state.draft) return review(state);
    state.message = readback(state);
    state.lastIntent = 'readback';
    return state;
  }
  const agreement = /^(?:yes|haan|han|हाँ|हां|सब ठीक है|sab theek hai|sahi hai)$/u.test(commandWords);
  if (context.source === 'voice' && (agreement || /^(?:जी (?:हाँ|हां)|ji haan)$/u.test(commandWords))) {
    if (state.pendingConfirmation && state.draft) {
      state.lastIntent = 'review';
      state.message = 'To save this reviewed fitting, say “confirm”, “save it” or “पक्का”.';
      return state;
    }
    return refuse(state, 'Please review the fitting first. Say “read back”.');
  }
  if (!raw.includes('?') && (agreement || saveRequest(commandWords))) return commit(state, context);
  if (/^(?:show jobs|show orders|list jobs|list orders|all jobs|सभी काम|सभी ऑर्डर|सारे ऑर्डर|saare order|sab order|काम दिखाओ)$/u.test(text)) {
    state.message = state.orders.length ? `${state.orders.length} confirmed ${state.orders.length === 1 ? 'job' : 'jobs'}. ${state.orders.map(order => `${order.id}: ${order.customer}, ${garmentLabel(order)}, ${order.status}${order.dueDate ? `, due ${order.dueDate}` : ''}`).join('. ')}` : 'No confirmed jobs yet.';
    state.lastIntent = 'list';
    return state;
  }
  const repeat = repeatQuery(text);
  if (repeat !== null) {
    const target = repeat.query || selected(state)?.id;
    return target ? openOrder(state, target, 'repeat', context, repeat.garment) : refuse(state, 'Choose a confirmed job first. Say “repeat order N001”.');
  }
  if (/^(?:edit|edit selected|edit this|alter this|alter this order|नाप बदलो|इसी में बदलाव करो)$/u.test(text)) {
    const order = selected(state);
    return order ? openOrder(state, order.id, 'edit', context) : refuse(state, 'Open a confirmed job before editing it.');
  }
  // Match status commands before generic Hindi lookups ending in “खोलो”.
  if (!raw.includes('?')) {
    if (/^(?:mark ready|ready|job ready|तैयार|तैयार है|तैयार करो|taiyar|taiyar hai)$/u.test(request)) {
      return changeStatus(state, 'ready', context);
    }
    if (/^(?:mark (?:as )?delivered|delivered|डिलीवर (?:करो|कर दिया|हो गया)|(?:ग्राहक को )?दे दिया|grahak ko de diya)$/u.test(request)) {
      return changeStatus(state, 'delivered', context);
    }
    if (/^(?:reopen (?:order|job)|(?:ऑर्डर |आर्डर |काम )?(?:फिर से|दोबारा|दुबारा) खोलो|order dobara kholo)$/u.test(request)) {
      return changeStatus(state, 'reopen', context);
    }
  }
  let match = text.match(/^(?:show|find|open|retrieve|दिखाओ|खोलो|dikhao)\s+(.+)$/u);
  if (!match) match = text.match(/^(.+?)\s+(?:दिखाओ|dikhao|खोलो)$/u);
  if (match) return openOrder(state, match[1], 'open', context);
  match = text.match(/^(?:edit measurements|edit|alter|change order|सुधारो)\s+(.+)$/u)
    ?? text.match(/^(.+?)\s+(?:ka naap badlo|का नाप बदलो|में बदलाव करो)$/u);
  if (match) return openOrder(state, match[1], 'edit', context);
  // Only a confirmed dropdown action can clear existing dimensions. The
  // customer and job details remain and Undo restores the full previous draft.
  if (source === 'controls' && text.startsWith('garment ')) {
    const garment = garmentKey(text.slice(8));
    if (!garment || state.draft?.orderId || state.draft?.copiedFrom || (!state.draft && selected(state))) {
      return refuse(state, 'Choose a garment on a new fitting.');
    }
    if (state.draft?.garment === garment) {
      state.lastIntent = 'unchanged';
      state.message = garmentLabel(garment) + ' already selected.';
      return state;
    }
    remember(state);
    state.draft = { ...(state.draft ?? blankDraft()), garment, measurements: {} };
    state.pendingConfirmation = false;
    state.message = garmentLabel(garment) + ' selected. Speak the measurements.';
    log(state, 'draft', {fields: ['garment']}, context);
    return state;
  }
  const basis = parseBasis(commandWords);
  if (basis) {
    const target = state.draft ?? (selected(state) ? draftFromOrder(selected(state)) : null);
    if (!target) return refuse(state, 'Start or open a job before choosing a measurement basis.');
    if ((target.basis ?? 'unspecified') === basis) {
      state.message = `${basisNames[basis]} already selected.`;
      state.lastIntent = 'unchanged';
      return state;
    }
    remember(state);
    state.draft = { ...target, basis };
    state.pendingConfirmation = false;
    state.message = `${basisNames[basis]}. Numbers unchanged. Review before saving.`;
    log(state, 'basis', { basis }, context);
    return state;
  }
  const clearNote = /^(?:clear notes?|remove notes?|नोट हटाओ|नोट हटाएँ|note hatao)$/u.test(commandWords);
  if (clearNote || note) {
    const target = state.draft ?? (selected(state) ? draftFromOrder(selected(state)) : null);
    if (!target) return refuse(state, 'Start or open a job before adding a note.');
    const content = clearNote ? '' : note[1].trim();
    if (content.length > 300) return refuse(state, 'Keep the job note under 300 characters.');
    if (/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(content)) {
      return refuse(state, 'Please use a single line of plain text for the job note.');
    }
    remember(state);
    state.draft = { ...target, notes: content };
    state.pendingConfirmation = false;
    state.message = clearNote ? 'Draft note cleared. Review before saving.' : 'Note added to the draft. Review before saving.';
    log(state, 'draft', { fields: ['notes'] }, context);
    return state;
  }

  // A bare value is valid only as an immediate answer to a question about
  // one field. Unqualified deltas can also refer to the last single change.
  const lastChange = state.lastIntent === 'draft' && state.draft ? state.audit.at(-1)?.detail?.change : null;
  let replacement = null;
  const active = state.draft ?? selected(state);
  const explicit = garmentMentions(text);
  const garment = explicit[0]?.key ?? garmentOf(active);
  const permitted = fieldsFor(garment);
  const fieldNames = () => permitted.map(f => f.label.toLowerCase()).join(', ');
  if (unsupportedMeasurementScope(text, garment)) {
    return refuse(state, 'For ' + garmentLabel(garment) + ' give ' + fieldNames() + '. Nothing was changed.');
  }
  let found = markers(text, garment);
  // “New sari for Ravi, sari ki lambai 216” and “pant length 40” on
  // an existing pants order refer to the same garment, not a second one.
  for (const item of explicit.slice().reverse()) {
    const field = found.find(f => f.index >= item.end);
    if (!field || !/^(?:ki|ka|ke|की|का|के)?$/u.test(text.slice(item.end, field.index).trim())) continue;
    const beginning = trimClause(text.slice(0, item.index));
    if (!beginning && !active && field.index > item.end) {
      text = item.label + ', ' + text.slice(field.index);
    } else if ((active?.garment === item.key && !beginning) || item.index > explicit[0].index) {
      text = text.slice(0, item.index) + text.slice(field.index);
    }
  }
  if (explicit.length) found = markers(text, garment);
  const corrected = !pendingField && !pendingAdjustment && found.at(-1)?.end === text.length
    ? valueFirstList(text, found, garment) : foldCorrections(text, found);
  if (corrected !== text) {
    text = corrected;
    found = markers(text, garment);
  }
  // “Actually, sleeve a quarter shorter” and its Hindi equivalent must use
  // the original sleeve, even when the recognizer splits the two phrases.
  if (lastChange && found.length === 1 && found[0].key === lastChange.key &&
      /^(?:actually|no|i mean|sorry|सॉरी|नहीं|नहि|nahi|nahin|मतलब)$/u.test(trimClause(text.slice(0, found[0].index)))) {
    const revised = parseSingleMeasurement(trimClause(text.slice(found[0].end)).replace(correctionFiller, ''),
      lastChange.before, undefined, lastChange.direction, maxInches(garment,lastChange.key));
    if (revised.error) {
      state.pendingField = lastChange.key;
      state.pendingCheck = { key: lastChange.key, before: state.draft.measurements[lastChange.key], proposed: null };
      return refuse(state, revised.error + ' Say the final ' + lastChange.key + ' in inches.');
    }
    replacement = { ...lastChange, direction: revised.direction };
    text = lastChange.key + ' ' + revised.value;
    found = markers(text, garment);
  }
  if (pendingAdjustment && found.length === 1 && found[0].index === 0 && found[0].end === text.length && found[0].key !== 'dueDate') {
    text += ` ${pendingAdjustment}`;
  } else if (!found.length && (state.draft || selected(state))) {
    const answer = text.match(/^(?:actually|no|i mean|sorry|सॉरी|नहीं|नहि|nahi|nahin|मतलब)[,\s]+(.+)$/u);
    if (answer && lastChange) {
      const corrected = parseSingleMeasurement(answer[1].replace(correctionFiller, ''), lastChange.before, undefined, lastChange.direction, maxInches(garment,lastChange.key));
      if (corrected.error) {
        state.pendingField = lastChange.key;
        return refuse(state, `${corrected.error} Say the final ${lastChange.key} in inches.`);
      }
      replacement = { ...lastChange, direction: corrected.direction };
      text = `${lastChange.key} ${corrected.value}`;
    } else {
      const value = parseSingleMeasurement(text, undefined, undefined, 0, maxInches(garment,pendingField));
      if (pendingField && (!value.error || value.direction)) text = `${pendingField} ${text}`;
      else if (value.direction && lastChange) text = `${lastChange.key} ${text}`;
      else if (value.direction) {
        state.pendingAdjustment = text;
        return refuse(state, 'Which measurement should change? Say ' + fieldNames() + '.');
      }
    }
    found = markers(text, garment);
  }
  if (found.some(marker => ['sleeve','shoulder','inseam','thigh','knee','bottom','armhole'].includes(marker.key))
    && /\b(?:left|right|baaya|daaya|baaye|daaye|baayan|daayan)\b|(?:^|\s)(?:बायाँ|बायां|बायें|बाएं|बायीं|बाईं|बाया|दायाँ|दायां|दायें|दाएं|दायीं|दाईं|दाया|दाहिना|दाहिनी)(?:\s|$)/u.test(text)) {
    return refuse(state, 'This ' + garmentLabel(garment).toLowerCase() + ' template uses one shared value for left/right measurements. Keep differences in a note. Nothing was changed.');
  }
  // When the garment also prefixes a field label (“new sari drop 42”),
  // retain it in the header as well as in the compound measurement.
  let cut = found[0]?.index;
  if ((cut > 0 || !active) && explicit[0] && explicit[0].index === cut && found[0].end > explicit[0].end) cut = explicit[0].end;
  const head = parseHead(found.length ? beforeLabel(text.slice(0, cut)) : text);
  if (head.error) return refuse(state, head.error);
  const fillingFor=state.draft?.customer || (!state.draft && selected(state)?.customer);
  if (!head.newOrder && head.customer && fillingFor && context.source!=='controls' &&
      normalize(fillingFor) !== normalize(head.customer)) {
    return refuse(state, 'A different customer is selected. Start a new order for this fitting or edit the selected order first.');
  }
  if (head.delta && found.filter(marker => marker.key !== 'dueDate').length > 1) {
    return refuse(state, 'Please say a separate direction for each measurement.');
  }
  if (!found.length && !head.newOrder && head.customer === undefined) return refuse(state, 'No supported action was found. Please say a field and an exact measurement.');
  const current = state.draft;
  if (head.newOrder && current && (current.orderId || current.copiedFrom || current.notes || current.dueDate ||
    (current.basis && current.basis !== 'unspecified') || Object.keys(current.measurements).length ||
    (head.customer && current.customer && normalize(head.customer) !== normalize(current.customer)))) {
    return refuse(state, 'An unconfirmed draft is already open. Save it or say “discard draft” before starting another.');
  }
  const candidate = head.newOrder ? blankDraft(head.garment ?? current?.garment) :
    current ? clone(current) : selected(state) ? draftFromOrder(selected(state)) : null;
  if (!candidate) return refuse(state, 'Start a job first: “new kurta for Ravi”. No measurements were changed.');
  if (candidate.garment !== garment && (explicit.length || found.some(m => m.key !== 'dueDate'))) {
    return refuse(state, 'Name one garment and its measurements at a time. No measurements were changed.');
  }
  const prior = current ?? candidate;
  const previousName = prior.customer;
  if (head.customer !== undefined) candidate.customer = head.customer || current?.customer || '';
  if (prior.mobile && (!previousName || normalize(previousName) === normalize(candidate.customer))) {
    candidate.mobile = prior.mobile;
  } else delete candidate.mobile;
  if (found.some(m => m.key !== 'dueDate' && !fieldsFor(candidate).some(f => f.key === m.key))) {
    return refuse(state, 'Check the measurement labels for ' + garmentLabel(candidate) + '. Nothing was changed.');
  }
  const problems = [];
  const updates = [];
  const seen = new Set();
  let changeDetail;
  let check;
  for (let i = 0; i < found.length; i += 1) {
    const marker = found[i];
    const next = found[i + 1];
    let clause = text.slice(marker.end, next?.index ?? text.length);
    // A trailing conjunction alone can be a clipped fraction ("22 and …").
    if (next) clause = beforeLabel(clause);
    if (seen.has(marker.key)) { problems.push(`You named ${marker.key === 'dueDate' ? 'the due date' : marker.key} more than once. Say its final value once.`); continue; }
    seen.add(marker.key);
    if (marker.key === 'dueDate') {
      const parsed = parseDate(clause, context.now);
      if (parsed.error) problems.push(parsed.error);
      else { candidate.dueDate = parsed.value; updates.push('due date'); }
    } else {
      const before = candidate.measurements[marker.key];
      const parsed = parseMeasurement(clause, before, head.delta, maxInches(candidate, marker.key));
      if (parsed.error) {
        if (found.length === 1 && !head.newOrder) {
          state.pendingField = marker.key;
          if (Number.isFinite(before)) {
            state.pendingCheck = { key: marker.key, before, proposed: null };
          }
        }
        const label = fieldsFor(candidate).find(field => field.key === marker.key).label;
        problems.push(`${label}: ${parsed.error}${state.pendingField ? ` Say the final ${marker.key} in inches.` : ''}`);
      } else {
        if (!check && !restated && largeChange(before, parsed.value)) {
          check = { key: marker.key, before, proposed: parsed.value };
          if (found.length > 1) check.multiple = true;
        }
        candidate.measurements[marker.key] = parsed.value;
        updates.push(marker.key);
        if (found.length === 1 && !head.newOrder && head.customer === undefined) {
          changeDetail = replacement ?? { key: marker.key, before, direction: parsed.direction };
        }
      }
    }
  }
  if (problems.length) return refuse(state, problems);
  if (check) return askCheck(state, check);
  if (!head.newOrder && JSON.stringify(candidate) === JSON.stringify(state.draft)) {
    state.message = 'Those values already match the draft. Say “read back” to review them.';
    state.lastIntent = 'unchanged';
    return state;
  }
  if (!replacement) remember(state);
  state.draft = candidate;
  if (head.newOrder) state.selectedOrderId = null;
  state.pendingConfirmation = false;
  const missing = missingFields(candidate);
  const labelFor = key => fieldsFor(candidate).find(f => f.key === key).label.toLowerCase();
  const change = updates.length ? `${updates.map(field => field === 'due date' ? `Due ${candidate.dueDate || 'not set'}` : `${labelFor(field)} ${prettyNumber(candidate.measurements[field])}`).join(' · ')}.` : '';
  state.message = `${head.newOrder ? `New ${garmentLabel(candidate).toLowerCase()} draft${candidate.customer ? ` for ${candidate.customer}` : ''}.` : `Draft updated${candidate.orderId ? ` for version ${candidate.baseVersion + 1}` : ''}.`} ${change} ${missing.length ? `Still needed: ${missing.join(', ')}.` : 'Say “read back”, then “confirm” to save.'}`.replace(/\s+/g, ' ').trim();
  log(state, 'draft', { fields: updates, newOrder: !!head.newOrder, ...(changeDetail ? { change: changeDetail } : {}),
    ...(restated ? { restated: restated.key } : {}) }, context);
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
