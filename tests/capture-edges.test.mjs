import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SarvamRecognition} from '../public/sarvam-mic.mjs';

const settle=()=>new Promise(resolve=>setImmediate(resolve));

// The transport terminates in memory. This tests which samples actually reach
// the speech engine, without relying on a provider, hardware or real speech.
async function openMic({permit=async()=>{},load=async()=>{}}={}) {
  const uploads=[],errors=[],events=[];
  let node,watch;
  const track={stop(){this.done=true;}};
  class AudioNode {connect(){} disconnect(){}}
  const mic=new SarvamRecognition({
    AbortController,
    async fetch(url,{body}) {
      uploads.push(Buffer.from(body));
      return {status:200,json:async()=>({transcript:'test'})};
    },
    setTimeout(fn,ms){watch={fn,ms};return watch;},
    clearTimeout(timer){if(timer===watch) watch=null;},
    navigator:{mediaDevices:{async getUserMedia(){
      await permit();
      return {getTracks:()=>[track]};
    }}},
    AudioContext:class {
      state='running';
      sampleRate=16000;
      audioWorklet={addModule:load};
      async close(){}
      createMediaStreamSource(){return new AudioNode();}
      createScriptProcessor(){events.push('fallback');return node=new AudioNode();}
    },
    AudioWorkletNode:class extends AudioNode {
      constructor(){super();node=this;events.push('worklet');}
      port={close(){}};
    }
  });
  mic.onstart=()=>events.push('listening');
  mic.onerror=e=>errors.push(e.error);
  mic.start();
  await settle();
  function feed(ms,speech=0,fan=0) {
    const wave=new Float32Array(ms*16);
    for(let i=0;i<wave.length;i++){
      const t=i*2*Math.PI/16000;
      wave[i]=speech*(.78+.22*Math.cos(10*t))*Math.sin(200*t)+fan*Math.SQRT2*Math.sin(150*t);
    }
    for(let i=0;i<wave.length&&!track.done;i+=512){
      const data=wave.subarray(i,i+512);
      if(node.port) node.port.onmessage({data});
      else node.onaudioprocess({inputBuffer:{getChannelData:()=>data}});
    }
  }
  return {feed,uploads,errors,events,mic,timer:()=>watch};
}

test('a quieter reading after a louder label survives a short pause over a steady fan',async()=>{
  const h=await openMic();
  h.feed(1000,0,.01);
  h.feed(500,.08,.01);
  h.feed(900,0,.01);
  h.feed(660,.018,.01);
  assert.equal(h.uploads.length,0,'must not finish in the middle of the second word');
  h.feed(1500,0,.01);
  await settle();
  assert.equal(h.uploads.length,1);
  const pcm=h.uploads[0].subarray(44);
  assert.ok(pcm.length>=2000*32,'both words should be present');
  // Tail contains the 200 Hz carrier, not just fan noise.
  let correlation=0;
  for(let i=0;i<1600;i++) correlation+=pcm.readInt16LE(1800*32+i*2)*Math.sin(200*i*2*Math.PI/16000);
  assert.ok(Math.abs(correlation)>250000);
  assert.deepEqual(h.errors,[]);
});

test('quiet single answer is kept and amplified with fixed, bounded gain',async()=>{
  const h=await openMic();
  h.feed(300);h.feed(360,.004);h.feed(1500);
  await settle();
  assert.equal(h.uploads.length,1);
  const pcm=h.uploads[0].subarray(44);
  let peak=0;
  for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
  assert.ok(peak>700 && peak<=Math.ceil(.004*8*32768));
});

test('a steady fan starting after calibration does not become a command',async()=>{
  const h=await openMic();
  h.feed(1000,.0006);h.feed(4000,0,.005);h.feed(1600);
  assert.equal(h.uploads.length,0);
  h.mic.abort();
});

test('a tap between 20 ms boundaries keeps the final partial frame exactly once',async()=>{
  const h=await openMic();
  h.feed(350,.06);h.mic.stop();h.mic.stop();
  await settle();
  assert.equal(h.uploads.length,1);
  const pcm=h.uploads[0].subarray(44);
  assert.equal(pcm.length,360*32);
  assert.ok(pcm.subarray(340*32,350*32).some(x=>x!==0));
  assert.ok(pcm.subarray(350*32).every(x=>x===0));
});

test('worklet fetch overlaps permission and cannot replace a working fallback',async()=>{
  let grant,finish,didLoad=false;
  const h=await openMic({
    permit:()=>new Promise(resolve=>{grant=resolve;}),
    load:()=>new Promise(resolve=>{didLoad=true;finish=resolve;})
  });
  assert.equal(didLoad,true);
  assert.deepEqual(h.events,[]);
  grant();await settle();
  assert.ok(h.timer().ms<1000);
  h.timer().fn();h.feed(200,.06);
  finish();await settle();
  h.feed(200,.06);
  h.feed(1500);await settle();
  assert.deepEqual(h.events,['fallback','listening']);
  assert.equal(h.uploads.length,1);
  assert.deepEqual(h.errors,[]);
});
