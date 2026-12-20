const $=q=>document.querySelector(q),dialog=$('#edit'),cards=$('#cards')
let key='',items=[],selected=new Set(),shown=30,current,preview,working=false
async function api(path='',method='GET',data){
 const binary=data instanceof Blob
 const r=await fetch('/admin'+path,{method,headers:{Authorization:'Bearer '+key,...(data&&!binary?{'Content-Type':'application/json'}:{})},body:binary?data:JSON.stringify(data),redirect:'error'})
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Request failed. Please retry.')
 return r.headers.get('Content-Type').includes('application/json')?r.json():r.blob()
}
$('#login').onsubmit=async e=>{
 e.preventDefault();key=$('#key').value.trim()
 try{
  await refresh()
  $('#login').hidden=true;$('main').hidden=false;$('#key').value=''
 }catch(err){key='';$('#error').textContent=err.message}
}
$('#logout').onclick=()=>location.reload()
async function refresh(){items=await api();draw()}
function selection(){
 $('#bulk').disabled=!selected.size||working
 $('#bulk').textContent='Publish selected'+(selected.size?' ('+selected.size+')':'')
}
function draw(){
 const filtered=items.filter(it=>(!$('#kind').value||it.kind===$('#kind').value)&&(!$('#state').value||it.state===$('#state').value)&&it.title.toLowerCase().includes($('#query').value.toLowerCase()))
 $('#count').textContent=items.filter(it=>it.state==='draft').length+' private drafts  ·  '+items.filter(it=>it.state==='public').length+' published'
 cards.replaceChildren()
 for(const it of filtered.slice(0,shown)){
  const el=document.createElement('article')
  el.innerHTML='<button><img alt=""><b></b></button><small></small><label></label>'
  el.querySelector('b').textContent=it.title
  el.querySelector('button').onclick=()=>edit(it)
  el.querySelector('small').textContent=it.day+'   ·   '+it.kind+'   ·   '+(it.bytes/1e6).toFixed(1)+' MB'
  const img=el.querySelector('img')
  if(it.thumb){
   img.dataset.id=it.id
   if(thumbs.has(it.id))img.src=thumbs.get(it.id)
   else observer.observe(img)
  }
  const label=el.querySelector('label')
  if(it.state==='draft'){
   const box=document.createElement('input');box.type='checkbox';box.checked=selected.has(it.id)
   box.onchange=()=>{if(box.checked)selected.add(it.id);else selected.delete(it.id);selection()}
   label.append(box,'Private draft')
  }else{
   label.textContent=it.state==='public'?'● Published':'Incomplete upload'
   label.className=it.state
  }
  cards.append(el)
 }
 if(!filtered.length)cards.textContent='No renders here.'
 $('#more').hidden=shown>=filtered.length
 selection()
}
const thumbs=new Map()
const observer=new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue
  const img=entry.target,id=img.dataset.id
  observer.unobserve(img)
  api('/'+id+'/thumb').then(blob=>{
   if(!thumbs.has(id))thumbs.set(id,URL.createObjectURL(blob))
   img.src=thumbs.get(id)
  }).catch(()=>{img.alt='Preview unavailable'})
 }
},{rootMargin:'150px'})
$('#more button').onclick=()=>{shown+=30;draw()}
for(const el of document.querySelectorAll('.filters input,.filters select'))el.oninput=()=>{shown=30;selected.clear();observer.disconnect();draw()}
async function edit(it){
 current=it
 $('#useBanner').hidden=it.kind!=='image'||it.state==='uploading'
 $('#title').value=it.title;$('#day').value=it.day
 $('#info').textContent=it.state==='public'?'Visible in the gallery.':it.state==='draft'?'Private until published.':'Upload incomplete. Remove it and upload the file again.'
 $('#visibility').textContent=it.state==='public'?'Make private':'Publish'
 $('#visibility').hidden=$('#save').hidden=it.state==='uploading'
 const area=$('#preview')
 area.replaceChildren()
 dialog.showModal()
 if(!it.thumb)return
 const img=new Image()
 if(thumbs.has(it.id))img.src=thumbs.get(it.id)
 area.append(img)
 const load=document.createElement('button');load.type='button';load.className='sub'
 load.textContent=(it.kind==='video'?'Play video':'View original')+' · '+(it.bytes/1e6).toFixed(1)+' MB'
 area.append(document.createElement('br'),load)
 load.onclick=async()=>{
  load.textContent='Loading…';load.disabled=true
  try{
   const blob=await api('/'+it.id+'/file')
   if(!dialog.open||current!==it)return
   preview=URL.createObjectURL(blob)
   const obj=document.createElement(it.kind==='video'?'video':'img');obj.controls=true;obj.src=preview
   area.replaceChildren(obj)
   if(it.kind==='video')obj.play().catch(()=>{})
  }catch(err){$('#info').textContent=err.message}
 }
}
dialog.onclose=()=>{$('#preview').replaceChildren();if(preview)URL.revokeObjectURL(preview)}
$('#cancel').onclick=()=>dialog.close()
async function change(state){
 try{
  if(current.state==='uploading')return
  await api('/'+current.id,'PATCH',{title:$('#title').value,day:$('#day').value,state})
  selected.delete(current.id);dialog.close();await refresh()
  $('#progress').textContent=state==='public'?'Published to the gallery.':'Saved as a private draft.'
 }catch(err){alert(err.message)}
}
$('#edit form').onsubmit=e=>{e.preventDefault();change(current.state)}
$('#visibility').onclick=()=>{
 if(current.state==='public')change('draft')
 else if(confirm('Publish this render for everyone to see?'))change('public')
}
$('#remove').onclick=async()=>{
 if(!confirm('Permanently remove this file from Cloudflare? Your local copy stays on your computer.'))return
 try{
  await api('/'+current.id,'DELETE')
  selected.delete(current.id);dialog.close();await refresh()
 }catch(err){alert(err.message)}
}
$('#bulk').onclick=async()=>{
 if(!confirm('Publish '+selected.size+' selected renders for everyone to see?'))return
 working=true;selection()
 try{
  const targets=items.filter(it=>selected.has(it.id))
  for(const item of targets){
   await api('/'+item.id,'PATCH',{...item,state:'public'})
   selected.delete(item.id)
  }
  $('#progress').textContent='Published '+targets.length+' to the gallery.'
 }catch(err){alert(err.message)}
 finally{working=false;await refresh()}
}
async function thumbnail(file){
 const video=file.type.startsWith('video'),src=URL.createObjectURL(file)
 try{
  const el=document.createElement(video?'video':'img')
  await new Promise((ok,no)=>{
   el.onerror=()=>no(Error('Unsupported format. Use a web-compatible image or video.'))
   if(video){el.muted=true;el.preload='auto';el.onloadeddata=ok}else el.onload=ok
   el.src=src
  })
  const w=el.videoWidth||el.width,h=el.videoHeight||el.height,ratio=Math.min(1,800/w,800/h)
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,w*ratio);canvas.height=Math.max(1,h*ratio)
  canvas.getContext('2d').drawImage(el,0,0,canvas.width,canvas.height)
  return await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.86))
 }finally{URL.revokeObjectURL(src)}
}
$('#add').onclick=()=>$('#files').click()
$('#files').onchange=async e=>{
 const files=[...e.target.files]
 e.target.value=''
 if(!files.length)return
 $('#add').disabled=true
 const failures=[]
 for(const [i,file] of files.entries()){
  const report=p=>$('#progress').textContent='Uploading private draft '+(i+1)+' of '+files.length+' · '+file.name+' · '+p+'%'
  report(0)
  try{
   const title=file.name.replace(/\.[^.]+$/,'').slice(0,120)
   const day=new Intl.DateTimeFormat('sv-SE').format(new Date(file.lastModified))
   const thumb=await thumbnail(file)
   if(!thumb||thumb.type!=='image/webp')throw Error('Could not generate WebP preview.')
   const {id,chunk}=await api('','POST',{title,day,bytes:file.size,mime:file.type})
   await api('/'+id+'/thumb','PUT',thumb)
   const parts=[]
   for(let p=0;p<file.size;p+=chunk){
    parts.push(await api('/'+id+'/part?n='+(parts.length+1),'PUT',file.slice(p,p+chunk)))
    report(Math.min(100,Math.round((p+chunk)/file.size*100)))
   }
   await api('/'+id+'/finish','POST',parts)
  }catch(err){failures.push(file.name+' — '+err.message)}
 }
 $('#add').disabled=false
 $('#progress').textContent=failures.length?failures.join(' · '):'Uploaded '+files.length+' private drafts.'
 $('#state').value='draft';$('#kind').value='';$('#query').value='';shown=30;selected.clear()
 await refresh()
}
const banner=$('#bannerDialog'),editor=$('#bannerEditor'),note=$('#bannerStatus')
let original,requestNumber=0
async function openBanner(item){
 const request=++requestNumber
 editor.hidden=true
 $('#activeBanner').hidden=true
 $('#setBanner').disabled=true
 $('#resetBanner').hidden=true
 note.textContent=''
 banner.showModal()
 try{
  const state=await (await fetch('/banner')).json()
  if(request!==requestNumber)return
  $('#resetBanner').hidden=!state.active
  if(item){
   note.textContent='Loading '+item.title+'…'
   const blob=await api('/'+item.id+'/file')
   if(request===requestNumber)await loadCover(blob)
  }else if(state.active){
   $('#activeBanner').hidden=false
   $('#activeBanner img').src='/banner?view=desktop&v='+state.version
  }else note.textContent='The character cards are currently visible.'
 }catch(err){note.textContent=err.message}
}
$('#bannerBtn').onclick=()=>openBanner()
$('#useBanner').onclick=()=>{dialog.close();openBanner(current)}
$('#exitBanner').onclick=()=>banner.close()
banner.onclose=()=>{requestNumber++;original?.close();original=null}
$('#pick').onclick=()=>{
 banner.close()
 $('#state').value=''
 $('#kind').value='image'
 $('#query').value=''
 $('#query').dispatchEvent(new Event('input'))
 $('#progress').textContent='Open any image and click “Use as banner”. Search “banner” to find your banner renders.'
 $('#query').focus()
}
$('#fromDisk').onclick=()=>$('#bannerFile').click()
$('#bannerFile').onchange=async e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(file)await loadCover(file)
}
async function loadCover(file){
 const request=++requestNumber
 try{
  $('#setBanner').disabled=true
  editor.hidden=true
  const image=await createImageBitmap(file)
  if(request!==requestNumber){image.close();return}
  original?.close();original=image
  for(const slider of editor.querySelectorAll('input'))slider.value=slider.defaultValue
  $('#activeBanner').hidden=true
  editor.hidden=false
  note.textContent=''
  paint()
  $('#setBanner').disabled=false
 }catch{note.textContent='Could not open this image. Try a PNG, JPEG or WebP.'}
}
function paint(){
 if(!original)return
 for(const canvas of editor.querySelectorAll('canvas')){
  const phone=canvas.id==='mobile'
  const ratio=phone?2:{wide:5,cinema:3,full:16/9}[$('#shape').value]
  canvas.width=phone?1200:2400
  canvas.height=Math.round(canvas.width/ratio)
  const [zoom,x,y]=canvas.parentElement.querySelectorAll('input')
  const scale=Math.max(canvas.width/original.width,canvas.height/original.height)*Number(zoom.value)/100
  const w=original.width*scale,h=original.height*scale
  x.disabled=w-canvas.width<1
  y.disabled=h-canvas.height<1
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(original,(canvas.width-w)*Number(x.value)/100,(canvas.height-h)*Number(y.value)/100,w,h)
 }
}
editor.oninput=paint
function webp(canvas){
 return new Promise((ok,no)=>canvas.toBlob(blob=>blob?.type==='image/webp'?ok(blob):no(Error('WebP support is required.')), 'image/webp',.94))
}
async function publishBanner(reset){
 if(!confirm(reset?'Replace the public banner with the four character cards?':'Display these crops publicly as the gallery banner? This does not publish the source file to the grid.'))return
 const button=reset?$('#resetBanner'):$('#setBanner')
 button.disabled=true;note.textContent='Saving banner…'
 try{
  let body
  if(!reset){
   body=new FormData()
   body.set('shape',$('#shape').value)
   const [wide,small]=await Promise.all([webp($('#desktop')),webp($('#mobile'))])
   body.set('desktop',wide);body.set('mobile',small)
  }
  const res=await fetch('/admin/banner',{method:reset?'DELETE':'PUT',headers:{Authorization:'Bearer '+key},body,redirect:'error'})
  if(!res.ok)throw Error((await res.json()).error||'Banner upload failed.')
  banner.close()
  $('#progress').textContent=reset?'Character cards restored.':'Banner published. Refresh the gallery to see it.'
 }catch(err){note.textContent=err.message}
 finally{button.disabled=false}
}
$('#setBanner').onclick=()=>publishBanner(false)
$('#resetBanner').onclick=()=>publishBanner(true)

