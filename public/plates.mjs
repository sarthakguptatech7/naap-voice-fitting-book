// Front-view tailoring flats. The registration points are landmarks on the
// drawing, never a customer's dimensions or a cutting pattern.
import { kurtaDiagram, measurementGlyph } from './kurta.mjs';
import { fieldsFor, garmentLabel, validGarment } from './garments.mjs';

const ink = '#315b4d', thread = '#769184', lawn = '#e3eee6', light = '#f7fbf5',
  shade = '#abc8b9', deep = '#7aa893', gold = '#ebc98e', braid = '#aa7740';
const path = (d, fill = 'none', stroke = ink, width = 1.65) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const wash = (d, fill = shade, opacity = .52) =>
  `<path d="${d}" fill="${fill}" opacity="${opacity}" stroke="none"/>`;
const seam = (d, color = thread, width = .9) => path(d, 'none', color, width);
const stitch = (d, color = thread) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width=".85" stroke-dasharray="1.5 2.2"/>`;
const button = (x,y,r = 2) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="${ink}" stroke-width=".9" fill="${gold}"/>`;
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const pair = part => part + `<g transform="translate(240 0) scale(-1 1)">${part}</g>`;
const flower = (x,y) => `<g transform="translate(${x} ${y})">${path('M0 -4Q4 0 0 4Q-4 0 0 -4ZM-4 0Q0 -3 4 0Q0 3 -4 0Z',gold,braid,.65)}</g>`;

function ruler(coords, small) {
  const x=coords[0],y=coords[1],a=coords.at(-2),b=coords.at(-1);
  const line='M'+coords.join(' ');
  const tick=(u,v,w,z)=>{
    const factor=(small?11:6)/Math.hypot(u-w,v-z);
    const dx=+((v-z)*factor).toFixed(1),dy=+((w-u)*factor).toFixed(1);
    return `M${u-dx} ${v-dy}l${dx*2} ${dy*2}`;
  };
  return `<g stroke-linecap="round" stroke-linejoin="round" stroke="#e45124" fill="none">
    <path stroke="#fff" stroke-width="${small?24:4}" opacity=".9" d="${line}"/>
    <path stroke-width="${small?16:2.3}" d="${line}${tick(x,y,coords[2],coords[3])}${tick(a,b,coords.at(-4),coords.at(-3))}"/>
    ${small?'':`<g fill="#e45124" stroke="white" stroke-width="1.2"><circle cx="${x}" cy="${y}" r="3.6"/>
      <circle cx="${a}" cy="${b}" r="3.6"/></g>`}
  </g>`;
}

// A ready-to-wear sari is shown with its pallu loosely draped over the shoulder.
function sari() {
  const skirt='M83 93Q76 113 78 147L57 244Q96 261 183 249L159 128 156 92Z';
  const blouse='M100 13Q117 59 139 13L166 20Q179 23 185 38L196 65 174 75 166 57 160 81Q120 87 77 81L73 55 63 75 39 65 54 32Q58 22 70 21Z';
  const veil='M149 13L168 18Q167 41 174 66L198 187Q176 197 146 192L146 73Z';
  const pleats='M107 105Q106 168 78 252Q109 261 150 254Q127 148 126 103Z';
  const wrap='M147 13Q131 42 84 80L80 106Q93 91 103 92Q150 105 164 59L168 18Z';
  const silhouette=veil+skirt+blouse+wrap;
  const detail = path(veil,'#b7d1c5')
    + wash('M173 89L189 188 165 182Z',deep)
    + path('M168 18Q167 41 174 66L198 187 190 189 165 64Z',gold,braid,.9)
    + seam('M151 180Q175 186 195 178M152 183Q174 189 196 181',braid)
    + repeat(6,i=>seam(`M${170+i*5} ${193-i}l2 6`,braid,1.5))
    + path(blouse,'#82ad98')
    + wash('M73 26Q66 54 77 80L92 82 78 65 81 51Z',ink,.22)
    + seam('M72 21Q66 41 74 57M80 75Q120 81 159 75M96 14Q115 67 142 16',ink)
    + path('M42 58L66 68 63 75 39 65Z M193 58L171 68 174 75 196 65Z',gold,braid,1)
    + stitch('M44 55L67 65M94 16Q113 71 144 19',light)
    + flower(89,43)+flower(102,57)+flower(61,49)+flower(175,49)
    + path(skirt,lawn)
    + wash('M82 100L79 134 79 159 60 242 72 244 94 156 82 182 89 127 118 113Z')
    + wash('M144 105Q158 174 169 245L182 249 160 128 156 92Z')
    + wash('M143 134L163 243 154 195 149 205Z',light,.95)
    + path('M61 229Q107 246 180 234L183 249Q103 261 57 244Z',gold,braid,.9)
    + seam('M59 240Q112 256 181 245M63 226Q107 242 179 230',braid)
    + path(pleats,'#d5e7dc')
    + repeat(6,i=>{
      const x=109+i*3, end=80+i*12, y=(i===0||i===5)?252:256;
      return wash(`M${x} 110L${end} ${y}l6 1Z`,deep,.42)
        +seam(`M${x} 121L${end} ${y}`)
        +wash(`M${x} 131L${end+7} ${y}l3 -1Z`,light,.8);
    })
    + path('M83 237Q110 244 147 239L150 254Q109 261 78 252Z',gold,braid,1)
    + repeat(7,i=>seam(`M${84+i*10} 241l${-3+i} 13`,braid,.65))
    + repeat(5,i=>flower(92+i*12,227+(i<2?i*2:4)))
    + path('M82 89Q123 94 164 61L159 116Q104 113 80 162Q90 132 110 110L80 136Z','#cee4d6')
    + wash('M81 135Q126 78 164 69L161 88Q119 95 81 135Z',deep,.55)
    + seam('M84 118Q122 84 161 76M93 136Q120 101 160 97M86 108Q122 81 138 82')
    + path('M79 164Q100 107 158 102L159 116Q118 115 79 164Z',gold,braid,1)
    + seam('M86 153Q117 112 158 112',braid,.8)
    + path(wrap,lawn)
    + wash('M159 16Q140 63 83 95Q112 75 142 66Q152 45 159 16Z')
    + seam('M153 15Q131 69 82 89M164 22Q152 83 90 94M148 61Q135 76 112 82')
    + path('M146 13Q131 42 83 80L81 91Q143 49 153 15Z',gold,braid,1)
    + seam('M150 14Q133 49 83 85M167 17Q160 86 108 91',braid,1)
    + flower(134,65)+flower(148,47)+flower(115,78);
  return {silhouette,detail,guides:{waist:[82,99,158,99],drop:[111,99,111,255],pallu:[164,18,169,67,193,188],
    shoulder:[67,21,168,21],bust:[75,61,167,61],hip:[78,132,160,132]}};
}

