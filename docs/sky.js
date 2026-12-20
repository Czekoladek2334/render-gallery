// A moonlit ridge, drawn in layers at the viewport's pixel density.
const canvas = document.querySelector('canvas')
function landscape(){
 const {width:w,height:h}=canvas.getBoundingClientRect()
 const px=Math.min(2,devicePixelRatio)
 canvas.width=w*px;canvas.height=h*px
 const c=canvas.getContext('2d')
 c.scale(px,px)
 let seed=414
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function gradient(x,y,a,b,colors,r){
  const g=r?c.createRadialGradient(x,y,0,x,y,r):c.createLinearGradient(x,y,a,b)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  c.fillStyle=g
 }
 const X=w*(w<650?.78:.735),Y=h*(w<650?.41:.46),R=Math.min(h*.277,w*.152)
 gradient(0,0,0,h,['#0f0d26','#292051','#604199','#ce86ac','#ffb696'])
 c.fillRect(0,0,w,h)
 gradient(X,Y,0,0,['#ffe8d9','#e98acf66','#d875c200'],R*3.4)
 c.fillRect(0,0,w,h)
 function disc(x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 for(let i=0;i<w*.37;i++){
  const x=w*rand(),y=h*rand()*.77
  c.fillStyle='rgba(255,244,238,'+rand()*.8+')'
  const r=rand()**7*1+.4;disc(x,y,r)
  if(i%27===0){c.fillRect(x-3,y-.4,6,.8);c.fillRect(x-.4,y-4,.8,8)}
 }
 for(const [x,y,l] of [[.5,.4,.12],[.92,.17,.055],[.56,.225,.06],[.188,.24,.048]]){
  gradient(w*x,h*y,w*(x+l),h*y-l*w*.39,['#fff3de','#ebc4ff00'])
  c.beginPath();c.moveTo(w*x,h*y);c.lineTo(w*(x+l),h*y-l*w*.39);c.lineTo(w*x+2,h*y+1);c.fill()
 }
 gradient(X,Y-R,X,Y+R,['#fff6de','#ffd3b9','#ff96ac']);disc(X,Y,R)
 for(let i=0;i<34;i++){
  c.strokeStyle='#ffdad933';c.lineWidth=rand()*2
  c.beginPath();c.ellipse(X+(rand()-.5)*8*R,Y+R*(.15+rand()),R*(.3+rand()*.62),rand()*1.4,0,0,7);c.stroke()
 }
 function polygon(p,fill){
  c.fillStyle=fill;c.beginPath();p.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill()
 }
 for(let layer=0;layer<4;layer++){
  let ridge=[]
  const color=['#89508e','#5e3a79','#372452','#19142f'][layer]
  for(let x=-5;x<w+6;x+=3){
   const u=x/w
   const y=h*(.68+layer*.087+.057*Math.sin(16*u+layer*7)+.035*Math.sin(u*43+layer*3)+.011*rand()-.22*Math.max(0,1-7*Math.abs(u-.93))-.1*Math.max(0,1-8*Math.abs(u-.42)))
   ridge.push([x,y])
   if(layer>0&&rand()<.52){
    const t=(.016+rand()**3*.035)*h*layer
    polygon([[x-t*.18,y+3],[x,y-t],[x+t*.18,y+3]],color)
   }
  }
  polygon([...ridge,[w,h],[0,h]],color)
 }
 c.save();c.translate(X,Y+R*.68);c.scale(R/110,R/110)
 const ink='#100e20'
 polygon([[-235,260],[-152,77],[-72,46],[-62,30],[-15,22],[22,28],[78,40],[121,65],[390,262]],ink)
 c.fillStyle=ink
 // A little familiar and its curled tail
 c.beginPath();c.moveTo(-20,30);c.bezierCurveTo(-40,11,-16,-6,-12,-30);c.lineTo(13,-30);c.bezierCurveTo(10,-6,38,12,23,32);c.fill()
 disc(0,-39,23)
 polygon([[-22,-39],[-26,-76],[-4,-55],[7,-54],[24,-75],[21,-36]],ink)
 const tail=new Path2D('M8 28 C53 33 67 5 53 -15 C32 -44 71 -64 82 -37 C65 -44 58 -33 71 -17 C104 29 38 51 9 38Z')
 c.fill(tail)
 c.fillStyle='#ffb7ab';c.fillRect(-15,-18,31,4)
 c.fillStyle=ink;c.fill(new Path2D('M-10 -19 C-39 -18 -46 -50 -88 -28 C-40 -41 -45 6 -10 -12Z'))
 c.restore()
 gradient(0,0,w*.7,0,['#0e0d20d9','#19102aa8','#1f123000']);c.fillRect(0,0,w,h)
 gradient(0,h*.74,0,h,['#0f0e1800','#0f0e18']);c.fillRect(0,0,w,h)
}
new ResizeObserver(landscape).observe(canvas)

