
// 半透明物（血條、名牌、地面圈、刀光）接著直接畫在上面，所以顏色不會被後製改到，也不會有暗邊。
// 同一次 render 裡切換（哨兵物件排在半透明第一個），場景只走訪一次。多重取樣 4 倍，和原本的反鋸齒相同。
// 材質用輸出的 alpha 當記號：1＝一般、.88＝地面（不加受光邊）、.7＝樹葉（暗部收輕）、.4＝自己的武將（暖邊）。
const Film=(()=>{
 const T=THREE,KEY='rtb.light',LEAF=.7,HERO=.4
 let on=true,A,AO,B1,B2,quad,stage,flat,guard,mAO,mBlur,mOut,armed=false,W=0,H=0,pass={},marked=null
 try{on=localStorage.getItem(KEY)!=='0'}catch(e){}
 const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const lin='uniform sampler2D d;uniform vec2 nf;float z(vec2 u){float k=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.x+nf.y-k*(nf.y-nf.x));}\n'
 // 暗部用半解析度算，取樣點剛好在深度圖兩格交界；P() 一律對齊到格子中心，不然地面會有橫條紋
 const fAO=`varying vec2 v;uniform vec2 ts,tn;${lin}
 vec3 P(vec2 u){u=(floor(u/ts+.01)+.5)*ts;float k=z(u);return vec3((u*2.-1.)*tn*k,k);}
 void main(){
  vec2 c0=(floor(v/ts+.01)+.5)*ts;vec3 p=P(c0);float D=p.z;vec2 pk=vec2(floor(min(D,4095.)/16.)/255.,fract(min(D,4095.)/16.));
  if(D>1100.){gl_FragColor=vec4(1.,pk,1.);return;}
  vec3 a=P(c0+vec2(ts.x,0.))-p,b=p-P(c0-vec2(ts.x,0.)),c=P(c0+vec2(0.,ts.y))-p,e=p-P(c0-vec2(0.,ts.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));if(dot(n,p)>0.)n=-n;
  const float R=17.;vec2 s=min(R/(D*2.*tn),vec2(.09,.09*tn.x/tn.y));
  vec2 g=mod(floor(gl_FragCoord.xy),3.);float t=(g.x+g.y*3.)/9.*6.2832,o=0.;
  for(int i=0;i<TAPS;i++){float f=(float(i)+.5)/float(TAPS),w=t+float(i)*2.39996;
   vec3 q=P(v+vec2(cos(w),sin(w))*s*sqrt(f))-p;float l=dot(q,q);
   o+=max(0.,dot(q,n)-.5-D*.003)/(l+6.)*max(0.,1.-l/(R*R*1.7));}
  gl_FragColor=vec4(1.-clamp(o/float(TAPS)*R*2.1,0.,1.)*(1.-smoothstep(600.,1100.,D)),pk,1.);
 }`
 const fB=`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float th;
 void main(){vec3 s=vec3(0.);float w=0.;
  for(int i=-5;i<=5;i++){float g=exp(-float(i*i)/11.);vec3 c=texture2D(t,v+px*float(i)).rgb;
   float l=max(c.r,max(c.g,c.b)),m=min(c.r,min(c.g,c.b));
   s+=g*c*(th>0.?smoothstep(th,1.,l)*smoothstep(.2,.6,l-m):1.);w+=g;}
  gl_FragColor=vec4(s/w,1.);}`
 const fOut=`varying vec2 v;uniform sampler2D t,ao,b;uniform vec2 px,apx;uniform float far;uniform vec4 hero;uniform float hz;${lin}
 float own(vec2 u){return (1.-smoothstep(.04,.16,abs(texture2D(t,u).a-${HERO})))*step(abs(z(u)-hz),45.);}
 void main(){
  vec4 C=texture2D(t,v);vec3 c=C.rgb;float raw=texture2D(d,v).x,D=z(v);
  float leaf=(1.-smoothstep(.74,.84,C.a))*smoothstep(.5,.62,C.a);
  float s=0.,w=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 q=texture2D(ao,v+vec2(float(x),float(y))*apx).rgb;
   float k=(floor(q.g*255.+.5)+q.b)*16.,g=max(.0005,1.-abs(k-min(D,4095.))/(3.+D*.02));s+=q.r*g;w+=g;}
  float dark=(1.-s/w)*mix(1.,.3,leaf);
  float near=1.-smoothstep(260.,620.,D);
  // 遠景退色
  float l=dot(c,vec3(.3,.59,.11));
  c=mix(vec3(l),c,mix(1.06,.7,smoothstep(300.,1500.,D)*far));
  // 過亮的黃土收飽和、壓亮；中間調加一點對比
  float yel=clamp((min(c.r,c.g)-c.b)*1.5,0.,1.);c=mix(c,vec3(l)*vec3(1.03,.97,.86),yel*.36);
  c=mix(c,c*c*(3.-2.*c),.34*(1.-leaf*.7));c/=1.+max(l-.6,0.)*.62;
  // 暗部偏冷、亮部偏暖
  c*=mix(mix(vec3(.87,.92,1.10),vec3(.95,.97,1.02),leaf),vec3(1.05,1.,.94),smoothstep(.1,.6,l));
  c*=mix(vec3(1.),vec3(.42,.38,.52),dark);
  // 近處物件的受光邊（光從左上來）
  float rim=smoothstep(14.,45.,z(v+vec2(-px.x,px.y)*2.6)-D)*near*smoothstep(.88,.97,C.a);
  c+=vec3(1.,.86,.62)*rim*.2;
  // 只有自己的武將多一圈暖邊
  vec2 h=(v-hero.xy)/hero.zw;
  if(dot(h,h)<1.){float me=own(v),n=0.;
   for(int i=0;i<8;i++){float a=float(i)*.7854;n+=own(v+vec2(cos(a),sin(a))*px*2.2);}
   n/=8.;c=mix(c,vec3(1.,.84,.5),me>.5?(1.-n)*.62:n*.6);}
  c=mix(c,vec3(.80,.75,.75),smoothstep(700.,2400.,D)*.24*(1.-step(6000.,D))*far);
  c+=texture2D(b,v).rgb*.3;
  vec2 q=v-vec2(.5,.47);c*=1.-dot(q,q)*.42;
  gl_FragColor=vec4(c,1.);gl_FragDepthEXT=raw;
 }`
 function init(){
  flat=new T.OrthographicCamera(-1,1,1,-1,0,1);stage=new T.Scene();quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;stage.add(quad)
  const o={vertexShader:vs,depthTest:false,depthWrite:false},u=v=>({value:v}),V=T.Vector2
  const nf=u(new V()),ts=u(new V()),d=u(null),t=u(null),px=u(new V())
  mAO=new T.ShaderMaterial({...o,defines:{TAPS:10},fragmentShader:fAO,uniforms:{d,nf,ts,tn:u(new V())}})
  mBlur=new T.ShaderMaterial({...o,fragmentShader:fB,uniforms:{t:u(null),px:u(new V()),th:u(0)}})
  mOut=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fOut,depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth,extensions:{fragDepth:true},
   uniforms:{t,d,nf,px,ao:u(null),b:u(null),apx:u(new V()),far:u(1),hero:u(new T.Vector4(9,9,1,1)),hz:u(0)}})
  guard=new T.Mesh(new T.PlaneGeometry(.001,.001),new T.MeshBasicMaterial({transparent:true,colorWrite:false,depthWrite:false}))
  guard.name='後製哨兵';guard.frustumCulled=false;guard.renderOrder=-1e6;guard.onBeforeRender=r=>{if(armed){armed=false;finish(r)}}
 }
 function size(r){
  const s=r.getDrawingBufferSize(new T.Vector2());if(s.x===W&&s.y===H)return
  for(const x of [A,AO,B1,B2])if(x)x.dispose()
  if(A)A.depthTexture.dispose()
  W=s.x;H=s.y
  const half=Math.max(1,W>>1),hh=Math.max(1,H>>1),n={minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}
  A=new T.WebGLMultisampleRenderTarget(W,H);A.samples=4;A.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType)
  AO=new T.WebGLRenderTarget(half,hh,n);B1=new T.WebGLRenderTarget(Math.max(1,W>>3),Math.max(1,H>>3),{depthBuffer:false});B2=B1.clone()
  const u=mOut.uniforms;u.t.value=A.texture;u.d.value=A.depthTexture;u.px.value.set(1/W,1/H).multiplyScalar(Math.max(1,H/1080))
  mAO.uniforms.ts.value.set(1/W,1/H);u.ao.value=AO.texture;u.b.value=B2.texture;u.apx.value.set(1/half,1/hh)
 }
 function full(r,m,to){quad.material=m;r.setRenderTarget(to);r.render(stage,flat)}
 function finish(r){
  const gl=r.getContext(),p=r.properties.get(A),st=r.state
  st.bindFramebuffer(gl.READ_FRAMEBUFFER,p.__webglMultisampledFramebuffer);st.bindFramebuffer(gl.DRAW_FRAMEBUFFER,p.__webglFramebuffer)
  gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
  st.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
  if(pass.ao)full(r,mAO,AO);else{r.setRenderTarget(AO);const c=r.getClearColor(new T.Color()),a=r.getClearAlpha();r.setClearColor(0xffffff,1);r.clear();r.setClearColor(c,a)}
  const u=mBlur.uniforms
  u.t.value=A.texture;u.th.value=.74;u.px.value.set(1/B1.width,0);full(r,mBlur,B1)
  u.t.value=B1.texture;u.th.value=0;u.px.value.set(0,1/B1.height);full(r,mBlur,B2)
  full(r,mOut,null)
 }
 const at=new T.Vector3()
 function mark(f){   // 自己的武將：材質的 opacity 只拿來寫記號，材質不透明所以看不出差別
  const m=f?.userData.mats?.[0]
  if(marked&&marked!==m){if(!marked.transparent)marked.opacity=1;marked=null}
  if(m&&!m.transparent){m.opacity=HERO;marked=m}
 }
 function draw(r,scene,cam,hero,over){
  if(!on||!r.capabilities.isWebGL2){if(guard)guard.visible=false;mark(null);return r.render(scene,cam)}
  if(!guard)init()
  size(r);if(guard.parent!==scene)scene.add(guard)
  guard.visible=true;const me=hero&&hero.visible&&!over?hero:null;mark(me);pass.ao=!over
  const ty=Math.tan(cam.fov*Math.PI/360)/cam.zoom,u=mOut.uniforms
  u.nf.value.set(cam.near,cam.far);mAO.uniforms.tn.value.set(ty*cam.aspect,ty);u.far.value=over?0:1
  u.hero.value.set(9,9,1,1)
  if(me){cam.updateMatrixWorld();at.copy(me.position);at.y+=28;at.applyMatrix4(cam.matrixWorldInverse);const k=-at.z
   if(k>5){u.hz.value=k;u.hero.value.set(.5-at.x/at.z/(ty*cam.aspect)/2,.5-at.y/at.z/ty/2,62/(k*2*ty*cam.aspect),62/(k*2*ty))}}
  armed=true;r.setRenderTarget(A);r.render(scene,cam);r.setRenderTarget(null)
 }
 function ground(m){const old=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{old.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=.88;')};m.customProgramCacheKey=()=>'ground45'+key}
 return {draw,ground,LEAF,mat:{get ao(){return mAO},get out(){return mOut}},get on(){return on},set on(x){on=!!x;try{localStorage.setItem(KEY,on?'1':'0')}catch(e){}}}
})()
