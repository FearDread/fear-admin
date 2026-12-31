export default function (gui, $) {
gui.create('network',()=>{let id;return{load(){
 const c=$('#bg')[0],x=c.getContext('2d'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;let n=[];
 const fit=()=>{c.width=innerWidth;c.height=innerHeight;n=Array.from({length:Math.min(110,c.width*c.height/11000|0)},()=>({x:Math.random()*c.width,y:Math.random()*c.height,a:Math.random()-.5,b:Math.random()-.5}));if(still)draw()};
 const draw=()=>{x.clearRect(0,0,c.width,c.height);
  n.forEach((p,i)=>{if(!still){p.x=(p.x+p.a*.6+c.width)%c.width;p.y=(p.y+p.b*.6+c.height)%c.height}
   n.slice(i+1).forEach(q=>{const d=Math.hypot(p.x-q.x,p.y-q.y);if(d<130){x.strokeStyle=`rgba(120,110,255,${1-d/130})`;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x,q.y);x.stroke()}});
   x.fillStyle=i%3?'#5b9dff':'#c08bff';x.beginPath();x.arc(p.x,p.y,i%9?1.6:3,0,7);x.fill()});
  if(!still)id=requestAnimationFrame(draw)};
 $(window).on('resize.net',()=>{cancelAnimationFrame(id);fit();if(!still)draw()});fit();if(!still)draw();
},unload(){cancelAnimationFrame(id);$(window).off('.net')}}});
}
