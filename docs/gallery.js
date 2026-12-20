const api='https://render-gallery.render-gallery.workers.dev'
const $=q=>document.querySelector(q)
const grid=$('#grid'),status=$('#status'),view=$('#view'),stage=$('#stage')
const format=day=>new Date(day+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
let all=[],list=[],kind='all',index=0
function notice(title,message){
 status.replaceChildren()
 const star=new Image();star.src='outlandschat.png';star.alt=''
 const h=document.createElement('h2');h.textContent=title
 status.append(star,h,message)
}
function render(){
 const text=$('#search').value.toLowerCase().trim()
 list=all.filter(w=>(kind==='all'||kind===w.kind)&&w.title.toLowerCase().includes(text))
 if($('#order').value==='asc')list.reverse()
 if($('#order').value==='az')list.sort((a,b)=>a.title.localeCompare(b.title))
 $('#total').textContent=list.length
 grid.replaceChildren()
 status.replaceChildren()
 if(!all.length)return notice('Nothing published yet','Check back soon for the first renders.')
 if(!list.length)return notice('No matches','Try another search or filter.')
 list.forEach((item,i)=>{
  const card=document.createElement('button');card.className='card'
  card.innerHTML='<div class="art"><img loading="lazy" alt=""></div><h2></h2><time></time>'
  const frame=card.firstChild
  if(item.thumb||item.kind==='image')frame.firstChild.src=api+'/media/'+item.id+(item.thumb?'/thumb':'')
  if(item.kind==='video')frame.insertAdjacentHTML('beforeend','<span class="play" aria-label="Video">▶</span>')
  card.querySelector('h2').textContent=item.title
  card.lastChild.textContent=format(item.day);card.lastChild.dateTime=item.day
  card.onclick=()=>open(i)
  grid.append(card)
 })
}
function open(i){
 index=(i+list.length)%list.length
 const item=list[index],video=item.kind==='video'
 const media=document.createElement(video?'video':'img')
 if(video){media.controls=true;media.autoplay=true;media.playsInline=true}else media.alt=item.title
 media.src=api+'/media/'+item.id
 stage.replaceChildren(media)
 $('.caption h2').textContent=item.title
 $('.caption time').textContent=format(item.day)
 $('#full').href=media.src
 $('.prev').hidden=$('.next').hidden=list.length<2
 if(!view.open)view.showModal()
 history.replaceState(null,'','#'+item.id)
}
$('.close').onclick=()=>view.close()
view.onclose=()=>{stage.replaceChildren();history.replaceState(null,'',location.pathname)}
$('.prev').onclick=()=>open(index-1)
$('.next').onclick=()=>open(index+1)
view.onkeydown=e=>{
 if(e.target.tagName==='VIDEO')return
 if(e.key==='ArrowRight')open(index+1)
 if(e.key==='ArrowLeft')open(index-1)
}
view.onclick=e=>{if(e.target===view||e.target===stage)view.close()}
$('#tabs').onclick=e=>{
 if(!e.target.dataset.type)return
 kind=e.target.dataset.type
 for(const el of $('#tabs').children)el.setAttribute('aria-pressed',el===e.target)
 render()
}
$('#search').oninput=render;$('#order').onchange=render
try{
 const response=await fetch(api+'/gallery',{cache:'no-store'})
 if(!response.ok)throw Error()
 all=await response.json()
 render()
 const i=list.findIndex(x=>x.id===location.hash.slice(1))
 if(i>=0)open(i)
}catch{notice('Gallery unavailable','Please refresh in a moment.')}

