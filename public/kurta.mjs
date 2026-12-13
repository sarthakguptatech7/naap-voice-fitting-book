// Front-view technical flat. The guides mark measuring points, independent of size.
const measures = {
  length:   { en: 'Length', hi: 'लंबाई', guide: [98, 21, 98, 256], icon: 'M13 4V29M11.5 4h3M11.5 29h3' },
  chest:    { en: 'Chest', hi: 'छाती', guide: [64, 82, 176, 82], icon: 'M9.5 11.5h13M9.5 10v3M22.5 10v3' },
  waist:    { en: 'Waist', hi: 'कमर', guide: [66.5, 122, 173.5, 122], icon: 'M10 16h12M10 14.5v3M22 14.5v3' },
  shoulder: { en: 'Shoulder', hi: 'कंधा', guide: [71, 30, 169, 30], icon: 'M10 5.5h12M10 4v3M22 4v3' },
  sleeve:   { en: 'Sleeve', hi: 'आस्तीन', guide: [169, 30, 214.5, 163], icon: 'M22 5.5l5.5 13M20.6 6.1l2.8-1.2M26.1 19.1l2.8-1.2' }
};

const pair = shape => shape + `<g transform="translate(240 0) scale(-1 1)">${shape}</g>`;

const sleeve = `
  <path fill="#dbe8e0" d="M71 30C57 34 53 40 47 56L11 158 40 168Q51 125 64 81L79 54Z"/>
  <path fill="#adc6b8" opacity=".48" stroke="none" d="M63 49Q57 69 51 78L59 71 43 103 55 87 32 158 40 161 65 78Z"/>
  <path fill="#f1f6f0" stroke="none" d="M57 45Q48 54 35 103L45 80ZM45 93L23 150 29 149Z"/>
  <path stroke-width=".75" stroke="#829f90" d="M61 71Q51 78 46 88M58 81L49 94M55 44Q51 51 49 59"/>
  <path fill="#e6efe7" stroke-width="1" d="M16 144L44 153 40 168 11 158Z"/>
  <path stroke="#6c8d7e" stroke-width=".8" stroke-dasharray="1.5 2.2" d="M14 156L38 164M18 147L41 155"/>
  <path stroke="#648576" stroke-width=".9" d="M36 150L42 127M39 151L43 134"/>
  <circle cx="35.5" cy="159" r="1.6" stroke-width=".9" fill="#f5d29f"/>`;

const edge = `
  <path fill="#adc9b9" opacity=".36" stroke="none" d="M71 31Q58 55 70 95L66 82 73 114Q68 143 67 174L66 143 58 253 67 254 72 188 76 231 76 166 72 177 76 110 74 90 90 110 70 76Q64 48 71 31Z"/>
  <path fill="#a0bfae" opacity=".32" stroke="none" d="M70 73L93 90 73 79ZM73 83L84 98 73 89Z"/>
  <path stroke="#769684" stroke-width=".85" d="M71 30Q53 59 64 81M65 79Q71 83 78 91M70 153L73 124M72 32L96 24"/>
  <path stroke="#7f9c8f" stroke-dasharray="1.7 2.6" stroke-width=".85" d="M73 32Q57 59 67 81M66 81Q72 115 67 151L60 252"/>
  <path fill="#b6cbbf" stroke="#577a68" stroke-width="1" d="M62 184L54 254 57 254Z"/>
  <path stroke="#618372" stroke-width="1" d="M60.5 182L65 182"/>`;

const collar = `
  <path fill="#ccdcd2" stroke-width="1.3" d="M99 21L100 14C102 6 138 6 140 14L141 21Q140 31 120 35Q100 31 99 21Z"/>
  <path fill="#b5cdbf" stroke-width="1" d="M100 16Q120 9 140 16Q135 26 120 29Q104 26 100 16Z"/>
  <path fill="#f5eee0" stroke="#789282" stroke-width=".75" d="M114 17Q120 16 126 17V21H114Z"/>
  <path fill="#d2e2d8" stroke="#87a596" stroke-width=".85" d="M114 30H127V98L121 104 114 98Z"/>
  <path fill="#edf4ed" stroke="#547a68" stroke-width="1" d="M114 28H125V96L120 101 114 96Z"/>
  <path stroke-width=".7" stroke="#749583" stroke-dasharray="1.3 2" d="M116.5 32V94L120 97 123 94V32"/>
  ${pair(`<path stroke-width="1.35" fill="#eaf2e9" d="M100 14Q103 20 115 22Q118.5 23 118.5 27V33Q103 32 98.5 21Z"/>
    <path stroke="#789686" stroke-width=".75" stroke-dasharray="1.2 1.8" d="M101 20Q106 28 116 28"/>`)}
  ${[34, 53, 72, 91].map(y => `<circle cx="120" cy="${y}" r="2.25" stroke="#53705e" stroke-width=".95" fill="#efc28a"/>`).join('')}`;

