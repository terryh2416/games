// 招式的聲材、掃頻起點、長度、撞擊中心頻率、二次發力時間
const Timbre=(()=>{
 const table={
 meng:[['鋒',2850,13,174],['掠',880,16,230,43],['風',1520,25,116],['裂',4680,18,81],['旋',2310,24,202,86],['刺',5820,14,257,25],
 ['風',930,32,97],['掠',410,30,158],['刺',4260,23,136,42],['石',1350,35,65,90],['鋒',3140,12,194],['旋',1270,38,91,113],['旋',680,44,61,82],['裂',2470,27,128,57],['鋒',1950,28,100]],
 gong:[['弦',780,12,316],['弦',1090,13,268,38],['羽',2520,18,178,27],['繃',380,22,98],['掠',1480,17,211,62],['鳴',1730,25,381],
 ['石',560,14,116],['繃',620,24,186,34],['羽',3970,29,221,52],['弦',880,12,296],['鳴',1300,21,320,72],['雨',5750,33,120,75],['雨',3890,40,80,44],['風',1760,22,131],['雨',4850,23,153]],
 jun:[['風',2660,19,137],['掠',590,20,212],['羽',1040,25,98,44],['符',1620,26,315],['旋',2030,28,173,98],['石',930,23,71,39],
 ['焰',1530,32,108,46],['鳴',2270,30,190],['雷',6400,42,63,37],['旋',640,38,125,65],['符',1050,25,172,61],['焰',1840,14,132],['雷',2850,17,88,26],['符',510,54,153,124],['焰',1180,30,94]]
 }
 function layers(e,hit,mat){
  let [type,f,len,b,gap]=table[e.hk][e.kind==='dv'?e.form:e.id],i=e.i,t=len*.01,end=e.last&&e.n>1
  f*=end?.68:1+.17*i;b*=end?.68:1+.11*i
  if(end)t*=1.48
  const w=(kind,d,dur,a,z,v,q)=>[kind,d,dur,a,z,v,q||.8],out=[]
  const push=(...args)=>out.push(w(...args))
  // Q 用短促的雙擊高頻，音色依武器和材質調整。E 保留原衝擊層，另加下墜低音。
  if(e.kind==='dv'){
   const base=({meng:1160,gong:1650,jun:1360})[e.hk]*(1+e.form*.046+i*.055)
   if(hit){
    push('hp',0,.043,5600,2460,.39)
    push('bp',0,.065,base*2.4,base,.65,1.6)
    push('triangle',.001,.063,base*.76,base*.44,.23)
    push('sine',.014,.091,base*1.64,base*1.68,mat==='盔甲'?.22:.14)
    push('bp',.024,.047,base,base*2.7,.46,2)
    if(mat==='木石')push('lp',0,.056,1490,427,.36)
   }else{
    push('bp',0,.105,base*.61,base*3,.26,1.2)
    push('hp',.026,.07,1750,6900,.12)
   }
   return out
  }
  if(e.kind==='hv'&&hit){
   push('sine',0,.28,159,47,.49)
   push('lp',.032,.24,690,98,.51)
  }
  if(!hit){
   push('bp',0,t,f,/掠|旋|符/.test(type)?f*3.7:f*.17,.58,1.3)
   if(/弦|繃|雨/.test(type)){
    push('triangle',.018,t*.86,188+b*.45,172+b*.45,.14);push('hp',.015,.048,2550,7530,.28)
    push('sine',.02,t+.18,b*.68,b*.59,.21)
    if(type==='雨')for(let j=1;j<=4;j++)push('bp',j*.032,.12,6200-j*511,810,.21,3)
   }else if(/鋒|裂|刺/.test(type)){
    push('hp',.02,.08,f*.75,f,.23);push('triangle',.01,t*.65,262,115,.075)
    push('sine',.01,t*.6,144,49,.18)
   }else if(/雷|焰|石/.test(type)){
    push('lp',0,t*1.18,1750,62,.76);push('sine',.009,t,116,37,.32)
    for(let j=0;j<3;j++)push('hp',.014+j*.035,.024,4800-512*j,1800,.19)
   }else{
    push('bp',.024,t,f*.4,81,.7,1.2)
    if(/鳴|符/.test(type))push('sine',.026,t,f*.61,f*.14,.17)
    if(/羽|旋/.test(type))for(let j=1;j<=3;j++)push('bp',j*.028,.11,f*(.3+j*.25),355,.33,1.6)
   }
   if(e.hk==='gong'&&e.shot){
    const base=201+b*.57
    push('triangle',.007,.26,base*1.28,base,.126)
    push('sine',.013,.32,base*2.55,base*2.41,.081)
    push('bp',.046,.22,3741,2390,.27,4)
   }
   if(e.hk==='meng'){
    for(let j=0;j<3;j++)push('bp',j*.023,.18+len*.003,f*(.4+j*.25),f*.14,.46,1.6)
   }
  }else{
   const heavy=e.id>=6||end,metal=mat==='盔甲',wood=mat==='木石',v=heavy?.64:.41
   push('sine',0,heavy?.23:.135,Math.min(199,b*.74+46),39+b*.072,v*(wood?.67:metal?.84:.94))
   push('bp',0,.078,wood?930:metal?4200:1750,b*2,.64,1.2)
   push('triangle',.003,.064,b*1.43,64,.154)
   if(metal){
    const blade=e.hk==='meng',k=blade?1:e.hk==='gong'?.54:.24,ring=824+b*3.5+e.id*14
    push('hp',.001,.064,5100,1940,.3)
    ;[1,1.47,2.71,3.84].forEach((p,j)=>push('sine',.004+j*.002,(end?.66:heavy?.39:.27)/(1+j*.38),ring*p*1.015,ring*p,k*.112/(1+j*.33)))
    push('bp',.015,.18,3750,2190,.41,1.6)
    if(blade)push('hp',.029,.17,1650,7150,.21)
   }else if(wood){
    push('lp',.026,.162,792,215,.59)
    push('triangle',.002,.24,298+b*.61,285+b*.61,.29)
    push('bp',.033,.11,1714,906,.66,1.59)
    push('hp',.067,.048,3961,2173,.26)
   }else{
    push('lp',.012,.14,762,248,.7)
    push('sine',.031,.18,75,44,.32)
   }
   if(heavy||/裂|繃|石/.test(type))push('lp',.015,t,2300,70,.58)
   if(/弦|羽|刺|雨/.test(type))push('bp',.021,.105,3100,b,.41,3)
   if(/雷|焰/.test(type)||end&&e.hk!=='gong'){push('sine',.04,.35,103,32,.31);push('bp',.07,.24,2470,185,.31)}
   if(e.hk==='gong'){
    push('triangle',.016,.168,375+b*.84,359+b*.78,.15)
    push('hp',.007,.105,3490,7930,.22)
   }
  }
  if(e.hk==='jun'){
   if(/焰|雷/.test(type)){
    const long=end||e.n===1
    push('lp',.017,long?.72:.42,1386,175,.66)
    push('bp',.058,long?.72:.41,488,143,.73,.8)
    if(hit)push('sine',.025,.48,73,32,.42)
    for(let j=0;j<(long?7:3);j++)push('hp',.047+.039*j+.011*Math.sin(j*21),.045+(.018*j% .05),2975+j*349,5895,.21/(1+.22*j))
   }else if(!hit||/符|鳴|旋/.test(type)){
    push('bp',.039,.38,860,1988,.38,1.7)
    push('sine',.035,.48,560+f*.164,620+f*.164,.089)
   }
  }
  if(gap)push(hit?'lp':'bp',gap/1000,t*.7,hit?b*6:f*.77,hit?85:f*.29,hit?.33:.42)
  for(let l of out)l[5]*=e.hk==='jun'?.56:.67
  return out
 }
 function play(e,feel,target){
  let hit=!!target,mat=target?.material||'',name=[e.hk,e.kind,e.id,e.i,e.side,hit?'中'+mat:'發'].join('-')
  Feel.FEEL.sound[name]??={pri:e.side===0?10:4,layers:layers(e,hit,mat)}
  const r=feel.play(name,{attacker:'h'+e.side,target:target?.target,custom:true,pos:{x:e.x,y:28,z:e.z}})
  return r.skip||name
 }
 return {play,table}
})()
