
'use strict'
const Core=(()=>{
 const names=['火星印','熾焰球','隕石','弧形火牆'],areas=['暮橋','潮庭','荊廊','日蝕壇','翠枝渡','霜弩堡','熔脊關','星墜天穹'],foes=['裂角衛','霜弦','蝕星王']
 const dt=1/30,hold=300,shape={wallArc:1.09,wallDepth:.56,meteor:3.9,ground:15}
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z),angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
 const swipeMin=h=>clamp(h*.045,17,30)
 function gesture(st,p,t){
   const x=p.x-st.x,y=p.y-st.y
   
   if(t-st.t>=hold)return 1
   if(Math.abs(y)>=st.min&&Math.abs(y)>=Math.abs(x)*.58)return y>0?2:3
   return Math.max(st.peak||0,Math.hypot(x,y))>st.min*.72?-1:0
 }
 
 const roles={
   guard:[0,'裂角衛',136,1,0x625f70],bow:[1,'霜弦',117,1,0x53699a],
   plate:[0,'岩甲衛',240,1.18,0xb16a18],shield:[0,'鏡盾使',165,1.03,0x137fba],
   swarm:[0,'疾爪',99,.77,0xb23938],star:[1,'墜星術士',170,1.12,0x8830c2],
   bloom:[1,'織命使',191,.98,0x10b589],rain:[1,'霰弩手',219,1.13,0x3689c9],
   lance:[0,'熔槍衛',315,1.22,0xbf3925],nova:[2,'碎星女皇',3060,1.08,0xa1309b],
   king:[2,'蝕星王',2480,1,0x625f70]
 }
 function weak(u){
   if(u.open>0)return ['破綻 · 連點','#ffde89',0]
   if(u.shield)return ['連點 ×'+u.shield,'#84edff',0]
   if(u.role==='bloom')return ['連點斷療','#7dffcb',0]
   if(u.role==='rain')return [u.salvo?'連射中 ↑':'擋箭反擊','#9febff',3]
   if(u.role==='lance')return ['下滑截槍','#ffba81',2]
   if(u.role==='shield')return ['破盾追擊','#abffc6',0]
   if(u.role==='plate'||u.type===2)return ['蓄滿破甲','#ffda7a',1]
   if(u.role==='swarm')return ['下滑截擊','#ffaf9a',2]
   if(u.role==='star')return ['連點快攻','#f3a7ff',0]
   if(u.role==='bow')return ['上滑擋箭','#82ffd7',3]
   return ['點印下滑','#ffdfa7',2]
 }
 const G='guard',A='plate',S='shield',F='swarm',B='bow',M='star'
 const pack=(d,tip,...list)=>[d,tip,list.map((role,i)=>[role,(i-(list.length-1)/2)*(list.length>3?2.65:3.25),13+(['rain','bloom',B,M].includes(role)?4:0)+Math.abs(i-(list.length-1)/2)*1.25])]
 const H='bloom',R='rain',L='lance',N='nova'
 const scenes=[
 [pack(0,'連點三次拆掉藍盾',G,S,G),
  pack(8,'按住到滿，金甲一擊破',F,A,F),
  pack(15,'疾爪衝鋒，下滑截擊',F,F,F,F,F),
  pack(24,'先連點拆盾，再蓄滿',S,A,S),
  pack(31,'重甲逼近，後排掩護',B,F,A,F),
  pack(39,'上滑擋箭再反擊',B,S,B)],
 [pack(0,'紫圈落星，移動避開',G,M,G),
  pack(7,'齊射來了，上滑架牆',B,G,B,B),
  pack(16,'蓄滿穿甲，離開紫圈',A,M,A),
  pack(24,'藍盾快攻，擋箭反擊',B,S,S,B),
  pack(31,'隕石清場',F,F,M,F,F),
  pack(39,'打破前排',B,A,S,B)],
 [pack(0,'閃避落星，連發拆盾',M,S,S,B),
  pack(8,'下滑解圍',F,F,A,F,F),
  pack(16,'防箭也要走位',B,M,B,B),
  pack(24,'擊潰近衛',S,A,A,S),
  pack(31,'疾爪配合落星',M,F,F,F,M),
  pack(39,'城門決戰',B,A,S,F,B)],
 [pack(0,'躲落星，擋箭後蓄滿反擊',S,'king',A)],
 [pack(0,'綠線治療，連點織命使',G,H,G),
  pack(8,'破盾再引爆',S,H,F),
  pack(16,'先引爆疾爪',F,F,H,F,F),
  pack(24,'火牆反擊岩甲',B,A,H),
  pack(31,'先手打斷治療',H,A,S,B),
  pack(39,'穿過紫圈',M,G,H,S)],
 [pack(0,'藍弩四連發，上滑攔住',R,S),
  pack(8,'先擋再蓄滿',A,R,A),
  pack(16,'移動閃開雙連弩',R,F,F,R),
  pack(24,'用蓄力打斷連弩',H,S,R),
  pack(31,'先拆盾再躲落星',M,S,F,R),
  pack(39,'閃過交叉火網',R,A,H,B)],
 [pack(0,'橘線突刺，橫移或下滑',L,F),
  pack(8,'連環突刺，下滑斷招',L,H,L),
  pack(16,'反擊後追擊',R,A,L),
  pack(24,'先斷突刺，再閃落星',L,F,M,F),
  pack(31,'護住側翼',S,L,B,H),
  pack(39,'槍陣破口',L,R,L,M)],
 [pack(0,'半血後小心連星',H,N,R)]
 ]
 function start(chapter=0){
   const entry=chapter===1?4:0
   return {t:0,travel:0,phase:'run',stage:entry,wave:-1,enemies:[],shots:[],walls:[],falls:[],repair:0,starDelay:0,taps:0,tapWindow:0,effects:[],kills:0,hp:180,max:180,x:0,z:entry*44,yaw:0,lock:0,casts:names.map(()=>0),hits:names.map(()=>0),stats:{heal:0,cut:0,volleyShots:0,lunge:0,evade:0,fracture:0,echo:0,arrowHits:0,meleeHits:0,volleys:0,rushStop:0,meteorMulti:0,exposedHits:0,broken:0,meteorHit:0,dodged:0,shieldBreak:0,pierce:0,rapid:0,full:0,interrupt:0,block:0,burst:0,return:0},seq:0,id:0,hit:0,act:'Idle',age:0,manual:false,target:-1,point:null,chain:0,best:0,window:0,bonus:0,banner:'',bannerTime:0,tip:'',count:0,leaks:0}
 }
 function spawn(g,row){
   g.wave++;g.tip=row[1]
   for(const [role,x,d] of row[2]){
     const [type,title,hp,scale,tint]=roles[role],armor=role===A||type===2
     g.enemies.push({id:++g.id,role,title,scale,tint,shield:role===S?3:0,open:0,reset:0,x,z:g.z+d,hp,max:hp,armor,type,age:0,hit:0,act:'Idle',cd:role===M?.38:type===1?.38+g.id%3*.46:type===2?.65:role===F?.32:.8,dead:0,wind:0,stun:0,burn:0,mark:0,cycle:0})
   }
 }
 function choose(g){
   let best=Infinity,e=null
   for(const u of g.enemies)if(u.hp>0&&u.z>g.z+.1){
     if(g.manual){if(u.id===g.target)return u;continue}
     const cost=dist(g,u)+Math.abs(u.x-g.x)*.45-(u.mark>0?4:0)
     if(cost<best){e=u;best=cost}
   }
   return e
 }
 function aim(g){
   let e=choose(g)
   if(e)return {x:e.x,z:e.z,id:e.id}
   if(g.manual&&g.point)return {x:g.point.x,z:Math.max(g.z+1.5,g.point.z),id:-1}
   return {x:g.x,z:g.z+15,id:-1}
 }
 function wallAt(g,q=aim(g)){
   const yaw=clamp(Math.atan2(q.x-g.x,q.z-g.z),-.55,.55)
   return {x:g.x,z:g.z,r:5,yaw,reach:5,life:4,hp:5,max:5,age:0}
 }
 function fx(g,kind,p,life,size,extra={}){g.effects.push({kind,x:p.x,z:p.z,age:0,life,size,...extra})}
 function say(g,t){g.banner=t;g.bannerTime=.93}
 function hurt(g,n,fromSky=false,arrow=false){
   if(!fromSky&&g.hit>0||g.phase!=='run')return
   if(!fromSky)g.stats[arrow?'arrowHits':'meleeHits']++
   g.hit=.32;g.hp=Math.max(0,g.hp-n)
   if(!g.hp){g.phase='dead';g.act='Fall';g.age=0}
 }
 function damage(g,u,n,k,full=false){
   if(!u||u.hp<=0)return
   const shield=u.shield,armored=u.armor&&!u.open
   if(u.role===H&&k===0){
    n=Math.ceil(n*1.38)
    if(u.wind>0&&u.healId){u.wind=0;u.cd=1.25;g.stats.cut++;say(g,'治療中斷')}
   }
   if(u.role===R&&k===1){u.salvo=0;n=Math.round(n*1.15)}
   if(u.role===L&&k===2){n=Math.round(n*1.85);if(u.intercept){u.intercept=false;g.stats.cut++;say(g,'截斷槍勢')}}
   u.hit=.15
   if(u.shield){
    if(k===0){
     u.shield--;u.reset=.9
     if(!u.shield){g.stats.shieldBreak++;u.wind=0;u.cd=1.7;say(g,'鏡盾碎裂　追擊！');fx(g,'burst',u,.4,1.7)}
    }
    if(u.shield)n=Math.ceil(n*(k===0?.4:.09))
   }else if(u.role===S)n=Math.round(n*1.6)
   if(u.role===F&&k===2){n*=2;g.stats.rushStop++}
   if(u.role===F&&k===0)n=Math.ceil(n*.74)
   if(u.role===M&&k===0)n*=2
   if(u.armor){
    if(full){
     n=Math.round(n*1.38);g.stats.pierce++;u.open=1.65
     say(g,u.type===2?'破甲！連點追擊':'蓄滿穿甲')
    }else if(k===0&&u.open>0){n=Math.round(n*1.23);g.stats.exposedHits++}
    else if(k===0)n=Math.ceil(n*(u.type===2?.21:.17))
    else if(k===1)n=Math.round(n*.83)
    else n=Math.round(n*(u.type===2?.55:.37))
   }
   u.hp-=n;g.hits[k]++
   const fracture=shield&&!u.shield||armored&&full
   if(fracture)g.stats.fracture++
   const surface=shield?'glass':u.armor&&(armored||full)?'metal':u.role===H?'jade':'body'
   fx(g,'num',u,.54,n,{id:u.id,k,surface,fracture:!!fracture,lethal:u.hp<=0,heavy:full||n>=60||!!fracture,side:Math.sign(u.x-g.x)||((g.t&1)?1:-1),height:u.type===2?1.72:1.06*u.scale})
   if(u.hp<=0){u.dead=.85;u.wind=0;u.act='Fall';u.age=0;g.kills++}
 }
 function cast(g,input){
   const k=input.k
   if(!(Number.isInteger(k)&&k>=0&&k<4)||g.lock>0||g.phase!=='run')return
   const q=input.q||(input.auto?aim({...g,manual:false}):aim(g)),power=clamp(input.power||0,0,1)
   g.lastCast=k;g.casts[k]++;g.lock=k===0?.13:.27;
   if(k===0){g.taps=g.tapWindow?g.taps+1:1;g.tapWindow=.65}
   else g.taps=g.tapWindow=0
   const triple=g.taps===3,full=k===1&&power>=1
   if(triple){g.taps=0;g.stats.rapid++;say(g,'三連發　爆裂彈')}
   if(full)g.stats.full++
   g.act=['Spark','Orb','Meteor','Wall'][k];g.age=0;g.seq++
   fx(g,'flash',g,.24,k)
   if(k<2){
     const boosted=k===1&&g.bonus>0
     if(boosted){if(g.walls[0])g.walls[0].spent=true;g.bonus=0;g.stats.return++;say(g,'回焰反擊  × 2')}
     g.shots.push({x:g.x,z:g.z,q,k,target:q.id,a:Math.atan2(q.x-g.x,q.z-g.z),age:0,full,triple,r:k?1.5+power*1.45:triple?1.68:.92,n:k?Math.round(55+137*power)*(boosted?2:1):triple?62:38,boosted,speed:k?32:58})
   }else if(k===2)fx(g,'meteor',q,.98,shape.meteor,{target:q.id})
   else if(g.repair>0)say(g,'火牆重整中')
   else if(g.walls.length){g.walls[0].yaw=wallAt(g,q).yaw;say(g,'已轉向　耐久不變')}
   else g.walls=[wallAt(g,q)]
 }
 function step(g,input={}){
   if(g.phase!=='run')return
   g.t++;g.age+=dt
   for(const key of ['tapWindow','repair','starDelay','hit','lock','window','bonus','bannerTime'])g[key]=Math.max(0,g[key]-dt)
   if(!g.tapWindow)g.taps=0
   if(!g.window)g.chain=0
   const dx=clamp(input.x||0,-1,1),dz=clamp(input.z||0,-1,1)
   const scale=dt*5.2/Math.max(1,Math.hypot(dx,dz)),x0=g.x,z0=g.z
   g.x=clamp(x0+dx*scale,-5.5,5.5)
   
   const end=(g.stage+1)*44
   g.z=clamp(z0+dz*scale,g.stage*44-5,g.stage%4===3?end-8:end)
   const moving=Math.hypot(g.x-x0,g.z-z0)>.00001
   g.travel+=Math.hypot(g.x-x0,g.z-z0)
   g.vz=(g.z-z0)/dt;g.stride=(g.stride||0)+(g.vz<0?-1:1)*Math.hypot(g.x-x0,g.z-z0)*.22
   if(g.stage%4<3&&g.z>=end&&!g.falls.length&&g.wave===scenes[g.stage].length-1&&!g.enemies.some(u=>u.hp>0)){
    g.stage++;g.wave=-1;g.enemies=[];g.shots=[];g.effects=[];g.target=-1;g.hp=Math.min(g.max,g.hp+(g.stage>=4?26:18))
   }
   const rows=scenes[g.stage],next=rows[g.wave+1]
   if(next&&g.enemies.filter(u=>u.hp>0).length+next[2].length<=8&&g.z-g.stage*44>=next[0])spawn(g,next)
   if(g.act==='Idle'||g.act==='Run'||(!g.lock&&g.age>.41))g.act=moving?'Run':'Idle'
   if(input.k!=null)cast(g,input)
   const old=g.effects;g.effects=[]
   for(const f of old){
    f.age+=dt
    if(f.kind==='meteor'&&!f.done){
     const e=g.enemies.find(u=>u.id===f.target&&u.hp>0)
     if(e){f.x=e.x;f.z=e.z}
     if(f.age>=.46){
      f.done=true
      const burst=g.enemies.some(u=>u.hp>0&&u.mark>0&&dist(u,f)<shape.meteor)
      if(burst){g.stats.burst++;say(g,'星印引爆');f.size=5.1}
      fx(g,'burst',f,.52,f.size)
      const caught=g.enemies.filter(u=>u.hp>0&&dist(u,f)<f.size)
      if(caught.length>=2)g.stats.meteorMulti++
      for(const u of caught){
       if(!u.armor&&!u.shield&&u.type===0){u.intercept=u.wind>0;u.stun=.85;u.wind=0;u.cd=.6}
       u.mark=0;damage(g,u,burst?175:84,2)
      }
     }
    }
    if(f.age<f.life)g.effects.push(f)
   }
   g.falls=g.falls.filter(f=>{
    if(++f.tick<f.duration)return true
    if(dist(g,f)<f.r){g.stats.meteorHit++;hurt(g,f.n,true);say(g,'落星命中　火牆無法攔截')}
    else{g.stats.dodged++;say(g,'閃過落星')}
    fx(g,'impact',f,.55,f.r)
    return false
   })
   g.walls=g.walls.filter(w=>{w.age+=dt;w.x=g.x;w.z=g.z;return (w.life-=dt)>0})
   const blocked=p=>g.walls.some(w=>Math.abs(dist(w,p)-5)<.62&&Math.abs(angle(Math.atan2(p.x-w.x,p.z-w.z)-w.yaw))<shape.wallArc)
   g.shots=g.shots.filter(p=>{
    p.age+=dt
    if(p.k===6){
     p.x+=Math.sin(p.a)*dt*(p.speed||18);p.z+=Math.cos(p.a)*dt*(p.speed||18)
     if(blocked(p)){
      let w=g.walls[0];w.hp--;g.stats.block++;fx(g,'擋下',p,.55,1)
      if(!w.spent)g.bonus=2.5
      if(!w.hp){
       g.walls=[];g.stats.broken++;g.repair=1.6;say(g,'火牆碎裂　閃避！')
       fx(g,'shatter',w,.5,5,{yaw:w.yaw})
      }else say(g,'擋箭　剩 '+w.hp+' 格')
      return false
     }
     if(dist(g,p)<.95){hurt(g,p.n,false,true);return false}
     return p.z>g.z-1&&p.age<3
    }
    const e=g.enemies.find(u=>u.id===p.target&&u.hp>0),q=e||p.q
    p.a=Math.atan2(q.x-p.x,q.z-p.z)
    const step=p.speed*dt
    if(dist(p,q)>step&&p.age<1.15){p.x+=Math.sin(p.a)*step;p.z+=Math.cos(p.a)*step;return true}
    fx(g,'burst',q,.31,p.r)
    for(const u of g.enemies)if(u.hp>0&&dist(q,u)<p.r){
     if(p.k===0)u.mark=2.5
     else if(u.wind>0&&(!u.armor||p.full)){u.wind=0;if(u.role===L)g.stats.cut++;if(u.role===H&&u.healId)g.stats.cut++;if(u.type===2)u.cycle++;u.cd=u.type===2?.8:1.45;g.stats.interrupt++;fx(g,'斷招',u,.65,1);say(g,p.boosted?'回焰反擊  ·  斷招':'打斷蓄力')}
     damage(g,u,p.n,p.k,p.full)
    }
    return false
   })
   for(const u of g.enemies){
    u.age+=dt
    if(u.hp<=0){u.dead-=dt;continue}
    if(u.shield&&u.reset>0&&(u.reset-=dt)<=0)u.shield=3
    u.open=Math.max(0,u.open-dt)
    if(u.stun>0){if(g.stage>=4){u.hit-=dt;u.mark-=dt;u.burn-=dt}u.stun-=dt;u.z=Math.max(g.z+2.8,u.z);u.act='Idle';continue}
    u.cd-=dt;u.hit-=dt;u.mark-=dt;u.burn-=dt
    const boss=u.type===2,arch=u.type===1
    
    const gap=u.z-g.z
    const queen=u.role===N, furious=queen&&u.hp<=u.max*.5
    if(furious&&!u.flared){
     u.flared=true;u.cycle=0;u.cd=.5;u.wind=0;u.swing=0;u.lane=false;say(g,'星核裂變　連星降臨')
     fx(g,'nova',u,.9,3.8)
    }
    if(u.salvo>0&&(u.reload-=dt)<=0){
     fx(g,'bolt',u,.13,1);u.reload=.19;u.salvo--;g.stats.volleyShots++
     g.shots.push({x:u.x,z:u.z,k:6,a:u.aim,n:14,age:0,speed:23,bolt:true})
     u.swing=.21;u.age=0
    }
    const fixed=u.lane&&(u.wind>0||u.swing>0)
    if(boss&&!fixed)u.x=3.15*Math.sin(g.t*.032)
    const preferred=boss?12:u.role===H?8.6:arch?10:u.role===L?5.8:3.3
    const rush=u.role===F
    const pace=boss?3.2:arch?gap>18?5.8:2.85:rush?7.3:u.role===A?3.75:4.15
    if(!fixed)u.z+=clamp(preferred-gap,-pace*dt,pace*dt)
    u.z=Math.max(g.z+(boss?7:arch?5.8:2.8),u.z)
    if(!arch&&!boss&&!fixed){
     const step=rush?4.4:2.25
     u.x+=clamp(g.x-u.x,-step*dt,step*dt)
    }
    for(let v of g.enemies)if(u.id>v.id&&v.hp>0&&Math.abs(u.z-v.z)<1.55){
      let delta=u.x-v.x
      if(Math.abs(delta)<1.75&&!fixed&&!(v.lane&&(v.wind>0||v.swing>0))){let push=(delta<0?-1:1)*Math.min(.1,(1.75-Math.abs(delta))*.5)
       u.x=clamp(u.x+push,-6,6);v.x=clamp(v.x-push,-6,6)}
    }
    if(blocked(u)&&u.burn<=0){u.burn=.7;fx(g,'scorch',u,.45,1,{id:u.id});damage(g,u,32,3)}
    if(u.hp<=0)continue
    let act=arch||Math.abs(gap-preferred)<.12?'Idle':'Walk'
    if(u.wind>0){
     act='Windup';u.wind-=dt
     
     if(u.shoot&&u.wind>.34)u.aim=Math.atan2(g.x-u.x,g.z-u.z)
     if(u.wind<=0){
      u.swing=.37;u.cd=boss?.82:arch?1.31:rush?.8:1.2;act='Strike';u.cycle++
      if(u.role===H&&u.healId){
       const v=g.enemies.find(v=>v.id===u.healId&&v.hp>0)
       if(v){
        const amount=Math.min(v.max-v.hp,62)
        if(amount>0){v.hp+=amount;g.stats.heal++;fx(g,'heal',v,.64,amount)}
       }
       u.cd=1.8
      }else if(u.role===R){
       g.stats.volleys++;u.salvo=4;u.reload=0;u.cd=1.85
      }else if(u.role===L||queen&&u.lane){
       const landed=inLane(u,g)
       if(landed){hurt(g,queen?37:28);g.stats.lunge++}else g.stats.evade++
       fx(g,'thrust',u,.39,u.width,{a:u.aim,len:u.len});u.cd=queen?.74:1.04
      }else if(u.shoot){
       g.stats.volleys++
       for(const a of arrows(u))g.shots.push({x:u.x,z:u.z,k:6,a,n:boss?24:15,age:0,speed:boss?21:g.stage>=2?20:18})
      }else{
       if(dist(g,u.goal)<u.radius)hurt(g,boss?44:rush?16:u.armor?31:22)
       fx(g,'smash',u.goal,.48,u.radius)
      }
     }
    }else if(u.swing>0){u.swing-=dt;act='Strike'}
    else if(u.cd<=0&&(boss||arch||u.z-g.z<(rush?9.5:7.6))){
     u.lane=false
     if(u.role===H){
      const v=g.enemies.filter(e=>e.hp>0&&e!==u&&e.hp<e.max).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
      if(v){
       u.healId=v.id;u.wind=1.02;u.shoot=false;u.act='Windup';u.age=0;continue
      }
      
      u.healId=0
     }
     if(u.role===M||boss&&u.cycle%3===0){
      if(g.starDelay>0){u.cd=.15;continue}
      g.starDelay=1.18
      g.falls.push({x:g.x,z:g.z,r:queen?2.86:boss?3.35:2.95,tick:0,duration:boss?31:34,n:boss?48:34})
      if(furious){
       g.stats.echo++
       g.falls.push({x:clamp(g.x+(g.x>0?-3.6:3.6),-5.5,5.5),z:g.z+1.2,r:2.8,tick:0,duration:48,n:32})
      }
      u.cycle++;u.swing=.48;u.cd=boss?.92:2.55;u.act='Strike';u.age=0;continue
     }
     u.shoot=arch||boss&&u.cycle%3===1;u.wind=u.shoot?(boss?.94:.82):rush?.61:u.role===A?1.05:.84;u.aim=Math.atan2(g.x-u.x,g.z-u.z)
     
     const lead=rush&&u.id%2===0?1.75*Math.sign(g.x-x0):0
     u.goal={x:clamp(g.x+lead,-5.5,5.5),z:g.z};u.radius=boss?3.48:rush?2.32:u.role===A?3.25:2.64;act='Windup'
     if(u.role===L||queen&&!u.shoot){
      fx(g,'wind',u,.16,1)
      u.lane=true;u.wind=queen?.96:.92;u.width=queen?1.94:1.43;u.len=queen?24:15
     }
    }
    if(u.act!==act){u.act=act;u.age=0}
   }
   g.enemies=g.enemies.filter(u=>u.hp>0||u.dead>0)
   if(g.phase!=='run')return
   if(g.seq!==g.count){
    g.count=g.seq
    g.chain=g.chainSkill===g.lastCast?1:g.chain+1;g.chainSkill=g.lastCast;g.window=2.65;g.best=Math.max(g.best,g.chain)
   }
   if(g.stage%4===3&&g.wave>=0&&!g.falls.length&&!g.enemies.some(e=>e.hp>0)){g.phase='win';g.act='Win';g.age=0}
 }
 function inLane(u,v){
  const dx=v.x-u.x,dz=v.z-u.z,s=Math.sin(u.aim),c=Math.cos(u.aim),d=dx*s+dz*c
  return d>=0&&d<u.len&&Math.abs(dx*c-dz*s)<u.width
 }
 function arrows(u){
  if(u.role===R||u.role===H)return [u.aim]
  const half=u.type===2?2:1
  return Array.from({length:half*2+1},(_,i)=>u.aim+(i-half)*.18)
 }
 return {inLane,arrows,roles,weak,names,areas,foes,dt,hold,shape,clamp,dist,angle,swipeMin,gesture,wallAt,start,step,choose,aim,scenes}
})()
if(typeof module!=='undefined')module.exports=Core





