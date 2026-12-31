import { pages } from '../pages.js';

export default function (gui, $) {
gui.create('router',sb=>({load(){
 $('nav').html(Object.keys(pages).map(k=>`<a href="#${k}">${k}</a>`).join(''));
 const go=()=>{const h=location.hash.slice(1),r=Object.hasOwn(pages,h)?h:'home';
  $('#view').stop(true,true).hide().html(pages[r]).fadeIn(250);
  $('nav a').removeClass('on').filter(`[href="#${r}"]`).addClass('on');
  sb.emit('route:change',r);};
 $(window).on('hashchange.fear',go);go();
},unload(){$(window).off('.fear')}}));
}