function drape(id) {
  const dhoti=id==='dhoti', formal=id==='mundu';
  const cloth = dhoti
    ? 'M64 27Q34 115 42 184L51 243Q78 256 103 244L120 133 138 246Q164 255 190 241Q214 149 177 27Z'
    : 'M68 27Q49 104 55 164L49 247Q119 261 191 247L184 153Q190 83 172 27Z';
  const belt='M66 14Q120 18 174 14L177 31Q120 43 63 31Z';
  const bodyColor=id==='lungi'?'#d0e1e7':'#f6f2de', foldColor=id==='lungi'?'#7a99b6':'#c9bd90';
  const trim = id==='lungi'?'#476577':braid;
  const panel=dhoti?'M65 29Q42 127 119 166L123 126Q103 92 121 31Z':'M65 29Q85 115 85 252Q112 258 127 250L119 32Z';
  const detail = path(cloth,bodyColor)
    + (dhoti
      ? pair(wash('M51 83Q23 180 110 209L116 166Q57 137 51 83Z',foldColor)
        +wash('M47 168Q64 216 108 222L105 235Q62 218 47 168Z',foldColor,.8)
        +wash('M53 85Q52 128 111 163Q69 133 53 85Z',foldColor)
        +seam('M44 122Q48 174 111 192M43 146Q55 188 110 208M45 181Q60 221 104 235',trim)
        +path('M50 229Q75 243 106 231L103 244Q78 256 51 243Z',gold,trim,.9)
        +seam('M54 238Q76 247 102 241',trim))
      : pair(wash('M69 37Q46 119 57 178L50 245 71 246 65 134 78 204Z',foldColor,.5)
        +wash('M79 60L77 186 88 221Z',light,.75)
        +seam('M66 77Q57 123 62 182M66 200L68 235M100 62L98 195',trim,.75))
        +(formal?'':repeat(10,i=>seam(`M${59+i*13.5} ${i===0||i===9?78:36}L${57+i*14} 230`,trim,.6))
          +repeat(13,i=>seam(`M${i<3?65:58} ${50+i*15}q60 9 ${i<3?110:124} 0`,trim,i%3===0?1.4:.6)))
        +path('M50 231Q120 244 190 231L191 247Q120 261 49 247Z',formal?gold:'#89aeb7',trim,.9)
        +seam('M52 243Q120 256 188 243M53 228Q120 241 187 228',trim))
    + path(panel,bodyColor)
    + (dhoti
      ? wash('M65 34Q78 124 117 144L116 161Q57 120 65 34Z',foldColor)
        +path('M114 38Q66 123 90 246L129 257Q133 174 132 97L119 36Z','#fffbe9')
        +seam('M85 93Q94 131 115 147M65 50Q65 107 100 143',trim)
        +repeat(4,i=>wash(`M116 56Q${76+i*15} 144 ${90+i*10} ${244+i*3}l5 1Q${88+i*14} 159 116 56Z`,foldColor,.7))
        +path('M91 232L130 243 129 257 90 246Z',gold,braid,.8)
        +path('M110 37Q153 73 186 60L180 32Z','#fffbe9')
        +path('M118 40Q135 53 173 35Q166 60 124 60L116 53Z',gold,braid,.9)
      : wash('M70 39L90 249 104 250 94 138 98 192 87 39Z',foldColor)
        +path('M109 38L119 34 127 250 116 252Z',formal?gold:'#89aeb7',trim,1)
        +seam('M77 41L98 246M112 42L120 246',trim)
        +stitch('M105 42L112 249',trim)
        +seam('M86 239L115 241M86 246L115 248',trim,1.3))
    + path(belt,bodyColor)+seam('M69 23Q117 30 172 23M85 31L106 30',trim)
    + (dhoti?path('M104 20Q127 30 130 16L139 33 125 43 113 36Z',gold,trim,1):'');
  return {silhouette:cloth+belt,detail,guides:{waist:[66,21,174,21],hip:[55,84,185,84],drop:[79,20,79,247]}};
}

