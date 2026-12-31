import { pages } from '../pages.js';

export default function (gui, $) {
gui.create('terminal',sb=>({load(){
 const say=s=>{const o=$('#out').append($('<div>').text(s))[0];o.scrollTop=o.scrollHeight};
 sb.add('route:change',r=>say('[nav] /'+(typeof r==='string'?r:location.hash.slice(1))));
 say('FEAR//OS online. Type "help".');
 $('#cmd').on('keydown',function(e){
  if(e.key!=='Enter')return;
  const c=this.value.trim().toLowerCase();this.value='';if(!c)return;say('> '+c);
  if(Object.hasOwn(pages,c))location.hash=c;
  else if(c==='help')say('home  platform  services  contact  whoami  boost  clear');
  else if(c==='whoami')say('guest. Curious ones are welcome.');
  else if(c==='clear')$('#out').empty();
  else if(c==='boost'){$('#bg').css('opacity',(i,v)=>v>.8?.6:1);say('signal toggled')}
  else say('command not found: '+c);
 });
}}));
}
