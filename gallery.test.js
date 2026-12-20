import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'

test('draft upload, publishing, range playback, hiding and removal',async t=>{
 const cli='node_modules/wrangler/bin/wrangler.js'
 const dir=fs.mkdtempSync('.wrangler-test-')
 const env={...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true'}
 execFileSync(process.execPath,[cli,'d1','execute','render-gallery','--local','--persist-to',dir,'--file=schema.sql','-y'],{env})
 const proc=spawn(process.execPath,['node_modules/wrangler/wrangler-dist/cli.js','dev','--local','--persist-to',dir,'--port','8799','--var','OWNER_KEY:offline-test'],{env,stdio:['ignore','ignore','inherit']})
 t.after(()=>proc.kill())
 const fetch=(path,opts)=>globalThis.fetch('http://127.0.0.1:8799'+path,opts)
 for(let i=0;i<60;i++){
  if(proc.exitCode!=null)throw Error('Local server exited')
  try{if((await fetch('/gallery')).ok)break}catch{}
  await wait(300)
 }
 const admin=(path,method='GET',data)=>fetch('/admin'+path,{method,headers:{Authorization:'Bearer offline-test','Content-Type':data instanceof Buffer?'image/webp':'application/json'},body:data instanceof Buffer?data:JSON.stringify(data)})
 assert.equal((await fetch('/admin')).status,401)
 const data={title:'Test',day:'2026-12-20',mime:'video/mp4',bytes:8*1024*1024+64}
 const {id,chunk}=await (await admin('','POST',data)).json()
 assert(id)
 const url='/'+id
 const parts=[]
 for(const n of [1,2]){
  const r=await admin(url+'/part?n='+n,'PUT',Buffer.alloc(n===1?chunk:64,n))
  parts.push(await r.json())
 }
 assert.equal((await admin(url+'/thumb','PUT',Buffer.from('thumb'))).status,200)
 assert.equal((await admin(url+'/finish','POST',parts)).status,200)
 const publicList=async()=>await (await fetch('/gallery')).json()
 assert.deepEqual(await publicList(),[])
 assert.equal((await fetch('/media'+url)).status,404)
 assert.equal((await fetch('/media'+url+'/thumb')).status,404)
 assert.equal((await admin(url,'PATCH',{...data,state:'public'})).status,200)
 assert.equal((await publicList())[0].id,id)
 assert.equal(await (await fetch('/media'+url+'/thumb')).text(),'thumb')
 const r=await fetch('/media'+url,{headers:{Range:'bytes=-5'}})
 assert.equal(r.status,206)
 assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[2,2,2,2,2])
 assert.equal((await admin(url,'PATCH',{...data,state:'draft'})).status,200)
 assert.equal((await fetch('/media'+url)).status,404)
 assert.deepEqual(await publicList(),[])
 assert.equal((await admin(url,'DELETE')).status,200)
 assert.deepEqual(await (await admin('')).json(),[])
})