// Waistband, hip, knee and hem landmarks determine each trouser profile.
// [outer hip, crotch height, outer knee, inner knee, outer hem, inner hem]
const cuts = {
  pants:    [48,81,48,110,45,103], trousers:[51,78,57,108,57,99],
  jeans:    [54,75,56,105,50,95], chinos:[52,79,50,108,61,102],
  shorts:   [45,104,39,111,39,111], pyjama:[43,90,44,111,43,109],
  salwar:   [29,108,36,112,56,99], churidar:[45,88,60,108,61,90],
  patiala:  [21,133,23,114,51,100], palazzo:[46,86,31,116,15,115],
  leggings: [53,81,60,105,59,86], sharara:[45,82,36,115,10,114],
  gharara:  [50,83,54,110,12,115], joggers:[40,86,44,109,61,94],
};
function lowers(id) {
  const [hip,rise,ko,ki,lo,li] = cuts[id];
  const shorts=id==='shorts', jeans=id==='jeans', cuff=['salwar','joggers','patiala','churidar'].includes(id);
  const gather=['patiala','salwar'].includes(id), flare=['sharara','gharara'].includes(id), ruffle=id==='gharara';
  const casual=['pyjama','joggers','salwar','churidar','patiala','sharara','gharara','leggings','palazzo'].includes(id);
  const [top,hem]=shorts?[46,221]:[14,253], knee=shorts?202:155;
  const color=jeans?'#bbd1de':id==='chinos'?'#eee0c6':id==='trousers'?'#d6dfda':id==='joggers'?'#bdd4c9':flare?'#faead8':lawn;
  const dark=jeans?'#6d96ae':id==='chinos'?'#c9ae81':flare?'#d9b085':shade;
  const seamColor=jeans?'#96794c':flare?braid:thread;
  const leg=`M62 ${top}Q${hip} ${top+25} ${hip} ${rise-13}L${ko} ${knee} ${lo} ${hem}Q${(lo+li)/2} ${hem+4} ${li} ${hem}L${ki} ${knee} 120 ${rise}`;
  const silhouette=leg+`L${240-ki} ${knee} ${240-li} ${hem}Q${240-(lo+li)/2} ${hem+4} ${240-lo} ${hem}L${240-ko} ${knee} ${240-hip} ${rise-13}Q${240-hip} ${top+25} 178 ${top}Q120 ${top+6} 62 ${top}Z`;
  const band=`M62 ${top}Q120 ${top+6} 178 ${top}L182 ${top+13}Q120 ${top+20} 58 ${top+13}Z`;
  const mid=Math.round((ko+ki)/2);
  const detail=path(silhouette,color)
    +pair(wash(`M60 ${top+10}Q${hip} ${top+25} ${hip} ${rise-13}L${ko} ${knee} ${lo} ${hem}l8 1L${ko+9} ${knee} ${hip+5} ${rise+11} ${hip+21} ${rise+19} ${hip+8} ${rise-15}Z`,dark)
      +wash(`M120 ${rise}L${ki} ${knee} ${li} ${hem}l-6 0L${ki-5} ${knee-10} 106 ${rise+14} 85 ${rise+2} 111 ${rise+7} 95 ${rise-9}Z`,dark)
      +wash(`M${mid} ${rise+13}L${mid-10} ${knee} ${mid-4} ${knee-9} ${(lo+li)/2} ${hem-6} ${mid+1} ${knee+2}Z`,light,.75)
      +seam(`M62 ${top+15}Q${hip+1} ${top+42} ${hip+3} ${rise-10}L${ko+3} ${knee} ${lo+3} ${hem-3}`,seamColor)
      +stitch(`M118 ${rise-1}L${ki-3} ${knee} ${li-3} ${hem-3}M${lo+2} ${hem-4}q${(li-lo-4)/2} 4 ${li-lo-4} 0`,seamColor)
      +(cuff?path(`M${lo-1} ${hem-13}Q${(lo+li)/2} ${hem-10} ${li+1} ${hem-13}L${li} ${hem}Q${(lo+li)/2} ${hem+4} ${lo} ${hem}Z`,color,ink,1.2)
        + stitch(`M${lo+1} ${hem-10}q${(li-lo-2)/2} 3 ${li-lo-2} 0`):'')
      +(gather?repeat(6,i=>{
        const x=62+i*10,y=109+i*6;
        return wash(`M${x} 28Q${hip+i*13} 82 ${ko+i*14} ${y+26}Q${hip+15+i*13} 86 ${x+2} 28Z`,deep,.37)
          +seam(`M${ko+4+i*(lo-ko)/8} ${knee-19+i*12}Q${mid} ${knee+47+i*8} ${ki-3-i*3} ${knee+12+i*9}`);
      }):'')
      +(id==='churidar'?repeat(7,i=>seam(`M63 ${185+8*i}q13 ${12-i} ${33-i} 2`,thread,1.35)):'')
      +(flare?path(`M${lo+6} 236Q60 239 ${li} 236L${li} 253Q60 257 ${lo} 253Z`,gold,braid,1)
        +repeat(7,i=>flower(lo+12+i*13,245))
        + repeat(6,i=>seam(`M${ko+1+i*10} 155L${lo+9+i*15} 235`,braid,.8))
        +(ruffle?path(`M${ko} 148Q${mid} 153 ${ki} 148L${ki} 156Q${mid} 161 ${ko} 156Z`,gold,braid,.9)
           +repeat(6,i=>flower(57+i*9,143)):seam('M43 84L27 186M109 83L101 184',braid,.7)):'')
      +(!casual&&!jeans&&!shorts?seam(`M${mid+4} 48L${mid} 144 ${(lo+li)/2} 250`,thread):''))
    +(!casual?pair(seam(jeans?'M96 27Q94 49 55 54':'M84 '+(top+13)+'L'+(hip+4)+' '+(top+50),ink,1.25)
      +stitch(jeans?'M99 29Q96 52 56 57':'M87 '+(top+15)+'L'+(hip+5)+' '+(top+54),seamColor)
      + (jeans?button(62,51,1.4)+button(94,32,1.4):''))
      +seam(`M117 ${top+13}V${rise}M130 ${top+13}V${rise-22}Q130 ${rise-10} 118 ${rise-8}`,seamColor,1.2)
      +stitch(`M133 ${top+15}V${rise-22}Q133 ${rise-6} 119 ${rise-5}`,seamColor)
      +(jeans?path('M65 28V44L85 39V27Z',color,seamColor,.9)+stitch('M67 34L83 31',seamColor):'')
      :'')
    + path(band,color)
    +stitch(`M63 ${top+3}Q120 ${top+9} 177 ${top+3}M60 ${top+10}Q120 ${top+17} 180 ${top+10}`,seamColor)
    +(!casual ? pair(path(`M81 ${top}v18h6v-18Z`,color,ink,1.2)+stitch(`M84 ${top+2}v14`,seamColor))
      +button(120,top+9,3)+seam(`M125 ${top+9}h7`,ink)
      :id==='leggings'?seam('M62 33Q120 39 177 33') :
        repeat(23,i=>seam(`M${65+i*5} 20l-1 6`))
        +pair(path('M120 25C112 17 95 15 103 24Q111 28 120 25L108 51', 'none',ink,1.1)+button(108,51,1.35)));
  return {silhouette,detail,guides:{waist:[60,top+8,180,top+8],hip:[hip,rise-20,240-hip,rise-20],
    length:[69,top,hip+7,rise-13,ko+7,knee,lo+7,hem],thigh:[hip+1,rise+9,119,rise+9],rise:[120,top+2,120,rise],
    knee:[ko,knee,ki,knee],inseam:[120,rise,240-ki,knee,240-li,hem],bottom:[240-li,hem,240-lo,hem],
    flare:[lo,hem,li,hem]}};
}

