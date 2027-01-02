
const Timbre=(()=>{
 // 0～5 普攻六段、6～12 收尾刀七種；相鄰兩招不同聲
 const table={
  meng:['刀揮','快揮','大揮','槍刺','刀揮','大揮','大揮','刀揮','槍刺','震地','刀揮','大揮','震地'],
  gong:['放箭','雙箭','齊射','重箭','放箭','弩放','快揮','重箭','齊射','放箭','雙箭','齊射','弩令'],
  jun:['扇風','風刃','旋風','起火','扇風','旋風','起火','風刃','落雷','旋風','扇風','火燒','爆火']}
 const skill={meng:{q:'旋風',w:'怒吼',e:'衝鋒',r:'震地'},gong:{q:'雙箭',w:'弩放',e:'後跳',r:'齊射'},jun:{q:'爆火',w:'回血',e:'出陣',r:'火燒'}}
 const MAT={肉:'肉',盔甲:'甲',木石:'木石'},LIGHT={meng:'砍',gong:'箭',jun:'術'},HEAVY={meng:'重',gong:'重箭',jun:'重術'}
 function nameOf(e,target){
  if(!target)return e.kind==='sk'?skill[e.hk][e.key]:table[e.hk][e.id]
  const m=MAT[target.material]||'肉'
  if(e.level==='必殺')return '必殺'+m
  if(e.hk==='gong'&&e.id===6)return '重'+m   // 踢擊不是箭
  return (e.level==='重擊'?HEAVY:LIGHT)[e.hk]+m
 }
 function play(e,feel,target){
  const name=nameOf(e,target),r=feel.play(name,{hero:e.side,attacker:'h'+e.side,pos:[e.x,28,e.z]})
  return r&&r.skip||name
 }
 function burst(e,feel){feel.play(e.hk==='meng'?'大揮':'扇風',{hero:e.side,attacker:'h'+e.side,pos:[e.x,28,e.z]})}   // 支援技蓄勢後的那一下風
 return {play,burst,table,skill,nameOf}
})()
