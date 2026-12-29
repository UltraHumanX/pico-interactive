// Shared controls for the two frame sequences. The renderer is loaded on demand.
window.createPicoFlow=function({box,cache,wobble,still,maximum,menu,initialRate}){
let rate=initialRate,mode=0
let host=window
try{if(parent.location.origin===location.origin)host=parent}catch{}
const test=host.motionTest?.compare?host.motionTest:null
const requests=host.picoMotionFields??=new Map()
function loadField(name){
 if(!requests.has(name))requests.set(name,(async()=>{
   const r=await fetch('motion/'+name+'.bin')
   if(!r.ok)throw Error(r.status)
   const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
   if(bytes.length!==(name==='wire'?48:23)*128*128*4)throw Error('Invalid motion data')
   return bytes
 })())
 return requests.get(name)
}

let graphics
const canvas=document.createElement('canvas')
canvas.width=canvas.height=1
function canRender(){
 if(graphics!==undefined)return !!graphics
 try{graphics=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false})}
 catch{graphics=null}
 return !!graphics
}
canvas.style.cssText='display:none;pointer-events:none;position:absolute;inset:0;width:100%;height:100%;object-fit:cover'
box.append(canvas)
const defaultFlow=()=>rate===.25||rate===.5?3:0
let active=test?test.enabled||0:defaultFlow(),paint=null,failed=false,decodeError=false
function hideFlow(){if(canvas.style.display!=='none')canvas.style.display='none'}
const fields=new Map()
const fieldName=()=>wobble||mode===1?'wire':'flow'
const supported=()=>!still()
let engineRequest,liveError=false
function ensureField(){
 const name=fieldName()
 if(fields.has(name))return
 const entry={bytes:null,error:false}
 fields.set(name,entry)
 loadField(name).then(bytes=>{entry.bytes=bytes},e=>{entry.error=true;console.warn(e)}).then(reportFlow)
}
let updateButton=()=>{}
function selectSpeed(){
 if(!test){
   active=defaultFlow()
   hideFlow()
 }
 reportFlow()
}
function mountInterpolation(menu){
 if(test)return
 const style=document.createElement('style')
 style.textContent=`
 #s3 .motion-switch{position:absolute;left:770px;top:916px;transform:translateX(-100%);z-index:21}
 #s3 .speed{z-index:22}
 #s3 .motion-switch[hidden]{display:none!important}
 body main#s3 .motion-switch button{display:block;height:48px;cursor:pointer;background:transparent;color:#fff;border:0;border-radius:999px;padding:0;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none;touch-action:manipulation;font:500 21.6px/1 Pico,sans-serif;white-space:nowrap;transition:none;transform:none;-webkit-tap-highlight-color:transparent}
 #s3 .motion-face{display:flex;align-items:center;gap:10px;height:100%;padding:0 23px 0 18px;border-radius:inherit;pointer-events:none;position:relative;overflow:hidden;isolation:isolate}
 body main#s3 .motion-switch button[aria-pressed=false] .motion-face{box-shadow:inset 0 0 0 1px #ffffff26!important}
 body main#s3 .motion-switch button[aria-pressed=true] .motion-face{background:#c9ff42;color:#040301;box-shadow:none!important}
 #s3 .motion-icon{width:24px;height:24px;display:block}
 #s3 .motion-icon svg{display:block;width:100%;height:100%;pointer-events:none}
 #s3 .motion-icon{position:relative}
 #s3 .motion-switch button.preparing .motion-face::before{
   content:'';position:absolute;inset:0;pointer-events:none;z-index:-1;
   background:linear-gradient(112deg,transparent 28%,#fff3 41%,#ffffffa6 50%,#fff3 59%,transparent 72%);
   animation:flow-shine 1.15s cubic-bezier(.36,0,.4,1) infinite
 }
 @keyframes flow-shine{from{transform:translateX(-85%)}to{transform:translateX(85%)}}
 @media(prefers-reduced-motion:reduce){#s3 .motion-switch button.preparing .motion-face::before{display:none}}
 #s3 .motion-switch .preparing .motion-icon svg{visibility:hidden}
 #s3 .motion-switch .preparing .motion-icon::after{
   content:'';position:absolute;inset:10%;box-sizing:border-box;border-radius:50%;
   border:2px solid currentColor;border-right-color:transparent;
   animation:flow-spin .72s linear infinite
 }
 @keyframes flow-spin{to{transform:rotate(1turn)}}
 @media(prefers-reduced-motion:reduce){#s3 .motion-switch .preparing .motion-icon::after{animation:none}}
 #s3 .motion-switch button:disabled{opacity:.42;pointer-events:none}
 #s3 .motion-switch[tabindex]{cursor:help;touch-action:manipulation}
 #s3 .motion-switch:focus-visible{outline:2px solid white;outline-offset:3px;border-radius:99px}
 #s3 .motion-help{display:none;position:absolute;bottom:calc(100% + 10px);left:0;box-sizing:border-box;width:min(255px,72vw);padding:11px 14px;background:#282725;border:1px solid #ffffff20;border-radius:14px;color:#fff;white-space:normal;text-align:left;font:500 14px/1.4 Pico,sans-serif;pointer-events:none;z-index:25}
 #s3 .motion-switch.help-open .motion-help{display:block}
 @media(min-width:1100px){#s3 .motion-help{width:326px;font-size:19px;padding:14px 18px}}
 #s3 .motion-switch button:focus-visible{outline:2px solid white;outline-offset:4px}
 @media(max-width:1099px){
 body main#s3[id]>.switches{display:grid;grid-template-columns:1fr auto;grid-template-rows:44px 44px;row-gap:18px;align-items:center}
 #s3 .tabs{justify-self:start}
 body main#s3[id]>.switches.motion-inline{grid-template-columns:1fr auto auto;grid-template-rows:44px;column-gap:12px}
 #s3 .switches.motion-inline .motion-switch{grid-column:2;grid-row:1}
 #s3 .switches.motion-inline .speed{grid-column:3;grid-row:1}
 #s3 .motion-switch{grid-column:1/-1;grid-row:2;justify-self:start}
 body main#s3 .motion-switch button{height:44px;font-size:clamp(13px,3.7vw,16px)}
 #s3 .motion-face{gap:8px;padding:0 17px 0 14px}
 #s3 .motion-icon{width:20px;height:20px}
 }
 `
 if(wobble)style.textContent=style.textContent.replaceAll('#s3','#s4').replace('left:770px;top:916px;transform:translateX(-100%)','left:1154px;top:562px')
 document.head.append(style)
 const wrap=document.createElement('div'),toggle=document.createElement('button'),note=document.createElement('span')
 wrap.className='motion-switch'
 toggle.type='button'
 toggle.setAttribute('aria-label','Frame Interpolation')

 toggle.innerHTML='<span class="motion-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" aria-hidden="true"><path d="M3 7C9 1 15 13 21 7M3 12C9 6 15 18 21 12M3 17C9 11 15 23 21 17"/></svg></span>'
 note.className='motion-note';note.textContent='Frame Interpolation'
 const face=document.createElement('span')
 face.className='motion-face'
 face.append(toggle.firstElementChild,note);toggle.append(face);wrap.append(toggle);menu.after(wrap)
 const help=document.createElement('span')
 help.className='motion-help';help.id='flow-help';help.setAttribute('role','tooltip')
 wrap.append(help)
 let dismiss
 function closeHelp(){clearTimeout(dismiss);wrap.classList.remove('help-open')}
 function explain(e){
   if(!toggle.disabled)return
   clearTimeout(dismiss);wrap.classList.add('help-open')
   if(e.type==='click')dismiss=setTimeout(closeHelp,4200)
 }
 wrap.addEventListener('pointerenter',explain)
 wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')closeHelp()})
 wrap.addEventListener('focus',explain)
 wrap.addEventListener('blur',closeHelp)
 wrap.addEventListener('click',explain)
 wrap.addEventListener('keydown',e=>{if(e.key==='Escape')closeHelp()})
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))closeHelp()})

 requestAnimationFrame(()=>{
   const row=wrap.closest('.switches')
   if(!row)return
   const tabs=row.querySelector('.tabs')
   function fit(){
     if(wrap.hidden)return
     if(innerWidth>=1100){
       wrap.style.left=(wobble?menu.offsetLeft+menu.offsetWidth+14:menu.offsetLeft-14)+'px'
       row.classList.remove('motion-inline')
       return
     }
     wrap.style.removeProperty('left')
     const room=row.clientWidth-tabs.offsetWidth-toggle.offsetWidth-Math.max(menu.offsetWidth,94)
     row.classList.toggle('motion-inline',room>=36)
   }
   const observer=new ResizeObserver(fit)
   for(const node of [row,tabs,menu,toggle])observer.observe(node)
   fit()
 })
 const spring='linear(0, 0.002 0.3%, 0.01 0.7%, 0.038 1.4%, 0.08 2.1%, 0.144 2.9%, 0.282 4.3%, 0.745 8.5%, 0.867 9.8%, 0.963 11%, 1.046 12.3%, 1.107 13.6%, 1.128 14.2%, 1.147 14.9%, 1.161 15.6%, 1.17 16.3%, 1.174 17%, 1.175 17.8%, 1.171 18.6%, 1.163 19.4%, 1.138 21.1%, 1.051 25.6%, 1.03 26.8%, 1.013 28%, 0.997 29.3%, 0.984 30.7%, 0.975 32.1%, 0.971 33.5%, 0.969 35.1%, 0.971 36.8%, 0.998 45.4%, 1.003 48%, 1.005 50.7%, 1.005 54.2%, 0.999 67.7%, 1)'
 const rebound=CSS.supports('animation-timing-function',spring)?spring:'cubic-bezier(.15,1.5,.3,1)'
 let pulse,held=null,pointerClick=false
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function moveFace(phase){
   const start=getComputedStyle(face).transform
   pulse?.cancel()
   if(!face.animate||reduced.matches)return
   const down='scale(.89)'
   if(phase==='hold'){
     pulse=face.animate([{transform:start},{transform:down}],{duration:56,easing:'ease-out',fill:'forwards'})
     return
   }
   const frames=[{transform:start,easing:rebound},{transform:'scale(1)'}]
   if(phase==='tap'){
     frames[0].easing='ease-out'
     frames.splice(1,0,{transform:down,offset:.07,easing:rebound})
   }
   pulse=face.animate(frames,phase==='tap'?800:744)
 }
 function release(e){
   if(held===null||e.pointerId!=null&&held!==e.pointerId)return
   const quick=e.type==='pointerup'&&pulse?.currentTime<55
   held=null
   moveFace(quick?'tap':'release')
 }
 toggle.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||toggle.disabled||held!==null)return
   held=e.pointerId
   moveFace('hold')
 })
 for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,release,true)
 toggle.addEventListener('lostpointercapture',release)
 toggle.onclick=e=>{
   pointerClick=e.detail>0
   try{switchFlow(active?0:3)}finally{pointerClick=false}
 }
 let spinnerTimer=0
 updateButton=()=>{
   wrap.hidden=!supported()
   const unavailable=graphics===null||failed||fields.get(fieldName())?.error||decodeError
   const pressed=String(active===3&&!unavailable)
   if(!pointerClick&&held===null&&!wrap.hidden&&!unavailable&&toggle.hasAttribute('aria-pressed')&&toggle.getAttribute('aria-pressed')!==pressed)moveFace('tap')
   toggle.setAttribute('aria-pressed',pressed)
   const busy=active===3&&!wrap.hidden&&!unavailable&&(!paint||!fields.get(fieldName())?.bytes)
   toggle.setAttribute('aria-busy',String(busy))
   toggle.setAttribute('aria-label',busy?'Preparing frame interpolation':unavailable?'Frame interpolation unavailable':'Frame Interpolation')
   if(busy){
     if(!spinnerTimer)spinnerTimer=setTimeout(()=>toggle.classList.add('preparing'),120)
   }else{
     clearTimeout(spinnerTimer);spinnerTimer=0
     toggle.classList.remove('preparing')
   }
   toggle.disabled=unavailable
   if(unavailable){
     wrap.tabIndex=0
     wrap.setAttribute('role','button');wrap.setAttribute('aria-disabled','true')
     wrap.setAttribute('aria-label','Frame Interpolation')
     wrap.setAttribute('aria-describedby',help.id)
     const reason=graphics===null?'WebGL 2 is unavailable. Enable WebGL and hardware acceleration in your browser, then reload.':'Interpolation could not load. Reload the page to try again.'
     if(help.textContent!==reason)help.textContent=reason
   }else{
     closeHelp()
     for(const key of ['tabindex','role','aria-disabled','aria-label','aria-describedby'])wrap.removeAttribute(key)
   }
 }
 updateButton()
}
function reportFlow(){
 if(active&&supported()&&!canRender())active=0
 updateButton()
 const labels=['Исходные кадры','Смешивание соседних кадров','Расчёт движения на GPU','Готовые карты движения']
 if(active&&supported()&&!engineRequest)engineRequest=prepareFlow(mode).catch(fallback)
 if(active===3&&supported())ensureField()
 const entry=fields.get(fieldName())
 if(test)test.statusLine.textContent=
  !supported()?'Выберите Film для сравнения':decodeError?'Не удалось открыть кадры AVIF':
  !active?labels[0]:
  failed?'WebGL2 недоступен · оригинал':active===2&&liveError?'MEMC недоступен · оригинал':
  active===3&&entry?.error?'Карты не загрузились · оригинал':
  active===3&&!entry?.bytes?'Загрузка карт движения…':!paint?'Загрузка кадров…':labels[active]
}
const switchFlow=on=>{active=on===true?3:on;if(!on)hideFlow();reportFlow()}
function fallback(e){console.warn(e);failed=true;paint=null;hideFlow();reportFlow()}
canvas.addEventListener('webglcontextlost',()=>{graphics=null;fallback('context lost')})
let lastDraw=''
function renderFlow(i,t){
 const entry=fields.get(fieldName())
 if(!active||!paint||!supported()||i>=maximum()||(active===3&&!entry?.bytes)||(active===2&&liveError))return hideFlow()
 // 30 fps source at 1x: one midpoint per pair, even on 120 Hz screens.
 if(rate===1){
   t=t<.5?0:.5
   const key=active+':'+i+':'+t
   if(lastDraw===key&&canvas.style.display==='block')return
   lastDraw=key
 }else lastDraw=''
 try{if(paint(i,t,entry?.bytes,mode,active)===false)return hideFlow();if(active===2&&liveError)return hideFlow();canvas.style.display='block'}catch(e){fallback(e)}
}
async function prepareFlow(initialMode){
 const lib=host.picoMotionEngine??=import('./engine.js')
 const first=cache[initialMode][0]
 await Promise.all([lib,first.decode().catch(e=>{decodeError=true;throw e})])
 paint=(await lib).setup(canvas,cache,wobble,initialMode,e=>{liveError=true;reportFlow();console.warn(e)})
 reportFlow()
}

mountInterpolation(menu)
if(test)window.switchFlow=switchFlow
if(!window.WebGL2RenderingContext)graphics=null
else if('IntersectionObserver' in window){
 const check=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){
     check.disconnect()
     canRender()
     reportFlow()
   }
 })
 check.observe(box)
}else{canRender();reportFlow()}
return {
 hide:hideFlow,draw:renderFlow,
 speed(value){rate=value;selectSpeed()},
 view(value){mode=value;hideFlow();reportFlow()}
}
}