const garment = `<g stroke="#315b4d" stroke-width="1.65" fill="none" stroke-linecap="round" stroke-linejoin="round">
  ${pair(sleeve)}
  <path fill="#c8dbd0" stroke-width="1.25" d="M62 183H178L186 254Q120 267 54 254Z"/>
  <path fill="#e4eee7" d="M98.5 21L71 30Q53 59 64 81Q68 111 65 144L57 254Q120 260 183 254L175 144Q172 111 176 81Q187 59 169 30L141.5 21Z"/>
  ${pair(edge)}
  <g stroke="none">
    <path fill="#f4f9f4" opacity=".8" d="M85 47L95 37 79 76ZM83 234Q84 192 93 142L89 214 92 251 82 253ZM147 109L153 207 158 241 151 232Z"/>
    <path fill="#b4cdbc" opacity=".38" d="M79 250L83 209 84 250ZM90 254L99 179 95 251ZM144 254L141 169 150 253ZM157 177L162 247 158 233Z"/>
  </g>
  <path stroke-width=".9" stroke="#67907e" stroke-dasharray="1.6 2.5" d="M60 249Q120 255 180 249"/>
  ${collar}
</g>`;

function guide([x, y, endX, endY]) {
  const angle = Math.atan2(endY - y, endX - x) * 180 / Math.PI;
  const length = Math.hypot(endX - x, endY - y);
  return `<g transform="translate(${x} ${y}) rotate(${angle})" stroke-linecap="round" stroke="#e45124" fill="#e45124">
    <path stroke="#fff" stroke-width="4" opacity=".85" d="M0 0H${length}"/>
    <path stroke-width="2.3" d="M0 0H${length}M0 -6V6M${length} -6V6"/>
    <circle r="3.6" stroke="white" stroke-width="1.2"/>
    <circle cx="${length}" r="3.6" stroke="white" stroke-width="1.2"/>
  </g>`;
}