function skirts(id) {
  const festival=id==='lehenga', cord=id==='petticoat';
  const [top,outer,hem]=festival?[20,9,232]:cord?[13,30,246]:[37,19,211];
  const cloth=`M71 ${top}Q120 ${top+4} 169 ${top}C187 ${top+52} 187 ${top+80} ${240-outer} ${hem}Q120 ${hem+35} ${outer} ${hem}C53 ${top+80} 53 ${top+52} 71 ${top}Z`;
  const color=festival?'#f1d9c9':lawn, dark=festival?'#c69783':shade;
  const fold = repeat(festival?12:8,i=>{
    const k=(i+.5)/(festival?12:8),x=outer+(240-2*outer)*k,y=hem+65*k*(1-k), start=73+k*94;
    return wash(`M${start} ${top+11}L${x-4} ${y}h9Z`,dark,.68)
      +wash(`M${start+3} ${top+37}L${x+6} ${y}l3 -1Z`,light,.78)
      + seam(`M${start} ${top+11}L${x} ${y-2}`,festival?braid:thread,.65)
      +(festival?flower(.82*x+.18*start,y-33)+flower(.65*x+.35*start,y-64):'');
  });
  const detail=path(cloth,color)+fold
    +path(`M71 ${top}Q120 ${top+4} 169 ${top}l4 14q-53 6 -106 0Z`,festival?gold:color)
    + stitch(`M71 ${top+10}q49 5 98 0M${outer+4} ${hem-5}Q120 ${hem+29} ${236-outer} ${hem-5}`)
    + (cord?pair(path('M120 28Q90 16 105 33Q116 37 120 28L109 65','none',ink,1.1)+button(109,65)):'')
    + (festival ? path('M16 210Q120 244 224 210L231 232Q120 267 9 232Z',gold,braid,1.15)
      +seam('M17 206Q120 240 223 206M16 216Q120 250 224 216M14 228Q120 262 226 228',braid)
      +repeat(17,i=>flower(22+12.25*i,224+14*i*(16-i)/64)):'');
  return {silhouette:cloth,detail,guides:{waist:[69,top+6,171,top+6],hip:[57,top+54,183,top+54],length:[120,top+2,120,hem+17],flare:[outer,hem,240-outer,hem]}};
}

