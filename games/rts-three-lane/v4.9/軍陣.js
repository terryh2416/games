// 面朝 +X，Z 為右手。武將與四種親衛用不同剪影，關節位置共用。
const Army=(()=>{
const {T,Pi,group,piece,shade,random,red,blue}=HanKit
const iron=0x263749,edge=0x67808b,bronze=0xb9803b,gold=0xf5c477,bright=0xffe6b2,ink=0x161c25,cord=0x703b26,hide=0x432824,skin=0xda9061,black=0x231925,steel=0xc3d4d2
const sides=[-1,1]

function face(b,hk,trim){
 const meng=hk==='meng',jun=hk==='jun',n=14
 const sk=meng?0xc9814f:jun?0xe0a273:0xd9935f,dk=shade(sk,.78),lip=0x8a4a38,white=0xf2e9d6,iris=0x241a16,line=0x4a2119
 // 頭型：上半共用，下顎三人不同（列：y、前後半徑、左右半徑、前移）
 const jaw=meng?[[-.9,0,0,.5],[-.85,1.2,1.5,.5],[-.15,1.62,1.82,.6],[.7,1.86,1.96,.5]]:jun?[[-1.3,0,0,.62],[-1.25,.72,.78,.62],[-.4,1.2,1.15,.7],[.6,1.62,1.5,.55]]:[[-.95,0,0,.68],[-.9,.74,.8,.68],[-.2,1.22,1.16,.72],[.7,1.66,1.52,.55]]
 const R=[...jaw.slice(1),[1.48,1.91,meng?1.92:1.78,.41],[3.24,1.94,1.94,.2]]
 b.rings([...jaw,...R.slice(-2),[4.34,1.5,1.58],[4.7,0,0]],n,sk)
 // 臉表面在 (y,z) 的前緣 x
 const at=(y,z=0)=>{let A=R[0],B=R[1],t=0;for(let i=1;i<R.length;i++){A=R[i-1];B=R[i];if(y<=B[0]||i===R.length-1){t=Math.min(1,Math.max(0,(y-A[0])/(B[0]-A[0])));break}}
  const xr=A[1]+(B[1]-A[1])*t,zr=A[2]+(B[2]-A[2])*t,x0=A[3]+(B[3]-A[3])*t;return x0+xr*Math.sqrt(Math.max(.05,1-(z/zr)**2))}
 for(const s of sides){
  b.line([at(1.98,.18)+.09,1.98,.18*s],[at(2.26,1.22)+.07,2.26,1.22*s],meng?.17:.11,black,meng?.12:.06) // 眉：內低外高
  b.ball(at(1.66,.7)-.03,1.66,.7*s,.1,.27,.46,dk,8,4) // 眼眶
  b.ball(at(1.66,.7)+.03,1.66,.7*s,.1,.14,.33,white,8,4) // 眼白
  b.ball(at(1.68,.64)+.09,1.68,.64*s,.07,.13,.13,iris,7,4) // 瞳
  b.ball(at(1.68,.64)+.159,1.735,.61*s,.022,.035,.035,0xfff5d5,5,3) // 眼神光
  b.line([at(2.01,.27)+.195,2.01,.27*s],[at(2.275,1.34)+.09,2.275,1.34*s],.035,0x65402d,.012)
  if(meng||jun)b.line([at(.64,.27)+.21,.64,.27*s],[at(.43,.76)+.13,jun?-.19:.48,.76*s],.039,0x603d30,.015)
  b.line([at(1.8,.34)+.11,1.8,.34*s],[at(1.9,1.04)+.09,1.9,1.04*s],.05,black,.04) // 上眼瞼
  b.ball(at(1,.21)+.02,1,.21*s,.14,.13,.13,dk,6,3) // 鼻翼
  b.line([at(.4,.4)+.03,.4,.4*s],[at(.3,.56)+.02,.3,.56*s],.04,line,.03) // 嘴角下壓
  b.ball(.15,1.45,(meng?2.02:1.86)*s,.36,.56,.2,dk,7,4) // 耳
  if(!jun)b.line([1.42,2.2,1.62*s],[.8,-.41,(meng?1.95:1.7)*s],.3,trim,.22) // 盔帶
 }
 b.line([at(1.95)+.02,1.95,0],[at(1.1)+.3,1.12,0],.12,sk,.2) // 鼻樑
 b.ball(at(1.05)+.25,1.05,0,.2,.17,.2,shade(sk,.93),7,4) // 鼻頭
 b.line([at(.4)+.04,.4,-.42],[at(.4)+.04,.4,.42],.045,line) // 嘴
 b.line([at(.27)+.03,.27,-.26],[at(.27)+.03,.27,.26],.075,lip) // 下唇
 b.ball(at(-.3)-.25,-.35,0,.42,.36,meng?.8:.5,sk,8,4) // 下巴
 if(meng){
  for(const s of sides){b.line([at(.72,.15)+.05,.72,.1*s],[at(.5,1)+.05,.42,1.05*s],.2,black,.1);b.line([1.2,1.3,1.9*s],[at(-.4,1.1),-.5,1.2*s],.34,black,.3)}
  b.rings([[-1.9,.12,.2,2],[-.9,.9,1.35,1.62],[.05,.72,1.5,1.5]],9,black)
 }else if(jun){
  for(const s of sides){b.line([at(.62,.12)+.04,.62,.1*s],[at(-.2,.7),-.6,.78*s],.09,black,.03);b.line([1.3,.4,1.25*s],[1.75,-3.4,.75*s],.2,black,.04)}
  b.rings([[-4.6,.06,.1,2.15],[-1.6,.5,.62,1.95],[-.2,.5,.9,1.72]],9,black)
 }else for(const s of sides)b.line([1.1,1.6,1.72*s],[1.3,.6,1.6*s],.2,black,.1)
}
// 把一個零件的三角形依高度切成一段（武將軀幹分三節用；兩段之間留重疊，彎腰時不露縫）
const cut=(lo,hi,draw)=>b=>{draw(b);const P=[],C=[];for(let i=0;i<b.pos.length;i+=9){const m=(Math.min(b.pos[i+1],b.pos[i+4],b.pos[i+7])+Math.max(b.pos[i+1],b.pos[i+4],b.pos[i+7]))/2;if(m>=lo&&m<hi)for(let j=0;j<9;j++){P.push(b.pos[i+j]);C.push(b.col[i+j])}}b.pos=P;b.col=C}
function fit(root,k,side,hk){
 const u=root.userData, body=u.body,H=k==='hero',arch=hk==='gong'||['arc','xbow','campbow','bolt'].includes(k),sage=hk==='jun',guard=k==='shield'||k==='heavy'||k==='aguard'||k==='camp',heavy=guard||hk==='meng',skill=k==='sapper'
 const dye=side===2?0xa37a40:side===1||side===4?red:blue,trim=H?gold:bronze,dk=shade(dye,.47),key='unit:'+k+':'+dye+':'+hk+':'
 body.clear()
 const mat=HanKit.colorMat
 const a={H,k,hk,heavy,arch,sage,guard,skill,dye,legs:[],arms:[],clav:[],time:u.phase,walk:0}
 u.rig=a;u.mats=[mat.clone()]
 if(H)Weave.dress(u.mats[0],hk)
 const scale=H?1.86:k==='spear'?1.1:k==='shield'?1.12:body.scale.y
 body.scale.set(scale,scale,scale*(heavy?1.08:arch?.94:1))

 const waist=group(body,0,13,0),ty=H?4.6:0
 const spine=H?group(waist,0,2,0):waist,torso=H?group(spine,0,3,0):group(waist,0,.4,0)
 a.waist=waist;a.torso=torso;if(H)a.spine=spine
 const make=(p,id,draw,x,y,z)=>{const m=piece(p,key+id,draw,x,y,z,u.mats[0]);if(H)m.userData.part=id;return m}
 const armor=b=>{
  const n=H?14:8
  b.rings([[-4.8,3.15,4.55,0,0,dk],[-4.46,3.25,4.6,0,0,trim],[-1,2.58,3.59,0,0,dye],[1.5,2.35,3.3,0,0,dk],[5.7,2.88,4.5,.1,0,dye],[7.85,2.25,4.65,0,0,dye],[8.7,1.5,2.1,0,0,dk]],n,dk)
  for(let i=0;i<5;i++){
   let y=1.7+i*1.16,x=2.78+i*.079,z=3.67+i*.26
   b.rings([[y,x,z],[y+.17,x+.1,z+.12,0,0,i===4?trim:edge],[y+1.18,x-.10,z-.13,0,0,sage?dye:(i%2?0x354a5c:iron)]],n,iron)
  }
  b.rings([[.06,2.92,3.8],[.35,2.98,3.85,0,0,trim],[1.42,2.98,3.9,0,0,hide],[1.62,3,3.9,0,0,trim]],n,hide)
  b.bar(2.94,.9,0,.44,1.5,2.1,trim);b.bar(3.19,.87,0,.15,.95,1.55,cord)
  for(let s of sides){
   b.line([2.6,7.93,3.2*s],H?[2.95,4.6,.76*s]:[3.22,2.0,-1.15*s],.25,trim)
   b.line([-2.24,7.93,3.3*s],H?[-2.68,4.6,.54*s]:[-3.02,2.0,-1.62*s],.32,hide)
   for(let i=0;i<4;i++){
    let y=-3.98+i*1.06;let w=3.12-i*.21
    b.rings([[y,w,2.24,0,2.51*s],[y+.2,w,2.25,0,2.51*s,i===0?trim:edge],[y+1.15,w-.18,2.12,0,2.3*s,iron]],8,iron)
   }
   if(H)for(let j=0;j<5;j++)b.ball(2.76,6.76-j*.99,(2.1-j*.28)*s,.23,.22,.2,bright,5,3)
  }
  b.rings([[7.58,2.55,3.95],[8.43,2.74,3.9,0,0,H?(arch?0x087572:sage?0x456955:0xad3022):dye],[9.3,1.81,2.31,0,0,H?(arch?0x41b69f:sage?0xd7d5b6:0xd54526):dk],[9.4,1.45,1.4,0,0,skin]],n,skin)
  if(H){b.ball(3.06,5.3,0,.6,1.71,1.69,bronze);b.ball(3.52,5.3,0,.54,1.21,1.22,gold);b.ball(3.99,5.3,0,.23,.51,.52,red)}
 }
 if(H){
  make(waist,'腰甲',cut(-99,2.1,armor),0,.4,0);make(spine,'腹甲',cut(1.1,5.3,armor),0,-1.6,0);make(torso,'胸甲',cut(4.1,99,armor),0,-ty,0)
  a.neck=group(torso,0,8.3-ty,0);a.head=group(a.neck,0,.7,0)
  make(a.neck,'頸',b=>b.rings([[-1,1.55,1.5],[.2,1.32,1.28],[1.3,1.25,1.2]],10,skin))
 }else{make(torso,'胸甲',armor);a.head=group(torso,0,9,0)}
 make(a.head,'頭盔',b=>{
  const n=H?14:8
  if(H)face(b,hk,trim)
  else{
   b.rings([[-.6,1.03,1.1,.56],[0,1.55,1.47,.66],[1.48,1.91,1.85,.41],[3.24,1.94,1.94,.2],[4.34,1.5,1.58],[4.7,0,0]],n,skin)
   for(const s of sides){
    b.line([2.31,1.92,.22*s],[2.07,2.11,1.17*s],.135,black,.19)
    b.line([2.29,1.66,.36*s],[2.13,1.71,1.01*s],.09,ink,.087)
    b.line([1.42,2.2,1.62*s],[.8,-.41,1.83*s],.36,trim,.27)
   }
   b.line([2.23,1.87,0],[2.54,1.07,0],.125,0xc77b4e,.23)
  }
  for(let i=0;i<3;i++)b.rings([[-.46+1.1*i,2.04,2.58,-.94],[i*1.1-.24,2.14,2.62,-.94,0,trim],[1.11+i*1.1,1.86,2.43,-.89,0,iron]],n,iron)
  if(sage){
   b.rings([[2.39,2.21,2.42],[2.91,2.31,2.39,0,0,gold],[5,2.15,2.26,0,0,ink],[7.7,1.72,1.94,-1,0,iron],[7.95,0,0,-1]],10,ink)
   b.bar(-.2,5.09,0,.39,.37,9.46,gold)
  }else{
   b.rings([[2.38,2.68,2.6,.22],[2.71,2.95,2.75,.28,0,trim],[3,2.48,2.57,0,0,shade(trim,.72)],[4.2,2.31,2.38,0,0,iron],[5.14,1.71,1.76,0,0,0x425162],[5.74,.77,.89,0,0,iron],[6.18,.62,.62,0,0,trim],[6.43,0,0]],n,iron)
   for(let i=0;i<(H?8:4);i++){const t=i*Pi/(H?4:2),d=Math.sin(t),f=Math.cos(t);b.strip([[2.46*f,2.88,2.52*d],[2.26*f,4.25,2.25*d],[1.58*f,5.28,1.56*d],[0,5.98,0]],H?.13:.092,trim,4)}
   b.ball(2.54,3.31,0,.38,.94,.6,trim)
   const c=H?(arch?0x74e2d8:0xce301b):side===2?0xdeb974:side===1||side===4?0xeb5935:0x9acedf
   for(let i=0;i<(H?5:1);i++){
    const z=(i-2)*.46,l=H?1:.48
    b.strip([[0,6,0],[-1*l,6+2.72*l,0],[-4.7*l,6+3.1*l,(z-.72)*l],[-8.5*l,6+1.63*l,(z*1.7-2.41)*l],[-11.3*l,5.7-i*.69*l,(z*2-4.8)*l],[-13*l,4.6-i*.64*l,(z*2.26-7.4)*l]], [.32,.7,.76,.53,.34,.01].map(r=>r*(H?1:.76)),shade(c,.76+.09*i))
   }
  }
 })
 for(const s of sides){
  const hip=group(waist,0,.25,s*1.73),knee=group(hip,0,-6.04,0),foot=group(knee,0,-6.02,0)
  a.legs.push({hip,knee,foot,s})
  make(hip,'腿',b=>b.rings([[-6.83,1.17,1.15],[-5.41,1.53,1.46],[-.51,1.89,1.79],[.34,1.37,1.47]],8,dk))
  make(knee,'脛',b=>{
   b.rings([[-6.1,.96,.88],[-5.23,1.21,1.15],[-4.94,1.22,1.14,0,0,bronze],[-2.47,1.42,1.4,0,0,iron],[-2.16,1.47,1.45,0,0,hide],[-.67,1.41,1.28,0,0,edge],[.42,1.2,1.24,0,0,iron]],7,hide)
   b.ball(1.18,-.2,0,.56,1.2,1.1,trim,6,3)
  })
  make(foot,'靴',b=>b.rings([[-1.21,0,0,.7],[-1.2,2.16,1.24,.7],[-.78,2.19,1.27,.76,0,hide],[.05,2.12,1.2,.67],[.84,1,1.1,0]],8,black))
  const clav=H?group(torso,0,7.5-ty,s*1.3):torso,arm=H?group(clav,0,-.31,s*3.26):group(torso,0,7.19,s*4.56),elbow=group(arm,0,-4.64,0),hand=group(elbow,0,-4.59,0)
  a.arms.push({arm,elbow,hand,s})
  if(H){a.clav.push(clav);make(clav,'鎖骨'+s,b=>{b.line([0,0,0],[0,-.25,s*3.1],1.15,dk,1.3);b.ball(0,.1,s*1.4,1.2,.75,1.5,dye)})}
  make(arm,'肩',b=>{
   b.rings([[-5,1.24,1.2],[-3,1.51,1.42],[.71,1.88,1.57]],8,dye)
   for(let i=0;i<3;i++){let y=-3.33+i*1.29,r=heavy?2.6-i*.05:2.02-i*.1
    b.rings([[y,r,r*.84],[y+.29,r+.06,r*.86,0,0,trim],[y+1.44,r-.27,r*.74,0,0,H?0x596477:iron]],10,trim)}
   b.ball(0,.75,0,heavy?2.71:1.97,1.44,heavy?2.48:1.83,H?bronze:edge)
   if(H){b.ball(0,1.23,0,2.1,1.18,1.96,gold);b.ball(0,1.73,0,1.39,.81,1.31,iron)}
  })
  make(elbow,'腕',b=>{
   b.rings([[-4.24,.91,.9],[-4.01,1.13,1,0,0,trim],[-1.71,1.36,1.28,0,0,cord],[-1.45,1.45,1.3,0,0,trim],[-.12,1.35,1.22,0,0,dk],[.43,.79,.84]],8,hide)
   b.ball(0,-4.48,0,1.04,1.27,1,hide,7,4)
  })
 }
 const [left,right]=a.arms,wp=right.hand,off=left.hand
 u.armR=right.arm;u.armL=left.arm;u.legs=a.legs.map(o=>o.hip);u.off=off;u.wpn=wp
 if(guard){
  make(off,'盾',b=>{
   for(let j=-5;j<5;j++){
    const v=i=>[.13*i*i-1.48,8.92-.117*i*i,i*1.62]
    const l=v(j),r=v(j+1),d=[l[0],-l[1],l[2]],e=[r[0],-r[1],r[2]]
    b.face(l,d,e,r,j%2?dk:dye)
    b.line(l,r,.41,trim);b.line(d,e,.41,bronze)
    if(j===-5||j===0)b.line(l,d,.42,trim)
    if(j===4)b.line(r,e,.42,trim)
   }
   for(let s of sides){
    b.line([-.45,5.7,s*4.9],[-.45,-5.7,s*4.9],.32,bronze)
    for(let j=-1;j<2;j++)b.ball(-.96,j*4.54,4.98*s,.43,.43,.43,bright,5,3)
   }
   for(let j=0;j<8;j++){let t=Pi*j/4;b.line([-1.77,0,0],[-1.81,5.8*Math.cos(t),5.12*Math.sin(t)],.85,trim,.13)}
   b.ball(-1.91,0,0,1.28,3.15,3.15,bronze);b.ball(-2.43,0,0,1,2.46,2.46,edge);b.ball(-3,0,0,.82,1.51,1.51,gold)
  },0,0,-1.3).rotation.y=Pi*.63
  make(wp,'刀',b=>{b.line([-2.7,0,0],[1.89,0,0],.48,hide);b.bar(1.9,0,0,.46,3.81,1.6,gold);b.strip([[2,0,0],[12,.25,0],[16,1,0]],[.92,.69,.02],steel,4)})
 }else if(arch||sage){
  if(sage){
   make(off,'羽扇',b=>{for(let j=-4;j<=4;j++){let t=.158*j;b.line([0,0,0],[Math.sin(t)*12,11*Math.cos(t),0],.21,bronze);b.line([Math.sin(t)*4,4*Math.cos(t),0],[Math.sin(t)*14,14*Math.cos(t),0],1.24,j%2?0xc5d7d8:0xffeacd,.09)}})
   make(wp,'節杖',b=>{b.line([-13,0,0],[18,0,0],.57,hide);b.ball(18,0,0,2.2,1.57,1.57,gold);b.line([18,0,0],[24,0,0],1.04,bright,.08)})
  }else{
   make(torso,'箭筒',b=>{
    b.line([-3,-1,-1.8],[-3.8,8,3.42],1.69,hide,1.88)
    b.line([-3.8,7.46,3.14],[-3.82,8.17,3.52],1.99,bronze)
    for(let i=-2;i<=2;i++){const t=i*.84;b.line([-3.8,7,3+t],[-4.6,14+t,6+t*1.4],.19,bronze);b.line([-4.4,11+t,4.6+t*1.4],[-4.6,14+t,6+t*1.4],.54,bright,.17)}
   },0,-ty,0)
   make(off,'長弓',b=>{for(let s of sides){b.strip([[0,0,0],[1,7*s,0],[-.4,12*s,0],[-2.8,16*s,0],[-1.8,18*s,0]],[.69,.64,.51,.34,.19],bronze);if(!H)b.line([-1.8,18*s,0],[-4.6,0,0],.083,bright)}})
   if(k==='xbow'||k==='bolt'){off.children[0].rotation.x=Pi*.5;off.children[0].scale.setScalar(.58);make(off,'弩',b=>{b.bar(-3.6,0,0,15.3,1.5,1.85,cord);b.bar(-1,1,0,14,.58,.6,steel)})}
  }
 }else{
  make(wp,'兵器',b=>{
   const l=H?22:skill?12:23
   b.line([-14,0,0],[l,0,0],H?.54:.38,H?0x4f241b:hide)
   for(let x of [-14,-9,3,5,l-4,l-2,l])b.line([x,0,0],[x+.81,0,0],H?.69:.5,trim)
   if(skill){b.bar(12,0,0,6.1,10.1,5.9,iron);for(let s of sides)b.bar(12,4.6*s,0,6.7,1.7,6.5,edge)}
   else if(H){
    let rows=[[21,-.78,1.23],[25,-1.3,3.6],[29,-1.2,4.36],[34,.26,4.29],[38,3.27,4.79],[40,5.63,5.7]]
    for(let s of sides)for(let i=1;i<rows.length;i++){
     let A=rows[i-1],B=rows[i],p=(r,t,z)=>[r[0],r[1]*(1-t)+r[2]*t,z*s]
     b.face(p(A,0,0),p(B,0,0),p(B,.27,.59),p(A,.27,.59),bright)
     b.face(p(A,.27,.59),p(B,.27,.59),p(B,1,0),p(A,1,0),edge)
     b.line(p(A,.84,.24),p(B,.84,.24),.15,gold)
    }
    b.ball(l,0,0,2.39,1.29,1.19,gold)
   }else b.line([l,0,0],[l+7,0,0],1.19,steel,.02,4)
   for(let j=0;j<3;j++)b.line([l-2,0,0],[l-7-j,1.26+j,.69*j],.72,red,.09)
  })
  if(skill)make(torso,'背架',b=>{for(let z of sides)b.bar(-3.7,6,3.2*z,1,22,1,cord);for(let i=0;i<6;i++)b.bar(-3.75,-3+i*3.77,0,.85,.74,6.45,bronze)})
 }
 if(H||k==='spear'||k==='shield'||k==='inf'||k==='camp'){
  a.cloak=group(torso,-2.35,8.61-ty,0)
  const L=H?17.6:9,W=H?6.52:3.78
  make(a.cloak,'披風',b=>{
   const cloth=(t,v)=>[-1.03-t*3.61-(.38+t*.49)*Math.cos(v*12+t*1.65),-L*t+1.64*v*v*t+Math.cos(v*11)*.43*t,W*v*(.57+.62*t)]
   const rows=[0,.11,.15,.28,.43,.58,.72,.83,.85,.94,.975,1]
   for(let j=-12;j<12;j++)for(let i=1;i<rows.length;i++){
    const t=rows[i-1],q=rows[i],v=j/12,w=(j+1)/12
    const c=j===-12||j===11||i===10||(!H&&(i===8||i===2))?trim:shade(dye,.62+.25*Math.cos(12*v+t*1.65)+.24*t)
    b.face(cloth(t,v),cloth(q,v),cloth(q,w),cloth(t,w),c)
   }
   // 三位武將的背紋改由披風圖集繪製。
  })
 }
 u.cape=a.cloak
 walk(u,0,false,false)
 bake(body)
}

// 改成把零件併成一個 SkinnedMesh：每個關節 Group 當一根骨頭（權重 1，剛體），動作照舊轉關節 Group，畫面不變、每人只畫 1 次。
const bakeCache=new Map(),I4=new T.Matrix4()
function bake(body){
 const parts=[];body.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)parts.push(o)})
 if(parts.length<2)return
 body.updateMatrixWorld(true)
 const inv=new T.Matrix4().copy(body.matrixWorld).invert(),bones=[],bi=new Map(),byMat=new Map()
 for(const m of parts){m.updateMatrix();if(!bi.has(m.parent)){bi.set(m.parent,bones.length);bones.push(m.parent)}if(!byMat.has(m.material))byMat.set(m.material,[]);byMat.get(m.material).push(m)}
 const skel=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()))
 for(const [mat,list] of byMat){
  const sig=list.map(m=>m.geometry.uuid+'@'+bi.get(m.parent)+':'+m.matrix.elements.map(x=>x.toFixed(4)).join(',')+':'+m.castShadow+m.receiveShadow).join('|')
  let geo=bakeCache.get(sig)
  if(!geo){
   let n=0;for(const m of list)n+=m.geometry.attributes.position.count
   const UV=mat.map===Brocade.kit?new Float32Array(n*2):null,P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),SI=new Float32Array(n*4),SW=new Float32Array(n*4),v=new T.Vector3(),nm=new T.Matrix3(),rel=new T.Matrix4(),box=new T.Box3()
   let k=0
   for(const m of list){
    const g=m.geometry,p=g.attributes.position,no=g.attributes.normal,co=g.attributes.color,b=bi.get(m.parent)
    nm.getNormalMatrix(m.matrix);rel.multiplyMatrices(inv,m.matrixWorld)
    for(let i=0;i<p.count;i++,k++){
     v.fromBufferAttribute(p,i);box.expandByPoint(v.clone().applyMatrix4(rel));v.applyMatrix4(m.matrix);P[k*3]=v.x;P[k*3+1]=v.y;P[k*3+2]=v.z
     v.fromBufferAttribute(no,i).applyMatrix3(nm).normalize();N[k*3]=v.x;N[k*3+1]=v.y;N[k*3+2]=v.z
     if(co){C[k*3]=co.getX(i);C[k*3+1]=co.getY(i);C[k*3+2]=co.getZ(i)}else C.fill(1,k*3,k*3+3)
     if(UV)Weave.paint(mat.userData.role,m.userData.part,p,i,UV,C,k)
     SI[k*4]=b;SW[k*4]=1
    }
   }
   geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setAttribute('normal',new T.BufferAttribute(N,3));geo.setAttribute('color',new T.BufferAttribute(C,3))
   if(UV)geo.setAttribute('uv',new T.BufferAttribute(UV,2))
   geo.setAttribute('skinIndex',new T.BufferAttribute(SI,4));geo.setAttribute('skinWeight',new T.BufferAttribute(SW,4))
   // 包圍球：靜止姿勢的範圍放大 1.6 倍（揮刀、抬腿時零件會伸出去），只會比原本少剔除、不會把看得到的人剔掉
   geo.boundingSphere=box.getBoundingSphere(new T.Sphere());geo.boundingSphere.radius=geo.boundingSphere.radius*1.6+8
   bakeCache.set(sig,geo)
  }
  mat.skinning=true
  const sm=new T.SkinnedMesh(geo,mat);sm.castShadow=list.some(m=>m.castShadow);sm.receiveShadow=list.some(m=>m.receiveShadow)
  body.add(sm);sm.bind(skel,I4)
 }
 for(const m of parts)m.parent.remove(m)
}
function arms(a,sw,up,dn){
 const [l,r]=a.arms
 const thrust=a.arch||a.k==='spear'
 for(let {arm,elbow,hand,s} of a.arms){
  arm.rotation.set(-s*.12,0,.11+sw*s*.28)
  elbow.rotation.z=.83;hand.rotation.z=0
 }
 if(a.guard){l.arm.rotation.z=.38+dn*.66;l.arm.rotation.x=.27;l.elbow.rotation.z=.59;l.hand.rotation.z=-l.arm.rotation.z-l.elbow.rotation.z}
 if(a.arch||a.sage){
  l.arm.rotation.z=.53+up*.96+dn*.81;l.elbow.rotation.z=.42-up*.25
  l.hand.rotation.z=-l.arm.rotation.z-l.elbow.rotation.z
  r.arm.rotation.z=.21-up*.46+dn*.67;r.elbow.rotation.z=1.54+up*.57
  if(a.sage)r.hand.rotation.z=1.25-r.arm.rotation.z-r.elbow.rotation.z
 }else{
  r.arm.rotation.z=.19+.18*sw+up*1.71+dn*1.12
  r.elbow.rotation.z=.69+up*.73-dn*.48
  r.hand.rotation.z=(a.guard?.63:1.12)+up*1.64-dn*(thrust?1.11:1.54)-r.arm.rotation.z-r.elbow.rotation.z
  r.hand.rotation.y=(a.H?-.52:-.19)+up*.54-dn*.52
  if(a.H)r.hand.rotation.x=.64
  if(a.H||thrust){l.arm.rotation.z=.37+.09*sw+dn*.91;l.arm.rotation.x=.25;l.elbow.rotation.z=1.05+up*.62-dn*.69}
 }
 a.torso.rotation.y=sw*.09+up*.64-dn*.78
 a.torso.rotation.z=-a.walk*.115+up*.11-dn*.21
}
function walk(u,dt,moving,start){
 const a=u.rig
 a.time+=dt;a.walk+=(Number(!!moving)-a.walk)*Math.min(1,dt*13)
 if(start)u.atk=.32
 u.atk=Math.max(0,u.atk-dt)
 u.phase+=dt*(a.H?10:12)*a.walk
 const sw=Math.sin(u.phase)*a.walk
 for(const {hip,knee,foot,s} of a.legs){
  const bend=.24+Math.max(0,Math.cos(u.phase)*s)*1.04*a.walk
  hip.rotation.z=.14+sw*s*.64+bend*.31+(u.lift?.65:0)
  hip.rotation.x=-s*(u.lift?.61:.105)
  knee.rotation.z=-bend;foot.rotation.z=.11+.14*a.walk-.33*sw*s
 }
 a.waist.position.y=12.76+(u.lift||0)+.87*Math.abs(sw)+.064*Math.sin(2.51*a.time)
 a.waist.rotation.y=-sw*.114;a.head.rotation.y=.096*sw+.048*Math.sin(a.time*1.25)
 a.head.rotation.z=.068*a.walk+.035*Math.sin(2.6*a.time)
 if(a.cloak){a.cloak.rotation.z=-.04-a.walk*.43+.051*Math.sin(a.time*3.36)+.071*sw;a.cloak.rotation.x=.076*Math.sin(3*a.time)}
 arms(a,sw,0,Math.sin(Pi*u.atk/.32))
 if(u.flash>0){u.flash-=dt;u.mats[0].emissive.setScalar(Math.max(0,u.flash/.15))}
}
function pose(u,s){
 const a=u.rig,w=s.swing
 if(w)arms(a,0,w.phase==='準備'?w.k:w.phase==='揮下'?1-w.k:0,w.phase==='揮下'?w.k:w.phase==='收招'?1-w.k:0)
 if(s.flail||s.stagger||s.dying){u.armL.rotation.z=1.42;u.armR.rotation.z=1.72;a.head.rotation.z=.3}
}
return {fit,walk,pose}
})()