export function kurtaDiagram(active, values, hi) {
  const field = Object.hasOwn(measures, active) ? measures[active] : null;
  let description = hi ? 'कुर्ता' : 'Kurta';
  if (field) {
    const inches = values?.[active];
    description += ' · ' + (hi ? field.hi : field.en);
    if (Number.isFinite(inches)) description += ' ' + inches + (hi ? ' इंच' : ' inches');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="kurta-diagram" viewBox="0 0 240 270" role="img" aria-label="${description}">
    ${garment}${field ? guide(field.guide) : ''}
  </svg>`;
}

export function measurementGlyph(key) {
  const field = Object.hasOwn(measures, key) ? measures[key] : null;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="measurement-glyph" aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="#234d42" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">
    <path d="M13.5 4L10 5.5Q7.5 6 6.5 9L3 18 6.5 19.5 9.5 11.5Q10.5 16 9 29Q16 30 23 29Q21.5 16 22.5 11.5L25.5 19.5 29 18 25.5 9Q24.5 6 22 5.5L18.5 4"/>
    <path d="M13.5 4V2.8Q16 1.6 18.5 2.8V4Q18.5 6 16 6.5Q13.5 6 13.5 4ZM16 6.5V10" stroke-width="1.2"/>
    ${field ? `<path d="${field.icon}" stroke="#dd6031" stroke-width="2"/>` : ''}
  </svg>`;
}

export function emptyBookArt() {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="empty-book-art" width="188" height="98" viewBox="0 0 200 104" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    <g fill="#654f2a">
      <ellipse opacity=".075" cx="78" cy="83" rx="71" ry="11"/>
      <ellipse opacity=".08" cx="56" cy="84" rx="39" ry="9"/>
      <ellipse opacity=".12" cx="126" cy="78" rx="31" ry="6"/>
      <path opacity=".1" d="M106 77Q119 72 137 84T190 89Q169 107 139 90Q122 80 106 82Z"/>
    </g>
    <g transform="rotate(-8 117 42)" stroke="#544a37" stroke-width="1.2">
      <path fill="#c98646" d="M93 69H141V74A24 8 0 0 1 93 74Z"/>
      <ellipse cx="117" cy="69" rx="24" ry="8" fill="#edbd7c"/>
      <path fill="#b97c43" d="M103 18H131V69A14 5 0 0 1 103 69Z"/>
      <path fill="#194e40" stroke="#153e34" d="M96 22Q96 18 103 18H131Q138 18 138 23V62C138 73 96 73 96 62Z"/>
      <path fill="#387461" stroke="none" d="M101 23Q107 25 113 25V69Q106 69 101 66Z"/>
      <path fill="#113f34" stroke="none" d="M125 24Q136 23 138 20V62Q135 67 125 68Z"/>
      <g fill="none" stroke-width=".85">
        <path stroke="#123c32" d="M96 23C96 32 137 35 138 23M96 29Q109 38 138 30M96 33Q111 42 138 37M96 37Q120 50 138 41M96 46Q123 55 138 47M96 50Q107 57 138 54M96 59Q117 69 138 59"/>
        <path stroke="#7fab91" opacity=".75" d="M97 23Q103 29 123 29M96 26Q114 37 137 26M96 30Q104 36 120 36M101 35Q117 42 138 33M96 41Q116 52 137 42M96 48Q104 53 117 54M96 54Q111 65 137 56M97 60Q116 72 137 61"/>
        <path stroke="#b4c7a1" opacity=".76" d="M100 27L111 29M101 38Q109 42 123 42M97 44Q114 50 132 42M99 54Q103 56 115 57M105 65L110 66"/>
        <path stroke="#123c32" stroke-width="1.25" d="M96 57Q113 55 138 32M96 37Q118 40 138 51"/>
        <path stroke="#79a889" d="M97 56Q118 51 137 31M96 36Q118 39 138 50"/>
      </g>
      <path fill="#d99555" d="M93 13H141V18A24 8 0 0 1 93 18Z"/>
      <path stroke="#f5c479" fill="none" d="M96 19Q103 24 115 24"/>
      <ellipse cx="117" cy="13" rx="24" ry="8" fill="#f6d6a0"/>
      <ellipse cx="117" cy="13" rx="19.5" ry="5.5" stroke="#b77b45" stroke-width=".8" fill="none"/>
      <ellipse cx="117" cy="13" rx="6.8" ry="2.9" fill="#936137"/>
      <path fill="#4e402a" stroke="none" d="M111 14Q117 11 123 14Q122 10 117 10Q111 10 111 14Z"/>
    </g>
    <path fill="none" stroke="#245843" stroke-width="1.55" d="M135 33C148 26 146 60 164 60C183 60 184 42 173 42C158 42 164 67 191 64"/>
    <g stroke="#805221" stroke-width="1.05">
      <path fill="#c58a36" d="M12 59A40 14 0 0 1 92 59V76H12Z"/>
      <ellipse fill="#f8d47f" cx="52" cy="59" rx="40" ry="14"/>
      <g fill="none" stroke-width="1.15" stroke="#ab7025">
        <ellipse cx="52" cy="59" rx="35" ry="12"/>
        <ellipse cx="52" cy="59" rx="29.5" ry="10"/>
        <ellipse cx="52" cy="59" rx="24" ry="8"/>
        <ellipse cx="52" cy="59" rx="18.5" ry="6"/>
      </g>
      <ellipse cx="52" cy="59" rx="13" ry="4.2" fill="#af6d26"/>
      <path stroke="#734a1b" fill="none" d="M42 61Q46 56 63 57"/>
      <path fill="#f1b744" d="M12 59C12 83 69 74 104 62C139 50 148 90 182 72V90C148 108 139 68 104 80C69 92 12 101 12 77Z"/>
      <g stroke="none">
        <path fill="#d08b25" d="M13 65Q16 71 28 74V91Q15 88 13 77ZM130 63Q139 66 147 71V89Q136 82 130 81Z"/>
        <path fill="#ffcf64" d="M33 74Q41 75 58 73V90Q49 92 33 91ZM102 63Q114 59 120 60V77Q111 76 102 80ZM158 76Q164 78 171 76V93Q163 95 158 93Z"/>
      </g>
      <path fill="none" stroke="#ffe399" stroke-width="1.5" d="M14 67C25 84 74 74 104 63.5C139 51.5 148 91.5 182 73.5"/>
      <g stroke="#473d26" fill="none">
        <path stroke-width="1.65" d="M18.2 70.5v11M41.2 75v11M72.8 71.3v11M104 63v11M132.2 64.2v11M154.4 75.6v11M182 73v11"/>
        <path stroke-width="1.2" d="M14.9 68v5M22.7 72.5v5M28.1 74v8M34.3 74.8v5M48.7 74.7v5M56.5 74v8M64.6 72.8v5M81 69.5v5M89 67.5v8M96.7 65.3v5M112.2 61v5M119.6 60.7v8M126.2 62v5M137.9 67v5M143.4 70.2v8M148.8 73.1v5M160.4 77.2v5M166.8 77.6v8M174 76.3v5"/>
        <path stroke-width=".85" d="M13.6 66v3M16.4 69v3M20.3 71.7v3M25.3 73.5v3M31.1 74.5v3M37.7 75v3M44.9 75v3M52.5 74.4v3M60.5 73.4v3M68.7 72.1v3M76.9 70.4v3M85 68.5v3M92.9 66.4v3M100.4 64.1v3M108.2 61.7v3M116 60.6v3M123 61.2v3M129.3 62.9v3M135.1 65.5v3M140.6 68.6v3M146.1 71.7v3M151.6 74.5v3M157.4 76.6v3M163.5 77.6v3M170.3 77.1v3M177.9 74.9v3"/>
      </g>
      <path fill="#ba8033" d="M179 73L186 70V88L179 92Z"/>
      <path fill="none" stroke="#ffdf8c" d="M180.5 74L184.5 72V80"/>
      <ellipse fill="#f9e6ae" cx="182.5" cy="81" rx="1.3" ry="1.8"/>
    </g>
  </svg>`;
}