function scarf(id){
  const wool=id==='shawl', x=wool?44:68, right=240-x;
  const cloth=`M${x} 19Q120 9 ${right} 19V246Q120 235 ${x} 246Z`;
  const end= (y)=> path(`M${x} ${y}Q120 ${y-10} ${right} ${y}v20Q120 ${y+10} ${x} ${y+20}Z`,gold,braid,1)
    + repeat(wool?11:7,i=>flower(x+10+i*(220-x*2)/(wool?10:6),y+10-5*Math.sin(Math.PI*i/(wool?10:6))));
  const detail=path(cloth,wool?'#c6d9ce':'#f4e7d7')
    + end(26)+end(219)
    + pair(path(`M${x} 19l6 -1V245l-6 1Z`,gold,braid,.9)+stitch(`M${x+9} 22V242`,braid))
    + repeat(wool?5:3,i=>{
      const a=x+19+i*(202-x*2)/(wool?4:2);
      return repeat(7,j=>flower(a,57+j*23+(i%2===0?0:10)));
    })
    + repeat(5,i=>wash(`M${x+10+i*(110-x)/2} 19l-4 222 8 -1Z`,wool?ink:braid,.1))
    + repeat(15,i=>{
      const a=x+3+i*(234-2*x)/14, b=5*Math.sin(Math.PI*i/14);
      return seam(`M${a} ${19-b}l2 -9M${a} ${246-b}l-1 10`,braid,1.4);
    });
  return {silhouette:cloth,detail,guides:{length:[120,14,120,241],width:[x,134,right,134]}};
}

// Fabric length is measured end-to-end before draping. Show the same cloth
// unfolded under the dressed flat so it cannot be mistaken for waist-to-floor.
function unfolded(id,cut) {
  const color = id==='sari'?lawn:id==='lungi'?'#c5dbe4':'#f6f2de';
  const length = id==='sari'?215:id==='lungi'?130:174, start=(240-length)/2, end=240-start;
  const cloth=`M${start} 218H${end}V259H${start}Z`;
  const detail=`<g transform="translate(24 -1) scale(.8)">${cut.detail}</g>`
    +path(cloth,color)+pair(path(`M${start} 218h10v41h-10Z`,gold,braid,1)
      +stitch(`M${start+13} 219v39`,braid)
      + flower(start+5,225)+flower(start+5,252))
    +seam(`M${start+10} 222H${end-10}M${start+10} 255H${end-10}`,braid);
  return {silhouette:cloth,detail,iconOffset:-104,guides:{length:[start,239,end,239],width:[120,218,120,259]}};
}

// Shoulder width, sleeve end, waist inset and hem sweep define the block.
// Tailoring details (collars, closures, pockets, yokes) sit on that block.
// [hem y, outer hem x, waist x, sleeve end y, overlay, body colour]
const blocks = {
  kurti:[228,44,74,140,'placket'], kameez:[249,55,73,170,'square','#f4dfcb'],
  anarkali:[236,10,79,152,'brocade','#f2d8c8'], sherwani:[248,58,67,178,'royal','#f1ead7'],
  achkan:[229,58,70,180,'mandarin'], pathani:[226,53,63,177,'utility','#d7e0d8'],
  angarkha:[237,18,79,159,'wrap'], shirt:[187,57,63,194,'formal','#e2ecf0'],
  tshirt:[193,57,61,78,'rib'], polo:[190,59,63,85,'polo','#c8dfd2'],
  blouse:[133,75,75,87,'blouse','#f2decb'], choli:[120,74,74,73,'sweetheart','#e9c6b5'],
  top:[158,57,72,76,'square'], tunic:[201,46,68,122,'placket','#d8e6ed'],
  hoodie:[188,60,60,193,'hood','#cbded2'], sweatshirt:[183,59,59,192,'sweat'],
  jacket:[180,60,64,189,'zip','#c1d6cf'], nehru:[181,61,70,0,'mandarin','#dde6eb'],
  blazer:[198,57,68,188,'lapel','#c3d8ce'], coat:[252,48,66,183,'double','#e7d9bd'],
  waistcoat:[163,64,70,0,'vest'], dress:[219,33,79,78,'belt'],
  gown:[244,15,79,87,'sweetheart','#dae3ee'], frock:[197,16,78,69,'bow','#f2d8c8'],
  nighty:[249,44,66,90,'yoke'], jumpsuit:[249,49,75,75,'sash','#d3e3e8']
};
function sleeves(end, color, shadeColor, trim) {
  if (!end) return {shape:'',detail:'',x:0};
  const x=end<100?24:11, y=end, cap=end<100, cuff=cap?7:14;
  const shape=`M68 30Q51 32 44 44L${x} ${y}l26 10Q56 ${cap?Math.min(y+7,75):89} 63 80L78 57Z`;
  const detail=path(shape,color)
    +wash(`M64 44Q56 66 53 74L${x+20} ${y+3} ${x+25} ${y+9} 65 74Z`,shadeColor,.62)
    +wash(`M61 38Q52 42 50 49L${x+7} ${y-cuff-3}Z`,light,.8)
    +seam(`M44 49L${x+4} ${y-10}M63 57Q55 65 52 73`)
    +path(`M${x+4} ${y-cuff}l26 10 -4 ${cuff} -26 -10Z`,trim?gold:color,trim?braid:ink,1.05)
    +stitch(`M${x+3} ${y-2}l22 8M${x+6} ${y-cuff+3}l21 8`,trim?braid:thread)
    +(cap?'':button(x+22,y+3,1.65));
  return {shape,detail:pair(detail),x:x+13};
}

