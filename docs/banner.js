const api='https://render-gallery.render-gallery.workers.dev'
const hero=document.querySelector('.hero')
const stars=document.querySelector('.stars')
for(let i=0;i<75;i++){
 const star=document.createElement('i')
 star.textContent=i%6?'•':'✦'
 star.style.cssText='left:'+i*53.14%100+'%;top:'+(i*i*13.4)%95+'%;font-size:'+(i%6?.24:.8+i%4*.25)+'cqw;opacity:'+(i%7+2)/11
 stars.append(star)
}
try{
 const config=await (await fetch(api+'/banner')).json()
 if(config.active){
  const picture=document.createElement('picture')
  const src=api+'/banner?v='+config.version+'&view='
  picture.innerHTML='<source media="(max-width:640px)"><img alt="">'
  const img=picture.querySelector('img')
  img.onload=()=>{hero.classList.add('custom',config.shape);picture.hidden=false}
  picture.hidden=true
  picture.querySelector('source').srcset=src+'mobile'
  img.src=src+'desktop'
  hero.append(picture)
 }
}catch{ /* The character cards are always available offline. */ }

