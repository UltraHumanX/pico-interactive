// Inserted inside sequence() on the standalone motion test page only.
const canvas=document.createElement('canvas')
canvas.style.cssText='display:none;pointer-events:none;position:absolute;inset:0;width:100%;height:100%;object-fit:cover'
box.append(canvas)
let active=parent.motionTest.enabled===true?3:parent.motionTest.enabled,paint=null,failed=false,decodeError=false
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
 parent.motionTest.loadField(name).then(bytes=>{entry.bytes=bytes},e=>{entry.error=true;console.warn(e)}).then(reportFlow)
}
let updateButton=()=>{}
function selectSpeed(){
 if(!parent.motionTest.compare){
   active=rate===.25?3:0
   hideFlow()
 }
 reportFlow()
}
function mountInterpolation(menu){
 if(parent.motionTest.compare)return
 const style=document.createElement('style')
 style.textContent=`
 #s3 .motion-switch{position:absolute;left:770px;top:916px;transform:translateX(-100%);z-index:21}
 #s3 .speed{z-index:22}
 #s3 .motion-switch[hidden]{display:none!important}
 body main#s3 .motion-switch button{display:flex;align-items:center;gap:10px;height:48px;cursor:pointer;background:transparent;color:#fff;border:0;border-radius:999px;padding:0 23px 0 18px;touch-action:manipulation;font:500 21.6px/1 Pico,sans-serif;white-space:nowrap;transition:background-color .15s,color .15s}
 body main#s3 .motion-switch button[aria-pressed=false]{box-shadow:inset 0 0 0 1px #ffffff26!important}
 body main#s3 .motion-switch button[aria-pressed=true]{background:#c9ff42;color:#040301;box-shadow:none!important}
 #s3 .motion-icon{width:24px;height:24px;display:block}
 #s3 .motion-icon svg{display:block;width:100%;height:100%;pointer-events:none}
 #s3 .motion-icon{position:relative}
 #s3 .motion-switch button.preparing{position:relative;overflow:hidden;isolation:isolate}
 #s3 .motion-switch button.preparing::before{
   content:'';position:absolute;inset:0;pointer-events:none;z-index:-1;
   background:linear-gradient(112deg,transparent 28%,#fff3 41%,#ffffffa6 50%,#fff3 59%,transparent 72%);
   animation:flow-shine 1.15s cubic-bezier(.36,0,.4,1) infinite
 }
 @keyframes flow-shine{from{transform:translateX(-85%)}to{transform:translateX(85%)}}
 @media(prefers-reduced-motion:reduce){#s3 .motion-switch button.preparing::before{display:none}}
 #s3 .motion-switch .preparing .motion-icon svg{visibility:hidden}
 #s3 .motion-switch .preparing .motion-icon::after{
   content:'';position:absolute;inset:10%;box-sizing:border-box;border-radius:50%;
   border:2px solid currentColor;border-right-color:transparent;
   animation:flow-spin .72s linear infinite
 }
 @keyframes flow-spin{to{transform:rotate(1turn)}}
 @media(prefers-reduced-motion:reduce){#s3 .motion-switch .preparing .motion-icon::after{animation:none}}
 #s3 .motion-switch button:focus-visible{outline:2px solid white;outline-offset:4px}
 @media(max-width:1099px){
 body main#s3[id]>.switches{display:grid;grid-template-columns:1fr auto;grid-template-rows:44px 44px;row-gap:18px;align-items:center}
 #s3 .tabs{justify-self:start}
 body main#s3[id]>.switches.motion-inline{grid-template-columns:1fr auto auto;grid-template-rows:44px;column-gap:12px}
 #s3 .switches.motion-inline .motion-switch{grid-column:2;grid-row:1}
 #s3 .switches.motion-inline .speed{grid-column:3;grid-row:1}
 #s3 .motion-switch{grid-column:1/-1;grid-row:2;justify-self:start}
 body main#s3 .motion-switch button{gap:8px;height:44px;padding:0 17px 0 14px;font-size:clamp(13px,3.7vw,16px)}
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
 toggle.append(note);wrap.append(toggle);menu.after(wrap)
 toggle.onclick=()=>window.switchFlow(active?0:3)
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
 let spinnerTimer=0
 updateButton=()=>{
   wrap.hidden=!supported()
   const unavailable=failed||fields.get(fieldName())?.error||decodeError
   toggle.setAttribute('aria-pressed',String(active===3&&!unavailable))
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
 }
 updateButton()
}
function reportFlow(){
 updateButton()
 const labels=['Исходные кадры','Смешивание соседних кадров','Расчёт движения на GPU','Готовые карты движения']
 if(active&&supported()&&!engineRequest)engineRequest=prepareFlow(mode).catch(fallback)
 if(active===3&&supported())ensureField()
 const entry=fields.get(fieldName())
 parent.motionTest.statusLine.textContent=
  !supported()?'Выберите Film для сравнения':decodeError?'Не удалось открыть кадры AVIF':
  !active?labels[0]:
  failed?'WebGL2 недоступен · оригинал':active===2&&liveError?'MEMC недоступен · оригинал':
  active===3&&entry?.error?'Карты не загрузились · оригинал':
  active===3&&!entry?.bytes?'Загрузка карт движения…':!paint?'Загрузка кадров…':labels[active]
}
window.switchFlow=on=>{active=on===true?3:on;if(!on)hideFlow();reportFlow()}
function fallback(e){console.warn(e);failed=true;paint=null;hideFlow();reportFlow()}
canvas.addEventListener('webglcontextlost',()=>fallback('context lost'))
let lastDraw=''
function renderFlow(i,t){
 const entry=fields.get(fieldName())
 if(!active||!paint||!supported()||i>=max()||(active===3&&!entry?.bytes)||(active===2&&liveError))return hideFlow()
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
 const lib=parent.motionTest.engine()
 const first=cache[initialMode][0]
 try{await first.decode()}catch(e){decodeError=true;throw e}
 paint=(await lib).setup(canvas,cache,wobble,initialMode,e=>{liveError=true;reportFlow();console.warn(e)})
 reportFlow()
}
