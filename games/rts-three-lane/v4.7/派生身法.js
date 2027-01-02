
const Q42=(()=>{
 const V=THREE.Vector3,Q=THREE.Quaternion,v=(...x)=>new V(...x),rot=(y,z=0,x=0)=>new Q().setFromEuler(new THREE.Euler(x,y,z,'YZX'))
 const ease=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
 const is=e=>e?.kind==='dv'&&e.form===5&&(e.hk==='meng'||e.hk==='gong')
 function pose(a,e,b,lift){
  const root=a.waist.parent
  const at=j=>root.worldToLocal(j.getWorldPosition(v()))
  // 逐節累積到角色原點，避免外層非等比縮放改變關節方向。
  const inv=j=>{
   const q=new Q()
   for(let p=j.parent;p!==root;p=p.parent)q.premultiply(p.quaternion)
   return q.invert()
  }
  const orient=(j,q)=>j.quaternion.copy(inv(j)).multiply(q)
  function reach(j,k,end,pole,L,M){
   const origin=at(j),axis=end.clone().sub(origin),d=Math.min(L+M-.002,Math.max(.3,axis.length()))
   axis.normalize()
   const proj=(L*L+d*d-M*M)/(2*d)
   const bend=pole.addScaledVector(axis,-pole.dot(axis)).normalize().multiplyScalar(Math.sqrt(Math.max(0,L*L-proj*proj)))
   const upper=bend.addScaledVector(axis,proj),lower=axis.multiplyScalar(d).sub(upper)
   for(const [bone,vec] of [[j,upper],[k,lower]])bone.quaternion.setFromUnitVectors(v(0,-1,0),vec.normalize().applyQuaternion(inv(bone)))
  }
  const x=b/e.contact,r=ease((b-e.contact)/Math.max(.001,e.dur-e.contact)),power=e.enh,back=e.i>0,s=back?-1:1
  const hip=ease((x-.27)/.53),chest=ease((x-.38)/.56),snap=ease((x-.49)/.54)
  const w=a.waist
  a.clav.forEach(j=>j.quaternion.identity())
  const kick=a.hk==='gong',leg=power?-1:1,release=ease((r-.15)/.82)
  function legs(){
   // 殘留的移動權重不能吞掉踢擊。出招時以角色原點為支撐。
   for(const l of a.legs){
    const z=l.s
    let end=v(-z*2.45,1.22+lift,z*3.4),ankle=rot(-z*.31)
    if(kick&&z===leg){
     const aim=v(4,8.3+lift,z*4.1).lerp(v(power?12:13,(power?17.4:11.8)+lift,z*(power?7.5:4.6)),snap)
     end=aim.lerp(end,release)
     ankle=rot(-z*(power?.63:.14),.13+snap*(1-release)*1.18,z*.22)
    }
    reach(l.hip,l.knee,end,kick&&z===leg?v(1,1.2,z*.42):v(1,0,z*.53),6.04,6.02)
    orient(l.foot,ankle)
   }
  }
  if(kick&&!power){
   // 正蹬。先把重量送到左腳，胸肩後開，最後以右腳跟直推。
   const pause=e.hits?.length?e.stop||0:0
   const out=ease((b-e.contact-pause)/Math.max(.001,e.dur-e.contact-pause))
   const drive=ease((x-.21)/.63)*(1-out),open=ease((x-.29)/.66)*(1-out)
   const strike=ease((x-.44)/.54)*(1-out),liftKnee=ease((x-.06)/.44)*(1-out)
   w.position.set(-2.9+9.85*drive+1.3*out,9.7+lift+.56*drive+2.37*out,-.7+.93*drive+.7*out)
   w.quaternion.copy(rot(-.39+1.45*drive-.08*out,.24*drive))
   orient(a.spine,rot(-.08,-.23+.23*out+1.38*open,-.54*open))
   orient(a.torso,rot(-.19+.25*open,-.22+.22*out+1.31*open,-.39*open))
   orient(a.neck,rot(0,.35*open));orient(a.head,rot(0,.04*open))
   // 肘與腕使用連續角度，避免反解在後擺途中翻面。
   for(const l of a.arms){
    const z=l.s,left=z<0
    const spread=.24+(left?.46:.29)*open
    orient(l.arm,rot(0,1.32-(left?3.82:2.64)*open-.58*out,-z*spread))
    orient(l.elbow,rot(0,1.92-(left?3.76:2.62)*open-.75*out,-z*(spread-.22)))
    orient(l.hand,rot(left?.46-.38*open:-.28,left?.39+.48*open:0,left?-.34+.93*open:0))
   }
   const [support,kicker]=a.legs
   // 先抬大腿，膝下延遲展開。伸直時保留膝蓋彎度，沿原路屈膝收回。
   orient(kicker.hip,rot(0,.44+1.74*liftKnee-.24*strike-.52*out,-.28-.29*liftKnee))
   orient(kicker.knee,rot(0,-.96+.86*liftKnee+1.91*strike+.26*out,-.04-.44*liftKnee))
   orient(kicker.foot,rot(-.36,1.26*strike-.12*liftKnee,.1))
   // 沿用上一招落地的左腳。過渡混完再定位，避免混合腰位時帶走支撐腳。
   return ()=>{
    const m=a.mo
    if(m.frontKey!==e){
     const p=at(support.foot)
     m.frontKey=e
     const planted=m.carry&&Math.abs(p.y-1.21-lift)<.55&&Math.abs(p.x)<2
     m.frontAnchor=planted?p:v(-1.38,1.21+lift,-1.84)
     m.frontSole=planted?inv(support.foot).invert().multiply(support.foot.quaternion):rot(.3)
     if(m.carry)return
    }
    reach(support.hip,support.knee,m.frontAnchor,v(1,0,-.37),6.04,6.02)
    orient(support.foot,m.frontSole)
   }
  }
  if(kick){
   const drive=hip*(1-release),lean=chest*(1-release)
   w.position.set(-.56+drive*2,10.2+lift+.9*drive,-leg*(1.4-drive*.82))
   w.quaternion.copy(rot(leg*(-.52+(power?1.66:1.19)*drive),.1*lean,leg*.23*lean))
   orient(a.spine,rot(leg*(.32-.97*lean),lean*(power?.72:.37)))
   orient(a.torso,rot(leg*(.55-1.46*lean),lean*(power?.94:.46),-leg*.54*lean))
   orient(a.neck,rot(0,.16*lean));orient(a.head,rot(0,-.06))
   for(const l of a.arms){
    const left=l.s<0
    const p=left?v(4-lean*(power?9:6),17+lift+lean*3,-9-lean*2):v(4-lean*4,18+lift+lean,5+6*lean)
    reach(l.arm,l.elbow,p,v(-.2,-1,l.s),4.64,4.59)
    orient(l.hand,rot(left?.46:-.28,left?.39+lean*.63:0,left?-.34:0))
   }
   legs()
   return
  }
  const depth=power?(back?11.48-2.52*hip:8.9+2.5*hip):9.82+.85*hip
  w.position.set(-.94+2*hip,depth+lift,.6*s*(1-2*hip))
  const yaw=s*(-.86+1.74*chest)
  w.quaternion.copy(rot(s*(-.54+1.16*hip),-.07))
  orient(a.spine,rot(yaw*.82,power&&back?.19-.6*chest:-.11))
  orient(a.torso,rot(yaw,power&&back?.16-.56*chest:-.09-.12*hip,.14*s*(1-2*chest)))
  orient(a.neck,rot(yaw*.38));orient(a.head,rot(yaw*.17))
  const az=s*((power&&back?.83:1.53)*(1-snap)-(.55+.54*r)*snap)
  const el=power?(back?1.08-1.49*snap:-.37+.83*snap):back?-.31+.35*snap:.24-.49*snap
  const q=rot(-az,el,s*(snap-.5)*.6),dir=v(1,0,0).applyQuaternion(q)
  const high=power?(back?10.5-6*snap:3+6*snap):6.3+s*(1-2*snap)
  const mid=v(6.1+1.7*chest,w.position.y+high,s*(2.3-4.6*chest))
  // 兩手沿柄分開，肘尖向外。握距縮短到雙臂可達範圍。
  for(const l of [a.arms[1],a.arms[0]]){
   const end=l.s===1?mid.clone().addScaledVector(dir,-2.8):at(a.arms[1].hand).addScaledVector(dir,5.6)
   reach(l.arm,l.elbow,end,v(-.4,-1,l.s*.9),4.64,4.59)
   orient(l.hand,q)
  }
  // 回斬時先混合軀幹，再解兩腳，避免收轉之間腳底晃動。
  if(back)return legs
  legs()
 }
 return {is,pose}
})()