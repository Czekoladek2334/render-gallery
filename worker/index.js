// Each slot contains just the cropped square and its display properties.
async function portraits(req,env,slot,isAdmin){
  const bucket=env.MEDIA
  if(!isAdmin && await bucket.head(coverKey))return slot?json({},404):json([])
  if(slot===undefined){
    check(req.method==='GET')
    return json(await Promise.all([0,1,2,3].map(async i=>{
      const row=await bucket.head('portrait/'+i)
      if(!row)return null
      const {name,tint}=row.customMetadata
      return {name:decodeURIComponent(name),tint,version:row.etag}
    })))
  }
  const key='portrait/'+slot
  if(req.method==='DELETE'){
    await bucket.delete(key)
    return json({ok:true})
  }
  if(req.method==='PUT'){
    check(+req.headers.get('Content-Length')>0 && +req.headers.get('Content-Length')<1500000,'Portrait too large.')
    const data=await req.formData()
    const name=data.get('name')?.trim(),tint=data.get('tint'),file=data.get('portrait')
    check(name && name.length<=16 && /^#[a-fA-F0-9]{6}$/.test(tint),'Check the name and color.')
    check(file?.type==='image/webp' && file.size>16,'Choose an image.')
    const sig=await file.slice(0,12).text()
    check(sig.startsWith('RIFF')&&sig.endsWith('WEBP'),'Invalid portrait.')
    await bucket.put(key,await file.arrayBuffer(),{customMetadata:{name:encodeURIComponent(name),tint}})
    return json({ok:true})
  }
  const file=await bucket.get(key)
  check(file,'No custom portrait',404)
  return new Response(file.body,{headers:{'Content-Type':'image/webp','Cache-Control':'no-store'}})
}
// Store both finished crops atomically. Private source files are never served here.
const coverKey='cover/current'
async function banner(req,env,view){
  const bucket=env.MEDIA
  if(req.method==='DELETE'){
    await bucket.delete(coverKey)
    return json({active:false})
  }
  if(req.method==='PUT'){
    check(+req.headers.get('Content-Length')>0 && +req.headers.get('Content-Length')<=8000000,'Banner is too large.')
    const data=await req.formData()
    const wide=data.get('desktop'),small=data.get('mobile'),shape=data.get('shape')
    check(['wide','cinema','full'].includes(shape),'Invalid shape.')
    for(const file of [wide,small]){
      check(file?.type==='image/webp' && file.size>16,'Choose an image.')
      const signature=await file.slice(0,12).text()
      check(signature.startsWith('RIFF')&&signature.endsWith('WEBP'),'Invalid preview.')
    }
    await bucket.put(coverKey,await new Blob([wide,small]).arrayBuffer(),{customMetadata:{split:String(wide.size),shape}})
    return json({active:true})
  }
  const cover=await bucket.head(coverKey)
  if(!view)return json(cover?{active:true,shape:cover.customMetadata.shape,version:cover.etag}:{active:false})
  check(cover && ['desktop','mobile'].includes(view),'No banner',404)
  const split=Number(cover.customMetadata.split)
  const range=view==='desktop'?{offset:0,length:split}:{offset:split,length:cover.size-split}
  const file=await bucket.get(coverKey,{range,onlyIf:{etagMatches:cover.etag}})
  check(file?.body,'Banner changed',409)
  return new Response(file.body,{headers:{'Content-Type':'image/webp','Content-Length':String(range.length),'Cache-Control':'no-store'}})
}
const chunk = 8 * 1024 * 1024
const types = ['image/png','image/jpeg','image/webp','image/gif','image/avif','video/mp4','video/webm']
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
function check(ok,msg='Invalid request',code=400) {
  if (!ok) throw json({error:msg},code)
}
async function owner(req,env) {
  if (!env.OWNER_KEY) return false
  const enc=new TextEncoder()
  const a=enc.encode(req.headers.get('Authorization')||'')
  const b=enc.encode('Bearer '+env.OWNER_KEY)
  return a.length===b.length && crypto.subtle.timingSafeEqual(a,b)
}
function details({title,day}) {
  check(typeof title==='string' && title.trim().length && title.length<=120,'Enter a title up to 120 characters.')
  check(/^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day,'Enter a valid date.')
  return [title.trim(),day]
}
async function media(req,env,item,thumb) {
  const size=item.bytes
  const range=req.headers.get('range')
  const headers=new Headers({'Content-Type':thumb?'image/webp':item.mime,'Cache-Control':'private, no-store','Accept-Ranges':'bytes'})
  let options={},status=200
  if (range && !thumb) {
    const m=/^bytes=(\d*)-(\d*)$/.exec(range)
    const start=m && m[1]?Number(m[1]):Math.max(0,size-Number(m?.[2]))
    const end=m && m[1] && m[2]?Math.min(size-1,Number(m[2])):size-1
    if (!m || !(start<=end)) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
    options.range={offset:start,length:end-start+1}
    headers.set('Content-Range',`bytes ${start}-${end}/${size}`)
    status=206
  }
  const key=item.id+(thumb?'.webp':'')
  const file=req.method==='HEAD'?await env.MEDIA.head(key):await env.MEDIA.get(key,options)
  check(file,'File not found',404)
  headers.set('Content-Length',String(options.range?.length??file.size))
  return new Response(file.body??null,{headers,status})
}
async function route(req,env){
  const url=new URL(req.url),path=url.pathname,method=req.method
  if(path==='/banner' && method==='GET')return banner(req,env,url.searchParams.get('view'))
  const portrait=/^\/(admin\/)?cards(?:\/([0-3]))?$/.exec(path)
  if(portrait){
    if(portrait[1])check(await owner(req,env),'Check your studio key.',401)
    else check(method==='GET','Not found',404)
    return portraits(req,env,portrait[2],!!portrait[1])
  }
  const query=(sql,...args)=>env.DB.prepare(sql).bind(...args)
  if (path==='/gallery' && method==='GET'){
    const {results}=await env.DB.prepare("SELECT id,title,day,kind,thumb FROM works WHERE state='public' ORDER BY day DESC,created DESC").all()
    return json(results)
  }
  const match=/^\/(media|admin)\/([a-f0-9-]{36})(?:\/(thumb|part|finish|file))?$/.exec(path)
  if (match?.[1]==='media' && ['GET','HEAD'].includes(method)){
    const row=await query("SELECT * FROM works WHERE id=? AND state='public'",match[2]).first()
    check(row,'Not found',404)
    return media(req,env,row,match[3]==='thumb')
  }
  if (!path.startsWith('/admin')) return env.ASSETS.fetch(req)
  check(await owner(req,env),'Check your studio key.',401)
  if(path==='/admin/banner' && ['PUT','DELETE'].includes(method))return banner(req,env)
  if(path==='/admin' && method==='GET'){
    return json((await env.DB.prepare("SELECT id,title,day,kind,state,thumb,bytes FROM works ORDER BY created DESC").all()).results)
  }
  if(path==='/admin' && method==='POST'){
    const data=await req.json()
    const {bytes,mime}=data
    const [title,day]=details(data)
    check(types.includes(mime),'Unsupported file type.')
    check(Number.isSafeInteger(bytes) && bytes>0 && bytes<=1024**3,'Choose a file up to 1 GiB.')
    const id=crypto.randomUUID()
    const upload=await env.MEDIA.createMultipartUpload(id,{httpMetadata:{contentType:mime}})
    try{
      await query("INSERT INTO works(id,title,day,kind,mime,bytes,state,created,upload) VALUES(?,?,?,?,?,?,'uploading',?,?)",id,title,day,mime.split('/')[0],mime,bytes,Date.now(),upload.uploadId).run()
    }catch(error){await upload.abort();throw error}
    return json({id,chunk},201)
  }
  check(match,'Not found',404)
  const [,area,id,action]=match
  const item=await query('SELECT * FROM works WHERE id=?',id).first()
  check(item,'Not found',404)
  const upload=item.upload?env.MEDIA.resumeMultipartUpload(id,item.upload):null
  if (action==='file' && method==='GET' && !upload) return media(req,env,item,false)
  if (action==='thumb' && method==='GET') return media(req,env,item,true)
  if (action==='thumb' && method==='PUT'){
    check(item.state==='uploading' && req.headers.get('Content-Type')==='image/webp' && +req.headers.get('Content-Length')<=2000000 && req.body)
    await env.MEDIA.put(id+'.webp',req.body)
    await query('UPDATE works SET thumb=1 WHERE id=?',id).run()
    return json({ok:true})
  }
  if (action==='part' && method==='PUT'){
    const n=Number(url.searchParams.get('n'))
    check(upload && Number.isInteger(n) && n>=1 && n<=Math.ceil(item.bytes/chunk))
    check(req.body && +req.headers.get('content-length')===Math.min(chunk,item.bytes-(n-1)*chunk),'Unexpected chunk length.')
    return json(await upload.uploadPart(n,req.body))
  }
  if (action==='finish' && method==='POST'){
    const parts=await req.json()
    check(upload && Array.isArray(parts) && parts.length===Math.ceil(item.bytes/chunk) && parts.every((p,i)=>p.partNumber===i+1))
    const result=await upload.complete(parts)
    check(result.size===item.bytes,'Incomplete media.')
    await query("UPDATE works SET state='draft',upload=NULL WHERE id=?",id).run()
    return json({ok:true})
  }
  if(!action && method==='PATCH'){
    const data=await req.json()
    check(!upload && ['draft','public'].includes(data.state))
    await query('UPDATE works SET title=?,day=?,state=? WHERE id=?',...details(data),data.state,id).run()
    return json({ok:true})
  }
  if(!action && method==='DELETE'){
    if(upload) await upload.abort().catch(()=>{})
    await env.MEDIA.delete([id,id+'.webp'])
    await query('DELETE FROM works WHERE id=?',id).run()
    return json({ok:true})
  }
  return json({error:'Not found'},404)
}
export default {
  async fetch(req,env){
    let result
    try {result=await route(req,env)}
    catch(e){result=e instanceof Response?e:json({error:'Could not finish the request. Please try again.'},500)}
    const res=new Response(result.body,result)
    res.headers.set('X-Content-Type-Options','nosniff')
    res.headers.set('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
    res.headers.set('Referrer-Policy','no-referrer')
    if(/^\/(banner|cards|gallery|media\/)/.test(new URL(req.url).pathname)){
      res.headers.set('Access-Control-Allow-Origin','*')
      res.headers.set('Access-Control-Expose-Headers','Content-Range, Accept-Ranges')
    }
    return res
  }
}
