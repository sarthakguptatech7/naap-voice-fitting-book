// QR Model 2, byte mode, error correction M. Naap only encodes short,
// printable ASCII links. Generate the entire symbol locally, including
// the quiet zone, without sending a work slip to a QR generation service.

// ISO/IEC 18004 values for versions 1–13: payload codewords, number of
// Reed-Solomon blocks and parity codewords per block, respectively.
const layouts = [
  [16,1,10], [28,1,16], [44,1,26], [64,2,18], [86,2,24], [108,4,16],
  [124,4,18], [154,4,22], [182,5,22], [216,5,26], [254,5,30],
  [290,8,22], [334,9,22]
];

function product(a,b) {
  let result=0;
  while (b) {
    if (b&1) result ^= a;
    a = (a<<1) ^ ((a&128) ? 0x11d : 0);
    b >>>= 1;
  }
  return result;
}

// Build the monic polynomial whose roots are 1, 2, 4, ... in GF(256).
function generator(degree) {
  let polynomial=[1], root=1;
  for (let i=0;i<degree;i++) {
    const next=[...polynomial,0];
    polynomial.forEach((value,j)=>{next[j+1] ^= product(root,value);});
    polynomial=next;
    root=product(root,2);
  }
  return polynomial;
}

function codewords(text,version) {
  const [capacity,count,degree]=layouts[version-1];
  const bits=[];
  function push(value,width) {
    for (let i=width-1;i>=0;i--) bits.push((value>>>i)&1);
  }
  push(4,4);
  push(text.length,version<10?8:16);
  for (const ch of text) push(ch.charCodeAt(0),8);
  push(0,4); // terminator also aligns the byte-mode message
  const data=[];
  for (let i=0;i<bits.length;i+=8) {
    data.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
  }
  for (let i=0;data.length<capacity;i++) data.push(i%2?0x11:0xec);

  const divisor=generator(degree);
  const blocks=[], parity=[];
  const short=Math.floor(capacity/count);
  let offset=0;
  for (let i=0;i<count;i++) {
    const length=short+(i>=count-capacity%count?1:0);
    const block=data.slice(offset,offset+length);
    offset+=length;
    const work=block.concat(Array(degree).fill(0));
    for (let j=0;j<length;j++) {
      const factor=work[j];
      if (factor) divisor.forEach((coefficient,k)=>{work[j+k]^=product(coefficient,factor);});
    }
    blocks.push(block);
    parity.push(work.slice(length));
  }
  const stream=[];
  for (const group of [blocks,parity]) {
    for (let i=0;i<group.at(-1).length;i++) {
      for (const row of group) if (i<row.length) stream.push(row[i]);
    }
  }
  return stream;
}

function bch(value,shift,divisor) {
  const bits=value<<shift;
  let remainder=bits;
  for (let i=31-Math.clz32(bits);i>=shift;i--) {
    if (remainder&(1<<i)) remainder^=divisor<<(i-shift);
  }
  return bits|remainder;
}

const masks=[
  (x,y)=>(x+y)%2,
  (x,y)=>y%2,
  (x,y)=>x%3,
  (x,y)=>(x+y)%3,
  (x,y)=>(Math.floor(y/2)+Math.floor(x/3))%2,
  (x,y)=>x*y%2+x*y%3,
  (x,y)=>(x*y%2+x*y%3)%2,
  (x,y)=>((x+y)%2+x*y%3)%2
];

