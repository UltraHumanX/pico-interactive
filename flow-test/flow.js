// Inserted inside sequence() on the standalone Film test page only.
const canvas=document.createElement('canvas')
canvas.style.cssText='display:none;pointer-events:none;position:absolute;inset:0;width:100%;height:100%;object-fit:cover'
box.append(canvas)
let active=parent.motionTest.enabled===true?3:parent.motionTest.enabled,paint=null,failed=false,decodeError=false
function hideFlow(){if(canvas.style.display!=='none')canvas.style.display='none'}
let data=null,mapRequest,liveError=false,mapError=false
async function loadMaps(){
 try{
   const r=await fetch('flow.bin')
   if(!r.ok)throw Error(r.status)
   const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
   if(bytes.length!==23*128*128*4)throw Error('invalid motion data')
   data=bytes
 }catch(e){mapError=true;console.warn(e)}
 reportFlow()
}
let updateButton=()=>{}
function selectSpeed(value){
 if(!parent.motionTest.compare){
   active=0
   hideFlow()
 }
 reportFlow()
}
function mountInterpolation(menu){
 if(parent.motionTest.compare)return
 const style=document.createElement('style')
 style.textContent=`
 #s3 .motion-switch{position:absolute;right:calc(100% + 10px);top:0;width:48px;height:48px}
 #s3 .motion-switch[hidden],#s3 .motion-note[hidden]{display:none!important}
 #s3 .motion-switch button{width:100%;height:100%;display:grid;place-items:center;box-sizing:border-box;border-radius:50%;border:0;padding:0;cursor:pointer;background:transparent;color:#fff;box-shadow:inset 0 0 0 1px #ffffff38!important;touch-action:manipulation;transition:background-color .15s,color .15s}
 #s3 .motion-switch button[aria-pressed=true]{background:#c9ff42;color:#040301;box-shadow:none!important}
 #s3 .motion-switch svg{width:55%;height:55%;pointer-events:none}
 #s3 .motion-switch button:focus-visible{outline:2px solid white;outline-offset:3px}
 #s3 .motion-note{position:absolute;top:calc(100% + 12px);right:0;color:#b9b8b5;font:500 19px/1.35 Pico,sans-serif;white-space:nowrap;pointer-events:none}
 #s3 .motion-note:not([hidden]){animation:flow-notice 3.2s ease both}
 @keyframes flow-notice{0%,86%{opacity:1}100%{opacity:0}}
 @media(max-width:1099px){
 body main#s3 .speed:not([hidden]){display:flex;align-items:center;gap:12px;flex-shrink:0}
 #s3 .motion-switch{position:static;order:-1;width:44px;height:44px}
 #s3 .motion-note{top:calc(100% + 10px);font-size:13px}
 }
 @media(max-width:519px),(min-width:760px) and (max-width:999px){
 body main#s3[id]>.switches{display:grid;grid-template-columns:100%;grid-template-rows:44px 44px;row-gap:20px;align-items:center}
 #s3 .tabs{justify-self:start}
 #s3 .speed{width:100%;justify-content:flex-end}
 #s3 .speed:before{content:'Playback';order:-2;margin-right:auto;font:500 clamp(14px,3.8vw,16px)/1.3 Pico,sans-serif;color:#fff}
 #s3 .motion-note{top:calc(100% + 8px)}
 }
 @media(min-width:760px) and (max-width:999px){
 body main#s3[id]{padding-bottom:max(5vw,36px)}
 }
 `
 document.head.append(style)
 const wrap=document.createElement('div'),toggle=document.createElement('button'),note=document.createElement('span')
 wrap.className='motion-switch'
 toggle.type='button'
 toggle.setAttribute('aria-label','Motion interpolation')
 toggle.setAttribute('aria-describedby','flow-description')
 toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" aria-hidden="true"><path d="M3 7C9 1 15 13 21 7M3 12C9 6 15 18 21 12M3 17C9 11 15 23 21 17"/></svg>'
 note.className='motion-note';note.id='flow-description';note.setAttribute('role','status')
 wrap.append(toggle);menu.append(wrap,note)
 toggle.onclick=()=>window.switchFlow(active?0:3)
 updateButton=()=>{
   wrap.hidden=mode!==0
   const unavailable=failed||mapError||decodeError
   toggle.setAttribute('aria-pressed',String(active===3&&!unavailable))
   const text=unavailable?'Interpolation unavailable':'Frame Interpolation, Not AI'
   note.hidden=wrap.hidden||!active
   if(note.textContent!==text)note.textContent=text
 }
 updateButton()
}
function reportFlow(){
 updateButton()
 const labels=['Исходные кадры','Смешивание соседних кадров','Расчёт движения на GPU','Готовые карты движения']
 if(active===3&&!mapRequest)mapRequest=loadMaps()
 parent.motionTest.statusLine.textContent=
  mode!==0?'Выберите Film для сравнения':decodeError?'Не удалось открыть кадры AVIF':
  !active?labels[0]:
  failed?'WebGL2 недоступен · оригинал':active===2&&liveError?'MEMC недоступен · оригинал':
  active===3&&mapError?'Карты не загрузились · оригинал':
  active===3&&!data?'Загрузка карт движения…':!paint?'Загрузка кадров…':labels[active]
}
window.switchFlow=on=>{active=on===true?3:on;if(!on)hideFlow();reportFlow()}
function fallback(e){console.warn(e);failed=true;paint=null;hideFlow();reportFlow()}
canvas.addEventListener('webglcontextlost',()=>fallback('context lost'))
let lastDraw=''
function renderFlow(i,t){
 if(!active||!paint||mode!==0||i>=23||(active===3&&!data)||(active===2&&liveError))return hideFlow()
 // 30 fps source at 1x: one midpoint per pair, even on 120 Hz screens.
 if(rate===1){
   t=t<.5?0:.5
   const key=active+':'+i+':'+t
   if(lastDraw===key&&canvas.style.display==='block')return
   lastDraw=key
 }else lastDraw=''
 try{paint(i,t);if(active===2&&liveError)return hideFlow();canvas.style.display='block'}catch(e){fallback(e)}
}
async function prepareFlow(){
 const images=cache[0]
 try{await Promise.all(images.map(im=>im.decode()))}catch(e){decodeError=true;throw e}
 canvas.width=images[0].naturalWidth;canvas.height=images[0].naturalHeight
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false})
 if(!gl)throw Error('WebGL2')
 function link(fragment,screen=true){
 const program=gl.createProgram()
 function attach(type,src){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,src);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 attach(gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;
 void main(){
   vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   uv=vec2(p.x,${screen?'1.-p.y':'p.y'});
   gl_Position=vec4(p*2.-1.,0.,1.);
 }`)
 attach(gl.FRAGMENT_SHADER,fragment)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 return program
 }
 const program=link(`#version 300 es
 precision highp float;
 in vec2 uv;
 out vec4 pixel;
 uniform sampler2D a,b,field;
 uniform float t;
 uniform bool blendOnly;
 const vec2 size=vec2(528.,540.);
 vec4 motion(vec2 q){
   return (texture(field,q)*255.-128.)/(3.*size.xyxy);
 }
 void main(){
   if(blendOnly){pixel=vec4(mix(texture(a,uv).rgb,texture(b,uv).rgb,t),1.);return;}
   vec4 m=motion(uv);
   vec2 p=uv-t*m.xy, q=uv-(1.-t)*m.zw;
   for(int k=0;k<2;k++){
     p=uv-t*motion(p).xy;
     q=uv-(1.-t)*motion(q).zw;
   }
   vec2 f=motion(p).xy,g=motion(q).zw;
   float errA=length((f+motion(p+f).zw)*size);
   float errB=length((g+motion(q+g).xy)*size);
   float wa=(1.-t)/(1.+errA),wb=t/(1.+errB);
   pixel=vec4(mix(texture(a,p).rgb,texture(b,q).rgb,wb/(wa+wb)),1.);
 }`)
 gl.useProgram(program)
 const loc=name=>gl.getUniformLocation(program,name)
 const time=loc('t'),first=loc('a'),second=loc('b')
 gl.uniform1i(loc('field'),2)
 const blend=loc('blendOnly')
 function texture(unit){
   gl.activeTexture(gl.TEXTURE0+unit)
   const tex=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
   for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR)
   return tex
 }
 texture(0);texture(1)
 const maps=texture(2)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]))
 gl.disable(gl.DITHER)
 // Pyramidal Lucas-Kanade, both directions in the same RGBA field.
 // Each level warps the second neighbourhood towards the first.
 function makeEstimator(){
   const solver=link(`#version 300 es
   precision highp float;
   in vec2 uv;
   out vec4 pixel;
   uniform sampler2D a,b,prior;
   uniform float level;
   uniform bool initial;
   const vec2 size=vec2(528.,540.);
   float luma(sampler2D im,vec2 p){
     return dot(textureLod(im,p,level).rgb,vec3(.299,.587,.114));
   }
   vec2 refine(sampler2D src,sampler2D dst,vec2 guess){
     vec2 stepUV=exp2(level)/(2.*size);
     vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
     float xx=.0015,yy=.0015,xy=0.;
     vec2 rhs=vec2(0.);
     for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
       vec2 p=uv+vec2(x,y)*stepUV;
       vec2 q=p+guess;
       float g=luma(dst,q);
       float diff=luma(src,p)-g;
       vec2 grad=.5*vec2(luma(dst,q+dx)-luma(dst,q-dx),luma(dst,q+dy)-luma(dst,q-dy));
       float w=1./(1.+12.*abs(diff));
       xx+=w*grad.x*grad.x;yy+=w*grad.y*grad.y;xy+=w*grad.x*grad.y;
       rhs+=w*grad*diff;
     }
     vec2 delta=mat2(yy,-xy,-xy,xx)*rhs/(xx*yy-xy*xy);
     return guess+delta*stepUV/max(1.,length(delta)/1.6);
   }
   void main(){
     vec4 guess=vec4(0.);
     if(!initial){
       vec2 d=1./vec2(textureSize(prior,0));
       vec4 avg=.5*texture(prior,uv)+.125*(texture(prior,uv+vec2(d.x,0.))+texture(prior,uv-vec2(d.x,0.))+texture(prior,uv+vec2(0.,d.y))+texture(prior,uv-vec2(0.,d.y)));
       guess=(avg*255.-128.)/(3.*size.xyxy);
     }
     vec4 flow=vec4(refine(a,b,guess.xy),refine(b,a,guess.zw));
     pixel=(flow*size.xyxy*3.+128.)/255.;
   }`,false)
   const u=name=>gl.getUniformLocation(solver,name)
   const A=u('a'),B=u('b'),prior=u('prior'),initial=u('initial'),level=u('level')
   const targets=[32,64,96,128].map(n=>[0,1].map(()=>{
     const tex=texture(2),fb=gl.createFramebuffer()
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Motion framebuffer')
     return {tex,fb,n}
   }))
   return i=>{
     gl.useProgram(solver)
     gl.uniform1i(A,i%2);gl.uniform1i(B,1-i%2);gl.uniform1i(prior,2)
     gl.activeTexture(gl.TEXTURE2)
     let input=maps
     for(let l=0;l<4;l++){
       gl.uniform1f(level,4-l)
       for(let pass=0;pass<3;pass++){
         const {tex,fb,n}=targets[l][pass%2]
         gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
         gl.bindTexture(gl.TEXTURE_2D,input)
         gl.viewport(0,0,n,n)
         gl.uniform1i(initial,l===0&&pass===0)
         gl.drawArrays(gl.TRIANGLES,0,3)
         input=tex
       }
     }
     return input
   }
 }
 const loaded=[-1,-1],mipped=[false,false]
 let last=-1,method=-1,estimate
 paint=(i,t)=>{
   if(last!==i||method!==active){
     for(const j of [i,i+1]){
       const unit=j%2
       gl.activeTexture(gl.TEXTURE0+unit)
       if(loaded[unit]!==j){
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
         gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[j])
         loaded[unit]=j;mipped[unit]=false
       }
       if(active===2&&!mipped[unit]){
         gl.generateMipmap(gl.TEXTURE_2D)
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST)
         mipped[unit]=true
       }
     }
     gl.activeTexture(gl.TEXTURE2)
     gl.bindTexture(gl.TEXTURE_2D,maps)
     if(active===3){
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,data,i*128*128*4)
     }else if(active===2){
       try{
         estimate??=makeEstimator()
         const field=estimate(i)
         gl.bindTexture(gl.TEXTURE_2D,field)
       }catch(e){liveError=true;reportFlow();console.warn(e);return}
       finally{
         gl.bindFramebuffer(gl.FRAMEBUFFER,null)
         gl.viewport(0,0,canvas.width,canvas.height)
         gl.useProgram(program)
       }
     }
     gl.uniform1i(first,i%2);gl.uniform1i(second,1-i%2)
     gl.uniform1i(blend,active===1)
     last=i;method=active
   }
   gl.uniform1f(time,t)
   gl.drawArrays(gl.TRIANGLES,0,3)
 }
 reportFlow()
}
prepareFlow().catch(fallback)
