// Local photographic gallery viewer. Art pixels are never regenerated.
import { attachPinchZoom } from './pinch-zoom.js?v=20261009-search-zoom-2';
const archive='./archive/art/';
const sets={
 'Selvportrætter i Trashdrag':Array.from({length:6},(_,i)=>archive+`IMG_${4184+i}.jpg`),
 'Færøske Selvportrætter':['hipie','hands','raab','finger','hair','wispher'].map(n=>archive+n+'.jpg'),
 'Det Skjulte Kys':Array.from({length:6},(_,i)=>archive+`${i+1}_400.jpg`),
 'kunst i dunst, Kollager, 30×30 cm':Array.from({length:6},(_,i)=>`./assets/art-dunst-0${i+1}.webp`),
 'Maleriserie':Array.from({length:6},(_,i)=>archive+`IMG0010_0${i+1}.jpg`),
 'Selvportrætter':['selfportrait_01.jpg','selfportrait_02.jpg'].map(n=>archive+n),
 'Voksen Dukke Leg':['CIMG1156.jpg','CIMG1159.jpg','CIMG1162.jpg','CIMG0125.jpg','DSC09669.jpg','DSC09777.jpg','DSC09832.jpg'].map(n=>archive+n),
 'Kongeligt Porcelæn':Array.from({length:9},(_,i)=>archive+`porcelaen-${i+1}.jpeg`),
 'Pige':['./assets/art-pige.webp'],
 'To sider af en sjæl':['./assets/art-cat-updated.webp']
};
const fullQuality={...Object.fromEntries(Array.from({length:6},(_,i)=>[`./assets/art-dunst-0${i+1}.webp`,archive+`kunst-i-dunst/0${i+1}.webp`])),'./assets/art-pige.webp':'./content/art/originals/pige.webp','./assets/art-cat-updated.webp':'./content/art/originals/to-sider-af-en-sjael.webp'};
const rectangle=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
export function installArtViewer({getVersion,homography}){
 const dialog=document.createElement('dialog');dialog.className='art-focus-viewer';
 dialog.innerHTML='<div class="art-focus-shade"></div><div class="art-focus-stage"></div><header class="art-focus-header"><h2></h2><button aria-label="Luk kunstvisning" class="art-focus-close">×</button></header><button class="art-focus-previous" aria-label="Forrige billede">‹</button><button class="art-focus-next" aria-label="Næste billede">›</button><span class="art-focus-count" aria-live="polite"></span>';
 document.body.append(dialog);
 const stage=dialog.querySelector('.art-focus-stage'),header=dialog.querySelector('header'),shade=dialog.querySelector('.art-focus-shade'),close=dialog.querySelector('.art-focus-close'),previous=dialog.querySelector('.art-focus-previous'),next=dialog.querySelector('.art-focus-next'),count=dialog.querySelector('.art-focus-count');
 let state=null,primary=null,busy=false,gesture=null,suppressClickUntil=0;
 const zoom=attachPinchZoom(stage,(scale,x,y)=>{
  stage.style.transform=`translate(${x}px, ${y}px) scale(${scale})`;
  stage.classList.toggle('is-zoomed',scale>1.01);
 },cancelDrag,true);
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 const wallImages=()=>[...document.querySelectorAll(`.art-preserved-layer[data-room="${getVersion()}"] .art-original[data-gallery-quad]`)];
 function sourceFor(src){return wallImages().find(el=>new URL(el.src).href===new URL(src,document.baseURI).href);}
 function corners(el){const layer=el.closest('.art-preserved-layer'),r=layer.getBoundingClientRect(),scale=r.width/1280;return JSON.parse(el.dataset.galleryQuad).map(([x,y])=>[r.left+x*scale,r.top+y*scale]);}
 function origin(src){const el=sourceFor(src);if(el)return corners(el);return state.origin;}
 const imageGap=()=>state?.title==='kunst i dunst, Kollager, 30×30 cm'?32:10;
 function target(img){
  const many=state.files.length>1,ratio=img.naturalWidth/img.naturalHeight;
  const viewport=dialog.getBoundingClientRect(),heading=header.getBoundingClientRect();
  const width=dialog.clientWidth||innerWidth,height=dialog.clientHeight||innerHeight;
  // Reserve only a sliver for neighbors; never fit three full artworks.
  const inset=Math.max(many?imageGap()+18:12,heading.left-viewport.left,width-(heading.right-viewport.left));
  const top=Math.max(52,heading.bottom-viewport.top)+8,bottom=many?30:12;
  const wMax=Math.max(1,width-inset*2),hMax=Math.max(1,height-top-bottom);
  const w=Math.min(wMax,hMax*ratio),h=w/ratio;
  return {x:(width-w)/2,y:top+(hMax-h)/2,w,h};
 }
 function matrix(q,img){return homography(rectangle(0,0,img.naturalWidth,img.naturalHeight),q);}
 async function animate(el,frames,duration=650){if(reduced())return;await el.animate(frames,{duration,easing:'cubic-bezier(.22,.7,.2,1)',fill:'none'}).finished.catch(()=>{});}
 // Interpolate projected corners rather than decomposing perspective matrices.
 // Matrix decomposition can flip a right-wall image midway through the animation.
 async function animateArtwork(img,from,to,duration=650){
  img.style.transform=matrix(from,img);
  if(reduced()){img.style.transform=matrix(to,img);return;}
  await new Promise(resolve=>{const start=performance.now();function frame(now){const progress=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-progress,3);const q=from.map((corner,i)=>corner.map((n,j)=>n+(to[i][j]-n)*ease));img.style.transform=matrix(q,img);if(progress<1)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});
 }
 function setHeader(){
  previous.hidden=state.index===0;next.hidden=state.index===state.files.length-1;count.textContent=state.files.length>1?`${state.index+1} / ${state.files.length}`:'';
 }
 function nearby(index,distance=1){
  return Array.from({length:distance*2+1},(_,i)=>index+i-distance).filter(i=>i>=0&&i<state.files.length);
 }
 function loadPicture(index){
  const current=state;
  if(current.images.has(index))return Promise.resolve(current.images.get(index));
  if(current.loading.has(index))return current.loading.get(index);
  const img=new Image();
  img.className='art-focus-image';
  img.draggable=false;
  img.alt=current.title;
  img.dataset.artIndex=String(index);
  const src=current.files[index];
  img.src=fullQuality[src]||src;
  const pending=img.decode().then(()=>{
   img.style.width=img.naturalWidth+'px';img.style.height=img.naturalHeight+'px';
   current.images.set(index,img);
   return img;
  }).finally(()=>current.loading.delete(index));
  current.loading.set(index,pending);
  return pending;
 }
 function prepareNeighbors(index,distance=1){
  return Promise.allSettled(nearby(index,distance).map(loadPicture));
 }
 function framesAt(center,indices){
  const focus=target(state.images.get(center));
  const frames=new Map([[center,focus]]);
  for(const direction of [-1,1]){
   let edge=direction<0?focus.x:focus.x+focus.w;
   for(let index=center+direction;indices.includes(index);index+=direction){
    const img=state.images.get(index);
    const w=focus.h*img.naturalWidth/img.naturalHeight;
    const x=direction<0?edge-imageGap()-w:edge+imageGap();
    frames.set(index,{x,y:focus.y,w,h:focus.h});
    edge=direction<0?x:x+w;
   }
  }
  return frames;
 }
 function position(img,{x,y,w,h},opacity){
  img.style.transform=`translate(${x}px, ${y}px) scale(${w/img.naturalWidth}, ${h/img.naturalHeight})`;
  img.style.opacity=opacity;
 }
 function showCurrent(){
  const indices=nearby(state.index).filter(index=>state.images.has(index));
  const frames=framesAt(state.index,indices);
  for(const img of [...stage.children])if(!frames.has(Number(img.dataset.artIndex)))img.remove();
  for(const [index,frame] of frames){
   const img=state.images.get(index),active=index===state.index;
   img.classList.toggle('art-focus-primary',active);
   img.classList.toggle('art-focus-peek',!active);
   if(active)img.removeAttribute('aria-label');
   else img.setAttribute('aria-label',index<state.index?'Vis forrige billede':'Vis næste billede');
   img.removeAttribute('aria-hidden');
   position(img,frame,active?1:.75);
   if(img.parentNode!==stage)stage.append(img);
  }
  setHeader();
 }
 function travelTo(destination){
  const current=state.index;
  // Keep the entire run of images mounted as one strip throughout the movement.
  const indices=[...new Set([...nearby(current),...nearby(destination)])].filter(index=>state.images.has(index));
  const from=framesAt(current,indices),to=framesAt(destination,indices);
  const slides=indices.map(index=>({
   img:state.images.get(index),from:from.get(index),to:to.get(index),before:index===current?1:.75,after:index===destination?1:.75
  })).filter(slide=>slide.from&&slide.to);
  const middle=from.get(current),incoming=from.get(destination);
  const distance=Math.abs(incoming.x+incoming.w/2-middle.x-middle.w/2);
  function paint(progress){
   const mix=(from,to)=>from+(to-from)*progress;
   for(const slide of slides){
    const {img,from,to,before,after}=slide;
    position(img,{x:mix(from.x,to.x),y:mix(from.y,to.y),w:mix(from.w,to.w),h:mix(from.h,to.h)},mix(before,after));
    if(img.parentNode!==stage){
     img.setAttribute('aria-hidden','true');
     stage.append(img);
    }
   }
  }
  paint(0);
  return {destination,distance,paint};
 }
 async function settleTravel(travel,progress,commit){
  const end=commit?1:0,duration=reduced()?0:160+260*Math.abs(end-progress);
  if(duration)await new Promise(resolve=>{
   let start;
   function frame(now){
    start??=now;
    const t=Math.min(1,(now-start)/duration);
    travel.paint(progress+(end-progress)*(1-Math.pow(1-t,3)));
    if(t<1)requestAnimationFrame(frame);else resolve();
   }
   requestAnimationFrame(frame);
  });
  if(commit){
   state.index=travel.destination;
   primary=state.images.get(state.index);
   hideWall();
  }
  showCurrent();
  prepareNeighbors(state.index,2);
 }
 function hideWall(){wallImages().forEach(el=>el.style.visibility=el===sourceFor(state.files[state.index])?'hidden':'');}
 async function open(button,event,title,files){
  if(busy||state)return;busy=true;
  const candidates=wallImages().filter(el=>files.some(src=>new URL(src,document.baseURI).href===el.src));
  const sourceIndex=files.indexOf(button.dataset.artSource);
  let index=0;if(sourceIndex!==-1){index=sourceIndex;}else if(button.dataset.artSeriesIndex!==undefined){index=Number(button.dataset.artSeriesIndex);}else if(candidates.length){const chosen=candidates.reduce((best,el)=>{const r=el.getBoundingClientRect(),d=Math.hypot(event.clientX-(r.left+r.width/2),event.clientY-(r.top+r.height/2));return !best||d<best.d?{el,d}:best;},null).el;index=files.findIndex(src=>new URL(src,document.baseURI).href===chosen.src);}
  else if(title==='Kongeligt Porcelæn'){const n=[...button.parentElement.children].indexOf(button);index=({6:4,7:0,8:2,9:7})[n]??0;}
  const r=button.getBoundingClientRect();state={title,files,index,button,origin:rectangle(r.left,r.top,r.width,r.height),images:new Map(),loading:new Map()};
  try{primary=await loadPicture(index);primary.classList.add('art-focus-primary');
   dialog.setAttribute('aria-label',title);dialog.querySelector('h2').textContent=title;dialog.showModal();document.body.classList.add('art-focus-open');stage.replaceChildren(primary);const t=target(primary);setHeader();hideWall();
   const neighbors=prepareNeighbors(index);
   prepareNeighbors(index,2);
   await Promise.all([animateArtwork(primary,origin(files[index]),rectangle(t.x,t.y,t.w,t.h)),animate(shade,[{opacity:0},{opacity:1}]),animate(header,[{opacity:0},{opacity:1}])]);
   await neighbors;close.focus();
  }catch(error){console.error('Unable to open artwork',error);await finish();}finally{busy=false;layout();}
 }
 async function move(delta){
  if(!state||busy||gesture?.travel)return;
  const index=state.index+delta;
  if(index<0||index>=state.files.length)return;
  zoom.reset();busy=true;
  try{
   await prepareNeighbors(index);
   if(state.images.has(index))await settleTravel(travelTo(index),0,true);
  }finally{busy=false;}
 }
 async function finish(){if(!state)return;zoom.reset();wallImages().forEach(el=>el.style.visibility='');const button=state.button;state=null;primary=null;gesture=null;dialog.close();stage.replaceChildren();document.body.classList.remove('art-focus-open');button?.focus();}
 async function shut(){
  if(!state||busy)return;cancelDrag();zoom.reset();busy=true;
  for(const img of [...stage.children])if(img!==primary)img.remove();
  const img=primary,t=target(img),from=rectangle(t.x,t.y,t.w,t.h);let to=origin(state.files[state.index]);
  const installation=state.title==='Voksen Dukke Leg';
  if(installation){const r=state.button.getBoundingClientRect(),scale=Math.min(r.width/t.w,r.height/t.h),w=t.w*scale,h=t.h*scale;to=rectangle(r.left+(r.width-w)/2,r.top+(r.height-h)/2,w,h);}
  await Promise.all([animateArtwork(img,from,to),...((installation||state.title==='Kongeligt Porcelæn')?[animate(img,[{opacity:1},{opacity:0}])]:[]),animate(shade,[{opacity:1},{opacity:0}]),animate(header,[{opacity:1},{opacity:0}])]);
  await finish();busy=false;
 }
 document.addEventListener('click',event=>{const button=event.target.closest('.ship.section-4.is-open .art-hotspot');if(!button)return;const title=button.dataset.artTitle||(window.DennisLanguage?.sourceAttribute(button,'aria-label')||button.getAttribute('aria-label'))?.replace(/^Åbn /,'');if(!sets[title])return;event.preventDefault();event.stopImmediatePropagation();const files=title==='Selvportrætter'&&getVersion()===2?[...sets[title]].reverse():sets[title];open(button,event,title,files);},true);
 close.onclick=shut;previous.onclick=()=>move(-1);next.onclick=()=>move(1);shade.onclick=shut;
 dialog.addEventListener('cancel',e=>{e.preventDefault();shut();});
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape')e.stopPropagation();
  if(e.key==='Tab'){
   const controls=[close,previous,next].filter(button=>!button.hidden&&!button.disabled&&button.getClientRects().length);
   const index=controls.indexOf(document.activeElement);
   e.preventDefault();
   const target=index<0?(e.shiftKey?controls.at(-1):controls[0]):controls[(index+(e.shiftKey?-1:1)+controls.length)%controls.length];
   target?.focus();
  }
  if(e.key==='ArrowRight'){e.preventDefault();move(1);}
  if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}
 });
 function cancelDrag(){
  if(!gesture)return;
  const {id,travel}=gesture;
  gesture=null;
  if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);
  if(travel&&state)showCurrent();
 }
 stage.addEventListener('pointerdown',event=>{
  if(!state||busy||gesture||!event.isPrimary||event.button!==0||zoom.isZoomed()||zoom.isPinching())return;
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,direction:0,progress:0};
 });
 stage.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  if(!gesture.direction){
   if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){cancelDrag();return;}
   if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy))return;
   gesture.direction=dx<0?1:-1;
   stage.setPointerCapture(gesture.id);
  }
  const destination=state.index+gesture.direction;
  if(!gesture.travel&&destination>=0&&destination<state.files.length&&nearby(destination).every(index=>state.images.has(index))){
   gesture.travel=travelTo(destination);
  }
  if(gesture.travel){
   gesture.progress=Math.max(0,Math.min(1,-dx*gesture.direction/gesture.travel.distance));
   gesture.travel.paint(gesture.progress);
  }
  event.preventDefault();
 });
 async function finishDrag(event){
  if(!gesture||gesture.id!==event.pointerId)return;
  const {direction,travel,progress,x}=gesture;
  gesture=null;
  if(stage.hasPointerCapture(event.pointerId))stage.releasePointerCapture(event.pointerId);
  if(!direction)return;
  event.preventDefault();
  suppressClickUntil=performance.now()+400;
  const commit=event.type==='pointerup'&&(x-event.clientX)*direction>45;
  if(!travel){if(commit)await move(direction);return;}
  busy=true;
  try{await settleTravel(travel,progress,commit);}finally{busy=false;}
 }
 stage.addEventListener('pointerup',finishDrag);
 stage.addEventListener('pointercancel',finishDrag);
 stage.addEventListener('lostpointercapture',event=>{if(event.target===stage)finishDrag(event);});
 stage.addEventListener('click',event=>{
  if(performance.now()<suppressClickUntil)return;
  const peek=event.target.closest('.art-focus-peek');
  if(peek&&state)move(Number(peek.dataset.artIndex)-state.index);
 });
 function layout(){if(!state||busy||!primary)return;cancelDrag();showCurrent();}
 window.addEventListener('resize',layout);
}