const standing = path('M99 20L100 11Q120 3 140 11L141 20Q120 42 99 20Z','#cbded2')
  + pair(path('M100 11Q102 16 118 19L119 30Q105 28 99 20Z',lawn,ink,1.2)
    +stitch('M101 19Q104 23 116 25'));
const folded = path('M96 18L102 10Q120 5 138 10L144 18L120 44Z',shade)
  +pair(path('M102 10Q106 22 120 32L98 49L88 24Z',light,ink,1.15)
    +stitch('M91 25L99 44 114 33'));
const pocket = (x,y,cover=false) => path(`M${x} ${y}h32v31l-16 5 -16 -5Z`,lawn,thread,1.15)
  +stitch(`M${x+2} ${y+1}v28l14 4 14 -4v-28`)
  +(cover?path(`M${x-1} ${y}h34v9l-17 4 -17 -4Z`,lawn,ink,1)+button(x+16,y+8):seam(`M${x} ${y+5}h32`));
function trimFor(id,mode,end,waist) {
  const placket = (to,count,trim=false,start=25)=>path(`M114 ${start}H126V${to}H114Z`,trim?gold:lawn,ink,.85)
    +stitch(`M117 ${start+4}V${to-3}H123V${start+4}`,trim?braid:thread)
    +repeat(count,i=>button(120,start+11+i*(to-start-20)/(count-1),2.15));
  const ribbed = path('M97 20Q120 35 143 20Q143 47 120 47Q97 47 97 20Z',shade,ink,1)
    +path('M91 22Q120 62 149 22L143 20Q120 49 97 20Z',lawn,ink,1.1)
    +stitch('M92 28Q120 65 148 28');
  const trim = path(`M${waist} 104Q120 108 ${240-waist} 104v10Q120 118 ${waist} 114Z`,gold,braid,1.2);
  const tie = path('M120 108L101 141 111 139 124 111 132 141 141 142 124 108Z',gold,braid,1)
    +pair(path('M120 109Q87 85 102 118Q113 119 120 109Z',gold,braid,1)+seam('M118 109l-12 -3',braid))
    +button(120,109,4);
  const scoop = path('M97 20Q120 26 143 20Q140 53 120 53Q100 53 97 20Z','#f9f4e8',ink,1.1)
    +stitch('M93 22Q99 57 120 57Q141 57 147 22');
  const darts=pair(seam(`M63 75Q95 84 94 112L89 ${end-7}M92 83L97 101`));
  switch(mode) {
    case 'rib':return ribbed;
    case 'polo':return placket(78,3)+folded+seam('M146 71h25M146 74h25',ink);
    case 'formal':return placket(end,7)+folded+pocket(138,66);
    case 'utility':return placket(103,3)+folded+pair(pocket(70,66,true)+path('M68 29L91 22 93 29 72 36Z',lawn,ink,1)+button(88,27));
    case 'placket':return scoop+path('M116 53L120 83 124 53Z',gold,braid,1)+repeat(3,i=>flower(120,63+i*10))
      +pair(stitch('M90 24Q92 67 111 63M93 28Q94 62 111 60',braid)+flower(84,53)+flower(95,66));
    case 'square':return path('M97 20Q120 28 143 20L141 53H99Z','#faf6ee',ink,1.1)
      +stitch('M93 23L95 57H145L147 23')+repeat(5,i=>flower(98+i*11,65));
    case 'royal':return placket(end,10,true)+standing+pair(repeat(8,i=>flower(105,39+i*24))
      +path('M85 22L100 18 115 27 107 32Z',gold,braid,.8)
      +seam('M62 187L68 137 95 126',braid)+flower(71,141));
    case 'mandarin':return placket(end,7)+standing+seam('M135 69L162 65 163 69 136 73Z',ink)
      +pair(seam('M75 135L105 139 105 143 75 139Z',ink));
    case 'vest':return path('M97 20Q120 29 143 20L120 97Z','#faf7eb',ink,1.45)
      +pair(stitch('M93 22L117 96')+seam('M75 130L106 134 106 139 75 135Z',ink))
      +seam('M116 92V149M123 93V149')+repeat(4,i=>button(120,100+i*14));
    case 'lapel':
    case 'double':return path('M97 20Q120 26 143 20L120 110Z',light)
      +pair(path('M96 15L82 42 94 46 79 49 120 110Z',lawn,ink,1.1)
        +stitch('M96 21L86 40 101 46 84 51 118 102')
        +path('M70 137L105 141 105 151 71 147Z',lawn,ink,1.1))
      +seam('M139 70L169 66 169 70 139 74Z',ink)
      + (mode==='double'?pair(repeat(3,i=>button(103,109+i*25,3)))+seam('M145 74V251',ink,1.2)
        :button(120,117,3)+button(120,139,3)+seam('M120 110V165Q120 198 87 199M120 164Q120 198 153 199',ink,1.25));
    case 'zip':return standing+path('M117 30h6v149h-6Z',shade,ink,1)
      +stitch('M120 31V177',ink)+pair(path('M74 150L95 116 100 120 79 153Z',lawn,ink,1.1)+seam('M62 71L116 61'));
    case 'hood':
    case 'sweat':return path(`M59 ${end-14}Q120 ${end-11} 181 ${end-14}L180 ${end}Q120 ${end+6} 60 ${end}Z`,shade,ink,1)
      +repeat(29,i=>seam(`M${64+i*4} ${end-10}v10`))
      +(mode==='sweat'?ribbed+stitch('M68 30L101 45M172 30L139 45M111 47L120 59 129 47'):
        path('M84 23Q80 1 120 6Q160 1 156 23L157 41Q144 59 120 57Q96 59 83 41Z','#bbd3c5')
        +path('M93 26Q120 2 147 26Q137 42 120 48Q101 36 93 26Z',deep,ink,1.2)
        +path('M95 113H145Q148 133 166 146L158 169H82L74 146Q92 133 95 113Z',lawn,thread,1.2)
        +pair(stitch('M91 22Q85 39 100 47L122 55M89 35Q101 50 121 52')+button(102,46)+seam('M102 47Q111 63 103 91',ink,1.3)+button(103,91)+stitch('M94 125Q95 140 78 147L85 166H119')));
    case 'wrap':return path('M97 20L128 48Q96 83 73 108L76 89Q94 67 112 43Z',gold,braid,1)
      +path('M143 20Q111 44 75 100L81 106Q124 42 151 22Z',gold,braid,1)
      +trim+button(81,107,3)+seam('M81 110Q69 128 64 152M80 110L80 158',braid,1.8)+flower(64,152)+flower(80,158);
    case 'brocade':return scoop+trim+repeat(5,i=>flower(86+i*17,79))+repeat(3,i=>flower(102+i*18,94))
      +pair(flower(83,49)+flower(98,63)+stitch('M73 86L90 105',braid));
    case 'blouse':return scoop+darts+placket(end-9,4,false,53)
      +path('M75 122Q120 129 165 122V133Q120 139 75 133Z',gold,braid,1);
    case 'sweetheart':return path('M97 20Q120 25 143 20Q150 56 120 68Q90 56 97 20Z','#fff8ee',ink,1)
      +pair(stitch('M93 22Q87 56 119 72',braid)+flower(90,54)+flower(105,73)+seam('M63 78Q89 64 98 108'))
      +trim;
    case 'yoke':return scoop+path('M65 77Q120 99 175 77L173 86Q120 108 67 86Z',gold,braid,.9)
      +repeat(5,i=>flower(80+i*20,69))+repeat(4,i=>button(120,99+i*10));
    case 'bow':return scoop+trim+tie;
    case 'belt':return scoop+trim+path('M110 102h20v15h-20Z',gold,braid,1.4)+seam('M113 106h14v7h-14Z',braid);
    case 'sash':return folded+trim+tie+pair(seam('M76 113L96 135',ink))+repeat(4,i=>button(120,48+i*14));
  }
}

