import { tmpdir } from 'node:os'
import { bridge } from '../public/naap-whatsapp.mjs'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import test from 'node:test'
import assert from 'node:assert/strict'
const site = 'https://naap-fitting-book.sarthakgupta496399.chatgpt.site'
const url = 'http://127.0.0.1:39741'
const headers = {Origin:site,'Content-Type':'application/json','X-Naap-Token':'Test'}
const example = {id:'a'.repeat(64),mobile:'919000000000',text:'*Naap · N001 · v1*\nसाड़ी\nExample • ४५'}
test('Private helper mock path',async t=>{
  const dir = mkdtempSync(resolve(tmpdir(),'naap-mock-'))
  const calls=[]
  let sendResult = { success:true, data:{sent:true} }
  const fake = async args=> {
    if (args[0] === 'auth') return { success:true,data:{authenticated:true} }
    calls.push(args)
    return sendResult
  }
  const instance = bridge('Test','/link/example',dir,fake)
  instance.listen(39741,'127.0.0.1')
  t.after(()=>{instance.closeAllConnections();instance.close();rmSync(dir,{force:true,recursive:true})})
  await once(instance,'listening')
  async function post(path,data,extra={}) {
    const res = await fetch(url+path,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(data)})
    return [res.status,(await res.json()).status]
  }
  const privateLink = await fetch(url+'/link/example',{redirect:'manual'})
  assert.equal(privateLink.headers.get('location'),site+'/#wa-link=Test')
  const preflight = await fetch(url+'/send',{method:'OPTIONS', headers:{Origin:site}})
  assert.equal(preflight.headers.get('access-control-allow-private-network'),'true')
  assert.equal(preflight.headers.get('access-control-allow-origin'),site)
  assert.deepEqual(await post('/status',{}),[200,'ready'])
  assert.deepEqual(await post('/send',example,{Origin:'http://example.com'}),[403,'failed'])
  assert.deepEqual(await post('/send',example,{'X-Naap-Token':'fake'}),[403,'failed'])
  for (const x of [{mobile:'+1234'},{id:'../../example'},{text:'unknown'},{text:example.text+' Demo'}]) {
    assert.deepEqual(await post('/send',{...example,...x}),[400,'failed'])
  }
  assert.equal(calls.length,0)
  assert.deepEqual(await post('/send',example),[200,'sent'])
  assert.deepEqual(calls[0],['send','text','--to','+'+example.mobile,'--message',example.text,'--no-preview'])
  assert.deepEqual(await post('/send',example),[200,'sent'])
  assert.deepEqual(await post('/send',{...example,text:example.text+' duplicate'}),[409,'failed'])
  assert.equal(calls.length,1)
  assert.match(readFileSync(dir+'/'+example.id,'utf8'),/^sent [a-f0-9]{64}$/)
  sendResult = null
  const uncertain = {...example,id:'b'.repeat(64)}
  assert.deepEqual(await post('/send',uncertain),[409,'unknown'])
  assert.deepEqual(await post('/send',uncertain),[409,'unknown'])
  assert.equal(calls.length,2)
  sendResult = {success:true,data:{sent:false}}
  assert.deepEqual(await post('/send',{...example,id:'c'.repeat(64)}),[422,'failed'])
})

import { spawn } from 'node:child_process'
import { writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const wait = ms => new Promise(r=>setTimeout(r,ms))
test('E2E isolated launch, terminal auth, private redirect, restart, dedup and timeout', {timeout:12000},async t=>{
 const home=resolve(mkdtempSync(resolve(tmpdir(),'naap-test-')))
 let app
 t.after(()=>{if(app && app.exitCode===null)app.kill();rmSync(home,{force:true,recursive:true})})
 // Synthetic HOME and PATH containing only the two mocks.
 writeFileSync(home+'/wacli',`#!${process.execPath}
 const fs=require('node:fs')
 const args=process.argv.slice(2)
 const home=process.env.HOME
 if (args[0]!=='--store'||args[1]!==home+'/.naap-whatsapp/session') process.exit(2)
 if (args.includes('--help')) console.log('--history-days --history-max-per-chat')
 else if (args.includes('status')) console.log(JSON.stringify({success:true,data:{authenticated:fs.existsSync(home+'/.linked')}}))
 else if (args.includes('auth')) {
   if (process.env.WACLI_SYNC_MAX_MESSAGES!=='1'||args.slice(2).join(' ')!=='auth --idle-exit 5s --history-days 1 --history-max-per-chat 1') process.exit(3)
   fs.writeFileSync(home+'/.linked','once',{flag:'wx'})
   console.log('Synthetic link')
 } else if (args.includes('send')) {
   fs.appendFileSync(home+'/count','1')
   if (args[args.indexOf('--message')+1].includes('timeout')) process.exit(1)
   console.log(JSON.stringify({success:true,data:{sent:true}}))
 }
`,{mode:0o700})
 writeFileSync(home+(process.platform==='darwin'?'/open':'/xdg-open'),`#!${process.execPath}
 require('node:fs').writeFileSync(process.env.HOME+'/launch',process.argv[2])
`,{mode:0o700})
 async function launch(){
   rmSync(home+'/launch',{force:true})
   app=spawn(process.execPath,['public/naap-whatsapp.mjs'],{env:{HOME:home,PATH:home}})
   let out=''
   app.stdout.on('data',d=>out+=d)
   app.stderr.on('data',d=>out+=d)
   for(let n=0;n<100&&!existsSync(home+'/launch');n++)await wait(25)
   assert.ok(existsSync(home+'/launch'),out)
   const local=readFileSync(home+'/launch','utf8')
   assert.ok(local.startsWith(url+'/link/'))
   const r=await fetch(local,{redirect:'manual'})
   assert.equal(r.status,302)
   const location=r.headers.get('location')
   assert.ok(location.startsWith(site+'/#wa-link='))
   const token=location.split('=')[1]
   assert.match(token,/^[a-zA-Z0-9_-]{43}$/)
   assert.ok(!out.includes(token))
   return {local,token,out}
 }
 async function post(path,data,token){
   const r=await fetch(url+path,{method:'POST',headers:{...headers,'X-Naap-Token':token},body:JSON.stringify(data)})
   return [r.status,(await r.json()).status]
 }
 const first=await launch()
 assert.ok(first.out.includes('Synthetic link'))
 assert.deepEqual(await post('/status',{},first.token),[200,'ready'])
 assert.deepEqual(await post('/send',example,first.token),[200,'sent'])
 assert.deepEqual(await post('/send',example,first.token),[200,'sent'])
 const unknown={...example,id:'d'.repeat(64),text:example.text+'timeout'}
 assert.deepEqual(await post('/send',unknown,first.token),[409,'unknown'])
 app.kill()
 await once(app,'exit')
 const second=await launch()
 assert.ok(!second.out.includes('Synthetic link'))
 assert.notEqual(first.local,second.local)
 assert.notEqual(first.token,second.token)
 assert.equal((await fetch(first.local,{redirect:'manual'})).status,403)
 assert.deepEqual(await post('/send',example,first.token),[403,'failed'])
 assert.deepEqual(await post('/send',example,second.token),[200,'sent'])
 assert.deepEqual(await post('/send',unknown,second.token),[409,'unknown'])
 assert.equal(readFileSync(home+'/count','utf8'),'11')
 app.kill()
 await once(app,'exit')
})