function symbol(version,bytes,mask) {
  const n=17+4*version;
  const grid=Array.from({length:n},()=>Array(n).fill(null));
  function mark(cx,cy,radius) {
    for (let y=Math.max(0,cy-radius);y<=Math.min(n-1,cy+radius);y++) {
      for (let x=Math.max(0,cx-radius);x<=Math.min(n-1,cx+radius);x++) {
        const d=Math.max(Math.abs(cx-x),Math.abs(cy-y));
        grid[y][x]=Number(radius===4 ? d!==4 && d!==2 : d!==1);
      }
    }
  }
  mark(3,3,4);
  mark(n-4,3,4);
  mark(3,n-4,4);
  const centers=version===1?[]:version<7?[6,n-7]:[6,(n-1)/2,n-7];
  for (const x of centers) for (const y of centers) if (grid[y][x]===null) mark(x,y,2);
  for (let i=8;i<n-8;i++) {
    grid[6][i] ??= 1-i%2;
    grid[i][6] ??= 1-i%2;
  }
  // M has level bits 00. The format bits skip the timing modules.
  const format=bch(mask,10,0x537)^0x5412;
  for (let i=0;i<15;i++) {
    const bit=(format>>>i)&1;
    if (i<8) grid[i<6?i:i+1][8]=bit;
    else grid[8][i===8?7:14-i]=bit;
    if (i<8) grid[8][n-1-i]=bit;
    else grid[n-15+i][8]=bit;
  }
  grid[n-8][8]=1;
  if (version>=7) {
    const info=bch(version,12,0x1f25);
    for (let i=0;i<18;i++) {
      const x=n-11+i%3, y=Math.floor(i/3);
      grid[x][y]=grid[y][x]=(info>>>i)&1;
    }
  }
  // Sweep paired columns, skipping function patterns. Remainder bits are 0.
  let cursor=0, ascending=true;
  for (let right=n-1;right>0;right-=2) {
    if (right===6) right--;
    for (let i=0;i<n;i++) {
      const y=ascending?n-1-i:i;
      for (let x=right;x>=right-1;x--) {
        if (grid[y][x]!==null) continue;
        const bit=(bytes[cursor>>>3]>>>(7-cursor%8))&1;
        grid[y][x]=bit ^ Number(masks[mask](x,y)===0);
        cursor++;
      }
    }
    ascending=!ascending;
  }
  return grid;
}

// Prefer a balanced mask without long runs, solid squares or false finders.
function penalty(grid) {
  const n=grid.length;
  let cost=0, dark=0;
  for (let y=0;y<n;y++) {
    for (let x=0;x<n;x++) {
      const v=grid[y][x];
      dark+=v;
      if (y && x && v===grid[y][x-1] && v===grid[y-1][x] && v===grid[y-1][x-1]) cost+=3;
    }
    for (const line of [grid[y],grid.map(row=>row[y])]) {
      let run=0, previous=-1, window=0;
      for (let i=0;i<n;i++) {
        const bit=line[i];
        run=bit===previous?run+1:1;
        previous=bit;
        if (run>=5) cost+=run===5?3:1;
        window=((window<<1)|bit)&2047;
        if (i>=10 && (window===0b00001011101 || window===0b10111010000)) cost+=40;
      }
    }
  }
  return cost + 10*Math.floor(Math.abs(20*dark/(n*n)-10));
}

export function qrPath(text) {
  if (typeof text!=='string' || !text.length || /[^ -~]/.test(text)) {
    throw new TypeError('Encode the link as printable ASCII first.');
  }
  const version=1+layouts.findIndex(([capacity],i)=>text.length+(i<9?2:3)<=capacity);
  if (!version) throw new RangeError('Link exceeds the 331-byte QR limit.');
  const data=codewords(text,version);
  let best, min=Infinity;
  for (let i=0;i<8;i++) {
    const grid=symbol(version,data,i);
    const score=penalty(grid);
    if (score<min) {min=score;best=grid;}
  }
  let path='';
  best.forEach((row,y)=>{
    let x=0;
    while (x<row.length) {
      if (!row[x]) {x++;continue;}
      const start=x;
      while (row[x]) x++;
      path+='M'+(start+4)+' '+(y+4)+'h'+(x-start)+'v1H'+(start+4)+'z';
    }
  });
  return {path,size:best.length+8};
}