function uppers(id,reverse) {
  const [hem,out,waist,end,mode,color=lawn]=blocks[id];
  const flare=out<42, vest=end===0, jumpsuit=id==='jumpsuit', cropped=id==='choli'||id==='blouse';
  const ornate=['brocade','sweetheart','wrap','royal','blouse'].includes(mode);
  const dark=ornate?'#bf997e':shade;
  const sleeve=sleeves(end,color,dark,ornate);
  const waistY=cropped?hem-4:110;
  const side=vest?'M97 20L68 30Q92 74 63 80':'M97 20L68 30Q53 54 63 80';
  const shoulder=vest?'Q148 74 172 30':'Q187 54 172 30';
  const bottom=jumpsuit?'L52 149 49 249H108L120 156 132 249H191L188 149 165 110':
    mode==='vest'?'L64 153 93 172 120 150 147 172 176 153 170 110':
    `L${out} ${hem}Q120 ${hem+(flare?23:6)} ${240-out} ${hem}L${240-waist} ${waistY}`;
  const shape=side+`Q${waist} 96 ${waist} ${waistY}`+bottom+`Q${240-waist} 96 177 80${shoulder}L143 20Q120 28 97 20Z`;
  const hemY=hem+(flare?11:3);
  const silhouette=shape;
  const back=path('M97 20Q120 26 143 20L141 52Q120 79 99 52Z','#fcf6e8',ink,1.1)
    +stitch('M93 22L95 54Q120 86 145 54L147 22',braid)
    +pair(seam('M87 86L96 118M92 86L96 118',thread))
    +seam('M96 37H144',braid,1.4)+button(120,37,3);
  const detail=sleeve.detail+path(shape,color)
    +pair(wash(`M68 31Q${vest?92:53} ${vest?74:54} 63 80Q${waist} 96 ${waist} ${waistY}L${waist+5} ${waistY} 69 84 93 99 75 77Q${vest?96:65} 60 68 31Z`,dark,.5)
      +wash(vest?'M92 33Q85 43 83 72L93 52 88 57Z':'M88 33Q76 43 74 72L85 52 80 57Z',light,.8)
      +seam(`M70 33Q${vest?95:56} ${vest?75:53} 66 78M66 79L78 90`)
      +stitch(`M73 33Q${vest?98:59} ${vest?76:55} 69 77`))
    +(jumpsuit?pair(wash('M75 110L52 149 49 249H61L65 151 91 137Z')
      +wash('M120 156L108 249H104L113 168 104 188Z')
      +seam('M89 138L79 248M56 150L53 245')+stitch('M54 244H106L118 158')):'')
    +(!jumpsuit&&mode!=='vest'?pair(wash(`M${waist} ${waistY}L${out} ${hem}h9L${waist+4} ${waistY}Z`,dark,.54)
      +stitch(`M${waist+2} ${waistY}L${out+4} ${hem-4}Q${(out+120)/2} ${hemY-5} 120 ${hemY-5}`)):'')
    +(!jumpsuit&&hem>180?repeat(flare?11:6,i=>{
      const k=(i+.5)/(flare?11:6), x=out+(240-out*2)*k, y=hem+(flare?42:9)*k*(1-k), start=waist+k*(240-2*waist);
      return wash(`M${start} 113L${x} ${y-2}h5Z`,dark,flare?.55:.33)
        +wash(`M${start+5} 148L${x-5} ${y-6}h5Z`,light,.71)
        +(ornate&&flare?flower(x+2,y-22):'');
    }):'')
    +(ornate&&flare?path(`M${out+4} ${hem-11}Q120 ${hem+11} ${236-out} ${hem-11}L${240-out} ${hem}Q120 ${hem+23} ${out} ${hem}Z`,gold,braid,.9)
      +stitch(`M${out+9} ${hem-8}Q120 ${hem+14} ${231-out} ${hem-8}`,braid):'')
    +(reverse?back:trimFor(id,mode,hem,waist));
  const hipY=Math.min(hem-10,149);
  const hipX=Math.round(waist+(out-waist)*(hipY-waistY)/(hem-waistY));
  return {offset:Math.max(0, Math.round((260-Math.max(hemY,end+10))/2)-4),
    silhouette,miniSleeve:sleeve.shape,detail,guides:{length:[97,20,97,jumpsuit?249:hemY],chest:[63,80,177,80],bust:[63,80,177,80],
      waist:[waist,waistY,240-waist,waistY],hip:[jumpsuit?52:hipX,hipY,jumpsuit?188:240-hipX,hipY],
      shoulder:[68,30,172,30],neck:[97,20,143,20],sleeve:[172,30,240-sleeve.x,end+5],
      armhole:vest?[68,30,75,47,76,61,73,71,63,80]:[68,30,62,43,60,54,60,65,63,80],frontNeck:[120,20,120,id==='choli'?68:53],backNeck:[120,20,120,65],
      flare:[out,hem,240-out,hem],rise:[120,110,120,156],inseam:[120,156,132,249]}};
}

