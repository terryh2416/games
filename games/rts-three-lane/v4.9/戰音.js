
const War38=(()=>{
 const F=FeelBank,R=RtsBank,sfx={},put=(n,lv,files,o)=>{sfx[n]={lv,files,...o}}
 const LV={揮擊輕:4,揮擊重:4,輕擊肉:4,輕擊盔甲:4,輕擊木石:4,重擊肉:3,重擊盔甲:3,重擊木石:3,必殺:2,死亡:3,倒地:4,建築倒下:2,打不動:3}
 for(const n in F)put(n,LV[n]||4,F[n],/^[輕重]擊/.test(n)?{hit:'兵'+n.slice(0,2)}:{})
 // 兩位武將自己一組名字：不會被小兵的命中聲合併掉
 put('將揮輕',3,F.揮擊輕);put('將揮重',3,F.揮擊重)
 // 命中一下只用一個聲音（低音和尾音先疊在檔裡），兩邊武將分開算，Q 和 E 不會被 0.05 秒合併或同名 3 個擋掉
 for(const m of ['肉','盔甲','木石'])for(const s of [0,1]){
  put('輕擊'+m+'將'+s,2,F['輕擊'+m],{hit:'將輕擊'+s})
  put('重擊'+m+'技'+s,2,R['技'+m],{hit:'將技'+s});put('重擊'+m+'中'+s,2,R['技'+m],{hit:'將技'+s});   // 中＝連打中間幾下，分開記名，不佔收尾那下的 3 個名額
  put('重擊'+m+'極'+s,2,R['極'+m],{hit:'將技'+s})
 }
 for(const n in R)if(!/^(技|極|死亡)/.test(n))put(n,3,R[n])
 sfx.死亡.files=[...F.死亡,...R.死亡補]   // 共用包只有 2 種，補第 3 種
 // 只登記新音色。沿用同一音效匯流排、命中合併與名額。
 for(const [n,files] of Object.entries(QBank)){
  if(n.endsWith('揮'))put(n,3,files)
  else for(const s of [0,1])for(const k of ['中','技'])put(n+k+s,2,files,{hit:'將技'+s})
 }
 const S=Sound.create(配樂.選項({sfx,cfg:{留位:{2:0,3:7,4:8}}}))   // 每秒仍最多 12 聲；小兵和揮空聲最多用到 4～5 個，其餘留給武將的命中
 S.combat(true)   // 對局裡隨時在打：每秒 12 聲的上限要一直開著
 let gain=()=>1
 const vol=[.86,.92,.98,1,.94,1]
 function action(e,feel,target){   // 沒有 target＝出手那一下；有 target＝碰到那一下
  const f=feel.get();if(!f.enabled)return {skip:'表現關'}
  const g=gain({custom:true,attacker:'h'+e.side,target:target?.target,pos:{x:e.x,y:28,z:e.z}});if(!(g>0))return {skip:'畫面外'}
  const p=(n,v)=>S.play(n,{vol:g*v}),big=e.level!=='普通',ult=e.level==='必殺',k=e.id%3;let r
  if(e.kind==='dv'&&(e.hk==='meng'||e.hk==='gong')){
   const key=e.hk==='meng'?(e.enh?'破陣':'斬'):e.form===5?(e.enh?'裂':'蹬'):'矢'
   const m=/^(盔甲|木石)$/.test(target?.material)?target.material:'肉'
   r=target?p(key+m+(e.last?'技':'中')+e.side,(e.last?1:.92)*(e.enh?1.12:1.05)):p(key+'揮',e.last?1:.84)
  }else if(target){
   const m=/^(盔甲|木石)$/.test(target.material)?target.material:'肉'
   const mid=e.n>1&&!e.last
   r=e.light?p('輕擊'+m+'將'+e.side,vol[e.id]):p('重擊'+m+(ult?'極':mid?'中':'技')+e.side,ult?1:mid?(e.kind==='dv'?.92:.65):e.kind==='dv'&&e.n===1?.95:e.id===11?.9:1)
  }else if(e.shot){
   r=p(big?'弓弦重':'弓弦',e.light?vol[e.id]:1);p('箭飛過',big?.6:.4)
  }else{
   r=p(big?'將揮重':'將揮輕',e.light?vol[e.id]:big?1:.85)
   if(e.hk==='meng'&&(big||e.id===3||e.id===5))p('長槍揮',big?.8:.55)
   else if(big&&k===1)p('將揮輕',.5)
  }
  return {sound:r.名,pitch:r.音高,src:'錄音',len:r.秒,ver:r.版本,skip:r.類==='播'?null:r.原因}
 }
 const draw=(e,feel)=>{if(e.shot&&!e.light&&e.contact>.12&&feel.get().enabled){const g=gain({custom:true,attacker:'h'+e.side,pos:{x:e.x,y:28,z:e.z}});g>0&&S.play('拉弓',{vol:g*.6})}}
 return {S,action,draw,bind(f,g){gain=g;const set=f.set;f.set=o=>{if(o&&'sound'in o)S.set({sfxOn:!!o.sound});return set(o)};return f}}
})()
