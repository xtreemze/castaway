import {stories} from './episodes.js';
import {EVENTS} from '../story-catalog.mjs';

const paths={
 sound:'M11 5 6 9H3v6h3l5 4z M16 9l6 6m0-6-6 6',
 audible:'M11 5 6 9H3v6h3l5 4z M15 8q4 4 0 8 M18 5q7 7 0 14',
 next:'M5 5v14l11-7z M19 5v14',
 pause:'M8 5v14M16 5v14',
 play:'M6 4v16l13-8z',
 night:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 day:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 browse:'M3 5h18v14H3z M9 5v14 M3 12h6 M13 9l4 3-4 3z'
};
const $=id=>document.getElementById(id);
export function label(id,text,icon=id){
 const button=$(id);
 button.textContent=text;
 button.title=text;
 button.setAttribute('aria-label',text);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke="black" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" d="'+paths[icon]+'"/></svg>';
 button.style.setProperty('--icon','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
}
export function setupControls(preview,onVisibility){
 for(const id of ['sound','next','pause','night','reset','browse'])label(id,$(id).textContent);
 const scenes=stories.map(([title],i)=>({id:'episode-'+i,title})).concat(EVENTS);
 if(!scenes.some(scene=>scene.id===preview.id))preview.id=null;
 $('live').hidden=!preview.id;
 for(const {id,title} of scenes){
   const link=document.createElement('a');
   link.href='?storyPreview='+encodeURIComponent(id);
   link.textContent=title;
   if(id===preview.id)link.setAttribute('aria-current','page');
   $('episodes').append(link);
 }
 const dialog=$('library');
 const ui=$('ui');
 $('watch').addEventListener('click',()=>{
   dialog.close();
   if($('pause').textContent==='Resume')$('pause').click();
   ui.inert=true;
   ui.classList.add('watching');
 });
 function reveal(){
   if(!ui.classList.contains('watching'))return;
   ui.classList.remove('watching');
   ui.inert=false;
 }
 document.addEventListener('pointerdown',reveal);
 document.addEventListener('keydown',event=>{
   if(!ui.classList.contains('watching')||event.defaultPrevented||event.isComposing)return;
   reveal();
   if(event.key==='Escape'){
     event.preventDefault();
     $('browse').focus();
   }
 });
 $('browse').addEventListener('click',()=>{dialog.showModal();onVisibility()});
 dialog.addEventListener('close',onVisibility);
 dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const box=dialog.getBoundingClientRect();
   if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
 });
}