const forms=new Map();
function pattern(id,key) {
  const reverse=(id==='blouse'||id==='choli')&&key==='backNeck';
  const version=reverse?id+'-back':id;
  if (!forms.has(version)) {
    const cut = id==='sari'?sari()
      : ['dhoti','lungi','mundu'].includes(id)?drape(id)
      : ['dupatta','shawl'].includes(id)?scarf(id)
      : ['skirt','lehenga','petticoat'].includes(id)?skirts(id)
      : Object.hasOwn(cuts,id)?lowers(id):uppers(id,reverse);
    forms.set(version,cut);
  }
  const cut=forms.get(version);
  return (key==='length'||key==='width') && ['sari','dhoti','lungi','mundu'].includes(id)?unfolded(id,cut):cut;
}

export function plate(id,key,measurements={},hi=false) {
  if (!validGarment(id)||id==='kurta') return kurtaDiagram(key,measurements,hi);
  const {offset=0,detail,guides}=pattern(id,key);
  const field=fieldsFor(id).find(f=>f.key===key);
  const value=field&&measurements?.[key];
  const label=garmentLabel(id,hi)+(field?' · '+(hi?field.hi:field.label):'')
    +(Number.isFinite(value)?' '+value+(hi?' इंच':' inches'):'');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="kurta-diagram" role="img" viewBox="0 0 240 270" aria-label="${label}">
    <g transform="translate(0 ${offset})" stroke-linecap="round" stroke-linejoin="round">
      ${detail}${field?ruler(guides[key],false):''}
    </g></svg>`;
}

export function smallPlate(id,key) {
  if (!validGarment(id)||id==='kurta') return measurementGlyph(key);
  const {offset=0,iconOffset=offset,silhouette,miniSleeve,guides}=pattern(id,key);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="measurement-glyph" aria-hidden="true" width="32" height="32" viewBox="-10 -5 260 280">
    <g stroke-linecap="round" stroke-linejoin="round" transform="translate(0 ${iconOffset})">
      ${miniSleeve?pair(path(miniSleeve,'#f9faf6','#234d42',11)):''}
      ${path(silhouette,'#f9faf6','#234d42',11)}
      ${Object.hasOwn(guides,key)?ruler(guides[key],true):''}
    </g></svg>`;
}
