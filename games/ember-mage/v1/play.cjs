'use strict'
const Core=require('./core.js'),fs=require('fs')
const args=process.argv.slice(2),cmd=args.shift()
let g
const moves={w:[0,1],a:[-1,0],s:[0,-1],d:[1,0],stop:[0,0]}
const actions=['tap','hold','down','up']
function visible(){
 return {stage:g.stage+1,phase:g.phase,area:Core.areas[g.stage],wave:g.wave+1,life:g.hp,kills:g.kills,chain:g.chain,wall:g.walls[0]?.hp||0,warning:g.falls.length>1?'連續落星':g.falls.length?'落星':g.enemies.some(u=>u.lane&&u.wind>0)?'突刺穿牆':g.enemies.some(u=>u.healId&&u.wind>0)?'綠線治療':g.enemies.some(u=>u.role==='rain'&&(u.salvo||u.wind>0))?'四連射':'',target:Core.choose(g)?.title||'',enemies:g.enemies.filter(u=>u.hp>0&&u.z>=g.z&&u.z<=g.z+21&&Math.abs(u.x-g.x)<6).map(e=>({name:e.title,weak:Core.weak(e)[0],health:Math.ceil(100*e.hp/e.max)+'%',side:e.x<g.x-.5?'左':e.x>g.x+.5?'右':'中'}))}
}
try{
 if(!['new','run','script'].includes(cmd))throw Error('new --seed 1 / run tap:7 / script example.json')
 function option(name){
  let i=args.indexOf(name)
  if(i===-1)return
  if(!args[i+1]||!/^\d+$/.test(args[i+1]))throw Error(name+' 需要數字')
  return Number(args.splice(i,2)[1])
 }
 const stage=option('--stage')
 option('--seed')
 const input=cmd==='script'?JSON.parse(fs.readFileSync(args[0],'utf8')):cmd==='new'?[]:args
 const list=Array.isArray(input)?input:input.actions
 const n=stage??input.stage??1
 if(![1,5,6,7,8].includes(n))throw Error('起點限 1、5、6、7、8')
 g=Core.start(n>=5?1:0);g.stage=n-1;g.z=44*g.stage
 if(!Array.isArray(list)||list.length>3000)throw Error('最多 3000 個動作')
 Core.step(g)
 const events=[]
 for(const str of list){
   if(g.phase!=='run')break
   const m=/^(tap|hold|down|up|wait|[wasd])(:[1-9][0-9]{0,2})?$/.exec(str)
   if(!m)throw Error('指令格式不符')
   const op=m[1],k=actions.indexOf(op),[x,z]=moves[op]||[0,0]
   const len=m[2]?Number(m[2].slice(1)):({tap:7,hold:45,down:22,up:13}[op]||15)
   if(k===1&&len<10)throw Error('hold 至少 10 格，蓄滿需 25 格')
   const at=k===1?Math.min(25,len-1):0
   for(let i=0;i<len&&g.phase==='run';i++)Core.step(g,{x,z,...(i===at&&k>=0?{k,power:k===1?Math.min(1,at/24.6):0}:{})})
   events.push([str,g.hp,g.kills])
 }
 console.log(JSON.stringify({events,...visible(),blocked:g.stats.block,interrupts:g.stats.cut,evades:g.stats.evade,dodged:g.stats.dodged}))
}catch(e){console.error(JSON.stringify({error:e.code||e.message}));process.exitCode=1}