// Inserted inside sequence() on the standalone Film test page only.
const canvas=document.createElement('canvas')
canvas.style.cssText='display:none;pointer-events:none;position:absolute;inset:0;width:100%;height:100%;object-fit:cover'
box.append(canvas)
let active=parent.motionTest.enabled,paint=null,failed=false,decodeError=false
function hideFlow(){if(canvas.style.display!=='none')canvas.style.display='none'}
function reportFlow(){
 parent.motionTest.statusLine.textContent=decodeError&&mode===0?'Браузер не открыл кадры AVIF':mode!==0?'Интерполяция доступна во вкладке Film':!active?'Оригинал · без интерполяции':failed?'WebGL2 недоступен или данные не загрузились · оригинал':paint?'Film · интерполяция готова':'Загрузка карт движения…'
}
window.switchFlow=on=>{active=on;if(!on)hideFlow();reportFlow()}
function fallback(e){console.warn(e);failed=true;paint=null;hideFlow();reportFlow()}
canvas.addEventListener('webglcontextlost',()=>fallback('context lost'))
function renderFlow(i,t){
 if(!active||!paint||mode!==0||rate===1||i>=23)return hideFlow()
 try{paint(i,t);canvas.style.display='block'}catch(e){fallback(e)}
}
async function prepareFlow(){
 const r=await fetch('flow.bin')
 if(!r.ok)throw Error(r.status)
 const data=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(data.length!==23*128*128*4)throw Error('invalid motion data')
 const images=cache[0]
 try{await Promise.all(images.map(im=>im.decode()))}catch(e){decodeError=true;throw e}
 canvas.width=images[0].naturalWidth;canvas.height=images[0].naturalHeight
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false})
 if(!gl)throw Error('WebGL2')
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
   uv=vec2(p.x,1.-p.y);
   gl_Position=vec4(p*2.-1.,0.,1.);
 }`)
 attach(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec2 uv;
 out vec4 pixel;
 uniform sampler2D a,b,field;
 uniform float t;
 const vec2 size=vec2(528.,540.);
 vec4 motion(vec2 q){
   return (texture(field,q)*255.-128.)/(3.*size.xyxy);
 }
 void main(){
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
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const loc=name=>gl.getUniformLocation(program,name)
 const time=loc('t'),first=loc('a'),second=loc('b')
 gl.uniform1i(loc('field'),2)
 for(let unit=0;unit<3;unit++){
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
   for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR)
 }
 const loaded=[-1,-1]
 let last=-1
 paint=(i,t)=>{
   if(last!==i){
     for(const j of [i,i+1]){
       const unit=j%2
       if(loaded[unit]===j)continue
       gl.activeTexture(gl.TEXTURE0+unit)
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[j])
       loaded[unit]=j
     }
     gl.activeTexture(gl.TEXTURE2)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,data,i*128*128*4)
     gl.uniform1i(first,i%2);gl.uniform1i(second,1-i%2)
     last=i
   }
   gl.uniform1f(time,t)
   gl.drawArrays(gl.TRIANGLES,0,3)
 }
 reportFlow()
}
prepareFlow().catch(fallback)
