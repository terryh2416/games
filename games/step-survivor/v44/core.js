
(function(g){
const RL=(()=>{const module={exports:{}};

(function(g){

 function next(s){s.rng=(s.rng+0x6D2B79F5)|0;let t=Math.imul(s.rng^(s.rng>>>15),1|s.rng);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
 const int=(s,n)=>Math.floor(next(s)*n);
 const pick=(s,a)=>a[int(s,a.length)];
 function shuffle(s,a){for(let i=a.length-1;i>0;i--){const j=int(s,i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 const stable=v=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v===undefined?null:v);
 function hash(v){const t=stable(v);let a=0x811c9dc5,b=0x1000193;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b)}return(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}
 const T={next,int,pick,shuffle,hash,stable};
 if(typeof module!=='undefined'&&module.exports)module.exports=T;else g.RL=T;
})(typeof globalThis!=='undefined'?globalThis:this);
return module.exports})();
const SCENE_MAKE=(()=>{const module={exports:{}};




(function(g){
const NAME=['枯樹林','狼洞','弩堡地下'],CLOSE=4,FOLLOW={max:3,r:2.5,at:2},CLEAR=6;
const SIGN=['回枯樹林','狼洞：毀掉號角，將軍就叫不來弓手','弩堡地下：骨弩將軍在最裡面'];
const NOGO=['shield','shaman'];
function make(K){const{RL,WW,WH,ZN,DX,DY,d2,zoneAt,walkField,mid,mulAt,rowAt}=K,abs=Math.abs,cheb=(a,b,c,d)=>Math.max(abs(a-c),abs(b-d)),w=(x,y)=>y*WW+x;
 const seedOf=(seed,L,sc)=>{let h=(seed|0)^Math.imul(L+1,0x9E3779B1)^Math.imul(sc+1,0x85EBCA6B);h=Math.imul(h^h>>>15,0x2C1B3C6D);h=Math.imul(h^h>>>12,0x297A2D39);return(h^h>>>15)|0};
 const port=(id,to,x,y,k,o={})=>({id,to,x,y,at:[x,y+1],k,n:NAME[to],t:SIGN[to],...o}),cellsOf=p=>[[p.x,p.y],[p.x+1,p.y]];
 const base=o=>({start:zoneAt(o.sx,o.sy),chests:[],learn:[],doors:[],best:0,shut:0,gates:[],packs:[],boss:-1,z:new Array(ZN).fill('camp'),...o});

 const rings=(g,D,lo,hi)=>{const sum=new Array(ZN).fill(0),n=new Array(ZN).fill(0);let top=1;for(let c=0;c<g.length;c++)if(g[c]==='.'){const z=zoneAt(c%WW,c/WW|0);top=Math.max(top,D[c]);sum[z]+=D[c];n[z]++}return sum.map((v,z)=>n[z]?Math.min(hi,lo+Math.floor(v/n[z]/top*(hi-lo+1))):7)};
 const free8=(g,x,y)=>{if(g[w(x,y)]!=='.')return false;for(let d=0;d<8;d++)if(g[w(x+DX[d],y+DY[d])]!=='.')return false;return true};
 const shutOff=(g,src,ch)=>{const D=walkField(g,[src]);for(let c=0;c<g.length;c++)if(g[c]==='.'&&D[c]===999)g[c]=ch;return D};
 const farOk=(g,src)=>{const F=walkField(g,src.map(q=>w(q.x,q.y)));for(let c=0;c<g.length;c++)if(g[c]==='.'&&F[c]>12)return false;return true};


 function woods(r){const I=(a,b)=>a+RL.int(r,b-a+1),BD=3;for(let tr=0;tr<400;tr++){const g=new Array(WW*WH).fill('.'),sx=I(24,39),sy=I(24,39),near=()=>{for(let k=0;k<60;k++){const x=I(7,55),y=I(8,55),q=d2(x,y,sx,sy);if(q>=400&&q<=784)return[x,y]}return null},a=near(),b=near();if(!a||!b||d2(a[0],a[1],b[0],b[1])<676)continue;
   const P=[port(0,1,a[0],a[1],'cave'),port(1,2,b[0],b[1],'down')],clear=(x,y)=>d2(x,y,sx,sy)>12&&P.every(p=>!(x>=p.x-3&&x<=p.x+4&&y>=p.y-3&&y<=p.y+5)),put=(x,y,c)=>{if(x>=BD&&y>=BD&&x<WW-BD&&y<WH-BD&&clear(x,y))g[w(x,y)]=c};
   for(let y=0;y<WH;y++)for(let x=0;x<WW;x++){const e=Math.min(x,y,WW-1-x,WH-1-y);if(e<BD||e===BD&&RL.int(r,3)===0)g[w(x,y)]='^'}
   for(let i=0;i<62;i++){const n=I(2,6);let x=I(4,59),y=I(4,59);for(let k=0;k<n;k++){put(x,y,'T');x+=I(-1,1);y+=I(-1,1)}}
   for(let i=0;i<24;i++){const x=I(4,59),y=I(4,59);put(x,y,'o');if(RL.int(r,2))put(x+1,y,'o');if(RL.int(r,2))put(x,y+1,'o')}
   for(let i=0;i<5;i++){const x=I(7,54),y=I(7,54),n=I(3,5),v=RL.int(r,2);for(let k=0;k<n;k++)if(k!==2||n<5)put(x+(v?0:k),y+(v?k:0),'#')}
   for(const p of P){for(let y=p.y-2;y<p.y;y++)for(let x=p.x-1;x<=p.x+2;x++)g[w(x,y)]='M';g[w(p.x-1,p.y)]=g[w(p.x+2,p.y)]='M'}
   for(let ch=1;ch;){ch=0;for(let c=WW;c<WW*(WH-1);c++)if(g[c]==='.'&&clear(c%WW,c/WW|0)){let n=0;for(const d of[-1,1,-WW,WW])if(g[c+d]==='.')n++;if(n<2){g[c]='T';ch=1}}}
   const D=shutOff(g,w(sx,sy),'T');if(P.some(p=>D[w(p.x,p.y)]<20||D[w(p.x,p.y)]>28))continue;if(walkField(g,[w(a[0],a[1])])[w(b[0],b[1])]<25)continue;
   const rg=Array.from({length:ZN},(_,z)=>{const[x,y]=mid(0,z);return Math.min(5,Math.floor(Math.sqrt(d2(x,y,sx,sy))/38*6))}),items=[],learn=[],used=new Set();
   const open=(x,y)=>x>0&&y>0&&x<WW-1&&y<WH-1&&d2(x,y,sx,sy)>12&&P.every(p=>d2(x,y,p.x,p.y)>=100)&&free8(g,x,y)&&items.concat(learn).every(q=>d2(q.x,q.y,x,y)>=25),spot=z=>{for(let k=0;k<14;k++){const x=(z%8)*8+RL.int(r,8),y=(z>>3)*8+RL.int(r,8);if(open(x,y))return[x,y]}return null},Z=RL.shuffle(r,[...Array(ZN).keys()]);
   for(const row of K.LEARN_ROWS)for(const z of Z)if(rg[z]===row&&!used.has(z)){const p=spot(z);if(p){used.add(z);learn.push({x:p[0],y:p[1],row,z});break}}if(learn.length<2)continue;
   let n=0;for(const z of Z){if(used.has(z))continue;const p=spot(z);if(p){items.push({k:n%7===0?'nest':n%7===3||n%7===5?'altar':'chest',x:p[0],y:p[1],open:0});n++}}if(n<24)continue;
   return base({sc:0,g:g.join(''),rg,camp:[b[0],b[1]],sx,sy,items,learn,ports:P})}throw Error('排不出枯樹林')}


 function cave(r){const I=(a,b)=>a+RL.int(r,b-a+1);for(let tr=0;tr<400;tr++){const g=new Array(WW*WH).fill('^'),dig=(x,y,q)=>{for(let j=Math.ceil(y-q);j<=y+q;j++)for(let i=Math.ceil(x-q);i<=x+q;i++)if(i>14&&j>14&&i<49&&j<49&&d2(i,j,x,y)<=q*q)g[w(i,j)]='.'};
   const t0=RL.int(r,360),R=[];for(let k=0;k<6;k++){const t=(t0+k*60+I(-9,9))*Math.PI/180,l=I(110,128)/10;R.push([Math.round(32+Math.cos(t)*l),Math.round(32+Math.sin(t)*l)])}
   R.forEach((a,k)=>{dig(a[0],a[1],k===0||k===3?4.6:I(34,44)/10);const b=R[(k+1)%6],n=Math.max(abs(a[0]-b[0]),abs(a[1]-b[1]));for(let i=0;i<=n;i++)dig(Math.round(a[0]+(b[0]-a[0])*i/n),Math.round(a[1]+(b[1]-a[1])*i/n),2.3)});
   const mouth=(id,q,o)=>{const x=q[0];let y=q[1];while(g[w(x,y-1)]==='.'&&g[w(x+1,y-1)]==='.')y--;if(y<16)return null;for(let i=-1;i<=2;i++)g[w(x+i,y-1)]='M';return port(id,0,x,y,'out',o)},p0=mouth(0,R[0],{}),p1=mouth(1,R[3],{lock:1,t:'洞底的出口：回枯樹林'});if(!p0||!p1||d2(p0.x,p0.y,p1.x,p1.y)<300)continue;
   for(let i=0;i<7;i++){const x=I(16,47),y=I(16,47);if(free8(g,x,y)&&R.every(q=>d2(x,y,q[0],q[1])>9)&&[p0,p1].every(p=>d2(x,y,p.x,p.y)>25))g[w(x,y)]='o'}
   const D=shutOff(g,w(p0.at[0],p0.at[1]),'^');if([...R,[p1.x,p1.y]].some(q=>D[w(q[0],q[1])]===999))continue;
   const H=[R[3][0],R[3][1]+1],c=[H[0]+(RL.int(r,2)?3:-3),H[1]];if(!free8(g,c[0],c[1])||!free8(g,H[0],H[1])||d2(H[0],H[1],p1.x,p1.y)<5)continue;
   const al=RL.int(r,2)?2:4,items=[{k:'horn',x:H[0],y:H[1],open:0},{k:'chest',x:c[0],y:c[1],open:0},{k:'altar',x:R[al][0],y:R[al][1],open:0}],packs=[];for(const k of[1,5,6-al])packs.push({x:R[k][0],y:R[k][1],k:RL.pick(r,[['wolf','wolf','bat'],['wolf','bat','bat','bat'],['wolf','wolf','wolf'],['splitter','wolf']])});packs.push({x:H[0],y:H[1]+1,k:['wolf','wolf']});
   if(!farOk(g,[...items,...packs,p0]))continue;
   return base({sc:1,g:g.join(''),rg:rings(g,D,3,5),camp:[p0.x,p0.y],horn:H,sx:p0.at[0],sy:p0.at[1],items,packs,ports:[p0,p1]})}throw Error('排不出狼洞')}


 function fort(r){const I=(a,b)=>a+RL.int(r,b-a+1);for(let tr=0;tr<200;tr++){const g=new Array(WW*WH).fill('#'),box=(x0,y0,x1,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)g[w(x,y)]='.'};
   const h=RL.int(r,2)?16:24,L0=I(17,19),R0=I(36,38),top=I(29,30),px=I(25,29);box(h,9,h+15,24);box(10,26,45,top);box(10,top,L0,40);box(R0,top,45,40);box(10,40,45,45);const doors=[];for(let x=h+6;x<=h+9;x++){doors.push(w(x,25));g[w(x,25)]='.'}
   const camp=[h+8,17];for(const[a,b]of[[-6,-6],[6,-6],[-6,6],[6,6]])g[w(camp[0]+a,camp[1]+b)]='o';
   const p=port(0,0,px,40,'out',{t:'樓梯往上：回枯樹林'});for(let i=-1;i<=2;i++)g[w(px+i,39)]='M';
   const lx=(10+L0)>>1,rx=(R0+45)>>1,f=RL.int(r,2),m=(26+top)>>1,items=[{k:'chest',x:f?lx:rx,y:34,open:0},{k:'altar',x:f?rx:lx,y:33,open:0},{k:'chest',x:f?rx:lx,y:38,open:0}];
   const packs=[{x:f?lx:rx,y:37,k:['splitter','slime','slime']},{x:17,y:m,k:RL.pick(r,[['shield','archer','archer'],['shield','shield','archer']])},{x:38,y:m,k:RL.pick(r,[['wolf','wolf','archer'],['splitter','archer','archer']])},{x:28,y:m,k:['shield','archer']}];
   for(let i=0;i<14;i++){const x=I(11,44),y=I(27,44);if(free8(g,x,y)&&[...items,...packs].every(q=>d2(x,y,q.x,q.y)>8)&&d2(x,y,px,41)>20)g[w(x,y)]='o'}
   const D=shutOff(g,w(px,41),'#');if(D[w(camp[0],camp[1])]===999||items.some(q=>!free8(g,q.x,q.y))||!farOk(g,[...items,...packs,p,{x:camp[0],y:camp[1]}]))continue;
   const rg=Array.from({length:ZN},(_,z)=>{const y=z>>3;return y<3?7:y===3?6:y===4?5:4}),z=rg.map((v,i)=>v===7&&(i%8)*8>=h&&(i%8)*8<h+16&&i>=8?'boss':'camp');
   return base({sc:2,g:g.join(''),z,rg,boss:zoneAt(camp[0],camp[1]),camp,hall:1,sx:px,sy:41,items,packs,doors,ports:[p]})}throw Error('排不出弩堡')}
 const GEN=[woods,cave,fort],gen=(seed,L,sc)=>{const r={rng:seedOf(seed,L,sc)},map=GEN[sc](r);return{map,r}};


 function begin(s){const S=[];let nid=s.nid;for(let sc=0;sc<3;sc++){const{map,r}=gen(s.seed,s.L,sc);if(!K.learnPool(s,s.L).length)map.learn=[];const q={...s,rng:r.rng,map,nid,cx:0,cy:0,x:map.sx,y:map.sy,en:[]};K.populate(q);
   const E=q.far.en,add=(k,x,y,o)=>{const e=K.mk(q,k,x,y);e.mu=mulAt(s.L,rowAt(q,x,y));e.hp=e.mh=K.hpOf(k,e.mu);e.sl=1;e.g=zoneAt(x,y)+1;Object.assign(e,o);E[zoneAt(x,y)].push(e)},busy=(x,y)=>map.g[w(x,y)]!=='.'||E.some(a=>a.some(e=>e.x===x&&e.y===y))||map.items.some(i=>i.x===x&&i.y===y);
   map.items.forEach((i,n)=>{if(i.k==='horn')add('horn',i.x,i.y,{sl:0,it:n+1,g:0})});
   for(const p of map.packs)for(const k of p.k){let c=null;for(let a=0;a<4&&!c;a++)for(let y=p.y-a;y<=p.y+a&&!c;y++)for(let x=p.x-a;x<=p.x+a&&!c;x++)if(cheb(x,y,p.x,p.y)===a&&!busy(x,y)&&(a>1||(x+y+p.x+p.y)%2===0))c=[x,y];if(c)add(k,c[0],c[1],map.hall&&(k==='archer'||k==='shield')?{hd:1}:{})}
   nid=q.nid;S.push({map,far:q.far,seen:new Array(ZN).fill(0),zc:new Array(ZN).fill(null),sec:new Array(8).fill(0),nr:map.hall?0:99,been:sc?0:1})}
  s.nid=nid;s.sc=0;s.scs=S.map((q,i)=>i?q:null);return S[0]}

 const usable=(s,p)=>!p.lock||!!s.horn,portAt=(s,X,Y)=>(s.map.ports||[]).find(p=>Y===p.y&&(X===p.x||X===p.x+1)&&usable(s,p))||null;
 const waitOf=(s,p)=>s.pt&&s.pt.id===p.id?Math.max(0,s.pt.till-s.step):0;

 function stow(s,skip){const en=s.far.en.slice(),loot=s.far.loot.slice(),put=(e,x,y)=>{const z=zoneAt(x,y);en[z]=en[z].concat({...e,x,y,a:['bomber','boar','frog'].includes(e.k)?0:e.a})};
  for(const e of s.en)if(!skip.includes(e))put(e,e.x+s.cx,e.y+s.cy);for(const q of s.fol)put(q.e,s.map.ports[q.p].x,s.map.ports[q.p].y);
  for(const q of s.loot){const x=q.x+s.cx,y=q.y+s.cy,z=zoneAt(x,y);loot[z]=loot[z].concat({...q,x,y})}return{map:s.map,far:{en,loot},seen:s.seen,zc:s.zc,sec:s.sec,nr:s.nr,been:1}}

 function sweep(far,map,at){const near=[],used=new Set();for(const a of far.en)for(const e of a)if(!K.ENEMIES[e.k].fix&&cheb(e.x,e.y,at[0],at[1])<CLEAR)near.push(e);else used.add(w(e.x,e.y));if(!near.length)return far;near.sort((a,b)=>a.i-b.i);const D=walkField(map.g,[w(at[0],at[1])]);for(const p of map.ports)for(const c of cellsOf(p))used.add(w(c[0],c[1]));
  const en=far.en.map(a=>a.filter(e=>!near.includes(e)));for(const e of near){let b=-1,v=1e9;for(let c=0;c<map.g.length;c++){const x=c%WW,y=c/WW|0;if(D[c]>=999||used.has(c)||cheb(x,y,at[0],at[1])<CLEAR)continue;const q=d2(x,y,e.x,e.y);if(q<v){v=q;b=c}}if(b<0)continue;used.add(b);const x=b%WW,y=b/WW|0;en[zoneAt(x,y)].push({...e,x,y})}return{...far,en}}

 function cross(cx){const{s,ev}=cx;if(s.ghost||!s.scs||s.boss||s.hp<=0)return;const p=portAt(s,s.cx+s.x,s.cy+s.y);if(!p)return;const left=waitOf(s,p);if(left){ev&&ev.push({e:'portWait',id:p.id,n:left,x:s.x,y:s.y});return}
  const from=s.sc,far=e=>d2(e.x,e.y,s.x,s.y),go=s.en.filter(e=>e.hp>0&&!e.sl&&!(e.ic>0)&&!K.ENEMIES[e.k].boss&&!K.ENEMIES[e.k].fix&&!NOGO.includes(e.k)&&!(e.k==='archer'&&(e.hd||e.it))&&far(e)<=FOLLOW.r*FOLLOW.r+1e-9).sort((a,b)=>far(a)-far(b)||a.i-b.i).slice(0,FOLLOW.max);
  const scs=s.scs.slice(),q=scs[p.to];scs[from]=stow(s,go);scs[p.to]=null;const t=q.map.ports.find(o=>o.to===from&&!o.lock);
  s.scs=scs;s.sc=p.to;s.map=q.map;s.seen=q.seen;s.zc=q.zc;s.sec=q.sec;s.nr=q.nr;s.far=sweep(q.far,q.map,t.at);s.en=[];s.loot=[];s.traps=[];s.marks=[];s.haz=[];s.bud=0;s.idle=0;s.pt={id:t.id,till:s.step+CLOSE};
  s.fol=go.map((e,k)=>({p:t.id,at:s.step+FOLLOW.at+k,e:{...e,a:0,hd:0,ns:0,it:0}}));
  const[a,b]=K.camOf(s,t.at[0],t.at[1]);s.cx=a;s.cy=b;s.x=t.at[0]-a;s.y=t.at[1]-b;s.f=2;s.run=0;K.setRocks(s);K.loadLoot(s);K.load(s);K.look(s);ev&&ev.push({e:'scene',from,to:s.sc,n:NAME[s.sc],first:q.been?0:1,fol:go.length})}

 function emerge(cx){const{s,occ,ev}=cx;if(!s.fol||!s.fol.length)return;const keep=[];for(const q of s.fol){const p=s.map.ports[q.p];if(s.step===q.at-1)ev&&ev.push({e:'portGlow',id:p.id,x:p.x-s.cx,y:p.y-s.cy});if(s.step<q.at){keep.push(q);continue}
   let c=null,out=0;for(const[X,Y]of[...cellsOf(p),p.at,[p.x+1,p.y+1]]){const x=X-s.cx,y=Y-s.cy;if(x<0||y<0||x>=K.W||y>=K.H){out=1;break}if(!occ[y*K.W+x]&&!(x===s.x&&y===s.y)){c=[x,y];break}}
   if(out){const z=zoneAt(p.x,p.y),en=s.far.en.slice();en[z]=en[z].concat({...q.e,x:p.x,y:p.y,g:q.e.g?z+1:0});s.far={...s.far,en};continue}if(!c){keep.push(q);continue}
   const e={...q.e,x:c[0],y:c[1],g:q.e.g?zoneAt(c[0]+s.cx,c[1]+s.cy)+1:0};s.en.push(e);occ[c[1]*K.W+c[0]]=e;ev&&ev.push({e:'come',id:e.i,k:e.k,x:e.x,y:e.y,sec:0,port:1})}s.fol=keep}

 function horn(cx){const{s,ev}=cx;for(const e of cx.dead)if(e.k==='horn'&&!s.horn){s.horn=1;s.map={...s.map,items:s.map.items.map((q,i)=>i===e.it-1?{...q,open:1}:q)};const q={e:'item',k:'horn',x:e.x,y:e.y,t:'號角毀了：將軍叫不來弓手，旁邊的出口開了'};ev&&ev.push(q);const g=K.hornGift(cx,e);if(g)q.t+='。拿到 1 件'+K.TIER_N[g.tier]+'神器：'+g.n}}

 const xy=p=>[p.x,p.y];
 function lead(s,ok,to,why,boss){const m=s.map;if(s.boss||!boss&&why!=='去沒走過的地方找寶箱、練等級')return[to,why,boss];if(m.sc===1)return s.horn?[xy(m.ports[1]),'出洞，回枯樹林',0]:[m.horn,'毀掉召兵號角',0];if(m.hall)return[m.camp,'往大廳走，將軍在裡面',1];
  if(!ok&&!s.horn&&K.lvOf(s,3)<2)return[xy(m.ports[0]),'去狼洞毀掉號角',0];return boss?[m.camp,'往弩堡的樓梯',0]:[to,why,0]}

 function view(s){if(!s.scs)return null;return s.scs.map((q,i)=>{const o=q||{map:s.map,seen:s.seen,been:1},it=o.map.items.filter(t=>t.k!=='altar'),got=it.filter(t=>t.open).length;return{sc:i,n:NAME[i],here:i===s.sc?1:0,been:o.been?1:0,map:o.map,seen:o.seen,got,all:it.length,done:got===it.length?1:0}})}

 const slim=m=>m.ports?{...m,g:0}:m,lean=s=>s.scs?{...s,map:slim(s.map),scs:s.scs.map(q=>q&&{...q,map:slim(q.map)})}:s;
 function full(s){if(!s.scs)return s;const fix=m=>{if(m.g!==0)return m;let g=gen(s.seed,s.L,m.sc).map.g;if(m.shut){g=g.split('');for(const c of m.doors)g[c]='#';g=g.join('')}return{...m,g}};return{...s,map:fix(s.map),scs:s.scs.map(q=>q&&{...q,map:fix(q.map)})}}
 return{NAME,CLOSE,FOLLOW,CLEAR,gen,begin,cross,emerge,horn,lead,view,lean,full,portAt,waitOf,usable,sweep}}
if(typeof module!=='undefined'&&module.exports)module.exports=make;else g.SCENE_RULES=make;
})(typeof globalThis!=='undefined'?globalThis:this);
return module.exports})();
const W=25,H=25,N=W*H,LEVELS=2,LAST=60;
const HUNT=1e9,NIGHT=1e9,CHASE=3;


const WW=64,ROWS=8,ZW=8,ZH=8,WH=64,ZC=8,ZN=64,START=0,SX=32,SY=32,VX=12,HOLD=12,WAKE=6,NEAR=[20,12],LOW=.3,CAMP=6.5;
const WAVE={on:30,off:12,gap:3,cap:[6,6,7,7,8,8,9,9],r0:10,r1:12};
const DEN={camp:.17,chest:.17,empty:.05,boss:.6};
const ZT={start:'起點',boss:'頭目',chest:'強怪',empty:'空地',camp:'怪群'},CHESTS=6,EMPTIES=4,ELITE=1.5;
const ROLL=10;









const TUNE={z:[[1,1.6,2.5,3.9,6,8.5,12,17],[72,106,160,245,370,560,850,1280]],b:[12,1000],U:10,hp:1.6,at:.09,bh:.6,g:.02,wp:.4,sv:.0403,ad:.46,ar:.1,ae:2.5,cm:[1,2,3],ab:20,gn:4,fa:.9,ah:15,mv:120,mv0:20,fav:3,up:.02,hkn:2,drop:30,gb:.04,gl:.00913,gr:1,need:[3,4,6,1.9],sg:10,sh:3.23,sb:237,sl:.4,gh:1.92,gp:.0722,yp:.159,bz:10,bp:.07,cap:[.35,.35,.6,.6],gdr:[.12,.18,.24],gpt:10,gpd:5,gst:{kill:[[70,25,5],[50,35,15]],boss:[[50,35,15],[20,45,35]]},gwt:[4,2,1],gbx:2,lvx:.25,gon:5,gmax:2,gcd:3,ob:.7,near:5,sr:12};
const HP0=24,KITMAX=3,MAXMOVE=KITMAX,MAXLV=4,MAXSH=6,OFFER=3,LEARN_ROWS=[2,4],MAXN=9e15;
const R=x=>Math.max(1,Math.min(MAXN,Math.round(x)));
const growOf=lv=>Math.pow(1+TUNE.g,lv-1);
const rowAt=(s,X,Y)=>{const z=zoneAt(X,Y);return s.map&&s.map.rg&&s.map.rg[z]||0},rowOf=s=>rowAt(s,s.cx+s.x,s.cy+s.y);
const mulAt=(L,row)=>TUNE.z[L][row];

const UNITS=[[16,'京'],[12,'兆'],[8,'億'],[4,'萬']];
function fmt(n){n=Math.floor(n);if(!(n>=0))return'0';const t=String(n);for(const[k,u]of UNITS)if(t.length>k){const w=t.length-k,d=t.slice(0,3);if(w>=3)return d+'0'.repeat(w-3)+' '+u;const f=d.slice(w).replace(/0+$/,'');return d.slice(0,w)+(f?'.'+f:'')+' '+u}return t}
const DX=[0,1,0,-1,1,1,-1,-1],DY=[-1,0,1,0,-1,1,1,-1],OCT=[0,2,4,6,1,3,5,7];
const at=(x,y)=>y*W+x, inb=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const abs=Math.abs, cheb=(a,b,c,d)=>Math.max(abs(a-c),abs(b-d)), d2=(a,b,c,d)=>(a-c)*(a-c)+(b-d)*(b-d);


const BIG=12,BODY=.4,BODY_OF=k=>ENEMIES[k].boss?1:k==='golem'||k==='nest'?.5:BODY,K2=Math.SQRT1_2;
const ux=f=>f<4?DX[f]:DX[f]*K2,uy=f=>f<4?DY[f]:DY[f]*K2;

const turn=(f,k)=>OCT.indexOf((OCT[f]+k)%8);
function inG(g,dx,dy,f,b=0){if(g.t==='m'){for(const k of g.ks)if(inG({t:'l',a:0,b:g.b,w:g.w},dx,dy,turn(f,k),b))return true;return false}const X=ux(f),Y=uy(f);let p=dx*X+dy*Y,q=-dx*Y+dy*X;p-=g.o||0;
 if(g.t==='c')return p*p+q*q<=(g.r+b)*(g.r+b)+1e-9;
 if(g.t==='s'){const d=p*p+q*q;if(d>(g.r+b)*(g.r+b)+1e-9)return false;if(p*Math.abs(p)>=g.h*Math.abs(g.h)*d-1e-9)return true;const sn=Math.sqrt(1-g.h*g.h),a=Math.abs(q),al=p*g.h+a*sn,pe=p*sn-a*g.h;return al>0&&pe*pe<=b*b}
 const e=p<g.a?g.a-p:p>g.b?p-g.b:0;return e*e+q*q<=(g.w+b)*(g.w+b)+1e-9}
const offs=(g,f=0,b=BODY)=>{const o=[];for(let y=-BIG;y<=BIG;y++)for(let x=-BIG;x<=BIG;x++)if((x||y)&&inG(g,x,y,f,b))o.push([x,y]);return o};
const cir=(r,o=0)=>({t:'c',r,o}),sec=(r,h)=>({t:'s',r,h}),lan=(a,b,w)=>({t:'l',a:-a,b,w}),ray=(ks,b)=>({t:'m',ks,b,w:.3});
const near8=(x,y)=>x*x+y*y<=2.25;

const WEAPONS={
 dagger:{n:'匕首',b:1,fit:'適合打頭目、血厚的怪',d:[2.8,6.4,6.8,7.2],k:'hit'},
 sword:{n:'劍',b:2,d:[2,4,6,10],k:'hit'},
 trail:{n:'火',b:2,d:[1,3,3.78,4.56],life:[4,5,6,6],k:'drop',g:'fire'},
 spear:{n:'槍',b:3,d:[2,9,15,27],k:'hit'},
 scythe:{n:'鐮刀',b:3,d:[2,4,6,12],k:'hit'},
 crossbow:{n:'弩',b:4,d:[2,7,9,14],k:'hit'},
 mine:{n:'地雷',b:4,d:[4,13,19,22],life:[20,20,20,20],k:'drop',g:'mine'},
 bolt:{n:'雷',b:4,d:[2,6,10,15],c:[2,3,4,5],k:'near',sh:[2,3,4,5].map(n=>'前半場最近 '+n+' 隻，牆、樹和石頭會擋住')},
 frost:{n:'冰',b:4,d:[1,3,13,20],z:2,k:'hit'},
 bombard:{n:'地',b:5,d:[5,14,25,40],k:'hit'},
 poison:{n:'毒瓶',b:5,d:[1,4,8,12],life:[3,4,5,5],k:'drop',g:'cloud'},
 hammer:{n:'錘',b:6,d:[4,11,19,29],k:'hit'},
 orb:{n:'魔彈',b:2,d:[1,1.25,1.5,1.75],c:[1,1,2,3],r:5,k:'near',sh:[1,1,2,3].map(n=>'不看方向，5 步內最近 '+n+' 隻，牆、樹和石頭會擋住')},
 cannon:{n:'風',b:7,d:[4,11,28,42],k:'hit'},
};
const GEOM={dagger:[sec(1.5,0.70711),sec(1.5,0.70711),sec(2,0.70711),sec(2,0.70711),sec(2,0.70711),sec(2,0.5)],sword:[sec(1.5,0),cir(1.5),cir(1.8),cir(2),cir(2),cir(2.5)],trail:[cir(0.5,-1),cir(0.7,-1),cir(0.7,-1),cir(1.1,-1),cir(1.1,-1),cir(1.7,-1)],spear:[lan(0,4,.3),lan(0,5.5,.3),lan(0,7,.3),lan(2,7,.3),lan(2,7,.3),lan(7,7,.3)],scythe:[cir(1.2),cir(1.8),cir(2.4),cir(3),cir(3),cir(3)],crossbow:[ray([2,6],6),ray([2,6],6),ray([1,2,6,7],6),ray([1,2,3,5,6,7],6),ray([1,2,3,5,6,7],6),ray([1,2,3,5,6,7],8)],mine:[cir(0.3,-1),cir(0.6,-1),cir(1,-1),cir(1,-1),cir(1,-1),cir(1,-1)],frost:[cir(2.5),cir(2.5),cir(2.5),cir(3.5),cir(3.5),cir(3.8)],bombard:[cir(1.2,3),cir(1.8,3),cir(2,3),cir(2.5,3),cir(2.5,3),cir(2.8,3)],poison:[cir(1.2,-2),cir(1.2,-2),cir(1.5,-2),cir(2,-2),cir(2,-2),cir(2,-2)],hammer:[cir(2),cir(2.5),cir(2.7),cir(3.5),cir(3.5),cir(3.8)],cannon:[sec(4,0.70711),sec(4.5,0.70711),sec(5,0.70711),sec(6,0.5),sec(6,0.5),sec(6.5,0.5)]};
const gTxt=(id,g)=>{const n=x=>Math.round(x*10)/10;return g.t==='c'?(g.o?(g.o>0?'前方 '+g.o+' 步處，':'身後 '+-g.o+' 步處，')+'半徑 '+n(g.r)+' 步':'身邊 '+n(g.r)+' 步內')+(id==='mine'?'放地雷，怪踩到就炸，旁邊一圈都受傷':WEAPONS[id].k==='drop'?'留在地上':''):g.t==='s'?(g.h>0?'前方扇形 ':'前方半圈 ')+n(g.r)+' 步'+(g.h>0?'（'+(g.h>.6?90:120)+' 度）':''):g.t==='m'?'往兩側射 '+g.ks.length+' 支箭，長 '+g.b+' 步':'前方 '+g.b+' 步'+(g.a<0?'、身後 '+-g.a+' 步':'')+'，寬 '+n(g.w*2)+' 步'};
for(const id in WEAPONS){const d=WEAPONS[id];for(const k of['c','life'])if(d[k])d[k]=[...d[k],d[k][3],d[k][3]];if(GEOM[id]){d.g6=GEOM[id];d.s=GEOM[id].map(g=>offs(g).map(([x,y])=>[-y,x]));d.sh=GEOM[id].map(g=>gTxt(id,g)+(d.z?'，凍 '+d.z+' 步':''))}}
WEAPONS.bolt.r=6;for(const[i,c]of[2,3,4,5,5,6].entries()){WEAPONS.bolt.c[i]=c;WEAPONS.bolt.sh[i]='前半邊 6 步內最近 '+c+' 隻，石頭和樹會擋住'}

for(const[id,d]of Object.entries({dagger:[4.5,10.2,10.9,11.5],spear:[5.2,23.4,39,70.2],sword:[1.8,3.6,5.4,9],trail:[.45,1.35,1.7,2.05],bombard:[3,8.4,15,24],hammer:[3.6,9.9,17.1,26.1],frost:[1.7,5.1,22.1,34],cannon:[3,8.25,21,31.5],bolt:[2.4,7.2,12,18],crossbow:[2,7,9,14]}))WEAPONS[id].d=d;
for(const[i,c]of[1,1,2,3,3,5].entries()){WEAPONS.orb.c[i]=c;WEAPONS.orb.sh[i]='不看方向，5 步內最近 '+c+' 隻，石頭和樹會擋住'}


const GAP=[6,12,3],ORB_AT=2;
for(const id in WEAPONS){const d=WEAPONS[id];d.b0=d.b;d.b=id==='orb'?GAP[2]:d.b0<=3?GAP[0]:GAP[1];const r=d.b/d.b0;d.stay=d.k==='drop'&&0?1:d.k==='drop'&&d.g!=='mine'?1:0;if(d.stay)d.life=d.life.map(n=>Math.round(n*r));if(d.z){const z=d.z;d.z=Math.round(z*r);d.sh=d.sh.map(t=>t.replace('凍 '+z+' 步','凍 '+d.z+' 步'))}}
{const d=WEAPONS.frost;d.sh=d.sh.map(t=>t.replace('凍 '+d.z+' 步','凍 8 步'));d.z=8}
const SPELLS=['frost','trail','bolt','cannon','bombard'];
const MOVES=['dagger','sword','trail','spear','frost','bolt','crossbow','bombard','hammer','cannon'];


const ROLE={dagger:{good:'boss',a:'貼著頭目打，最痛',b:'怪一多就打不完'},spear:{good:'boss',a:'隔幾步直線打頭目',b:'散開的怪、左右兩旁'},sword:{good:'near',a:'清掉貼在身邊的怪',b:'兩步外打不到'},trail:{good:'near',a:'邊走邊燒追在後面的',b:'前方打不到，頭目燒不著'},bombard:{good:'mob',a:'炸前面一大群',b:'身後和兩旁打不到'},hammer:{good:'mob',a:'被圍住時砸一整圈',b:'遠的打不到，出手慢'},frost:{good:'ctrl',a:'把身邊的怪凍住 8 步',b:'頭目凍不住'},cannon:{good:'ctrl',a:'把前面整排吹開',b:'兩旁打不到，頭目吹不動'},bolt:{good:'far',a:'先打前方遠處，打斷出手',b:'一次只中幾隻，身後打不到'},crossbow:{good:'far',a:'左右兩旁射得遠',b:'正前、正後打不到'}};
const GOOD_N={mob:'打一群',boss:'打頭目',ctrl:'保命',far:'遠距離',near:'貼身'},GOODS=Object.keys(GOOD_N);
const USE=Object.fromEntries(Object.entries({...ROLE,orb:{a:'自己找最近的打',b:'傷害低，有招出手就停'}}).map(([id,r])=>[id,'擅長：'+r.a+'；不擅長：'+r.b]));

const lackOf=ids=>GOODS.filter(g=>!ids.some(id=>ROLE[id]&&ROLE[id].good===g)),lackTxt=ids=>{const L=lackOf(ids).map(g=>GOOD_N[g]).join('、');return!ids.length?'選 '+KITMAX+' 招。五種長處蓋不滿，缺的靠走位。':ids.length<KITMAX?'你現在還缺：'+L+'。':'這趟沒有：'+L+'。靠走位補。'};
const ARMS=['dagger','sword','spear','crossbow','hammer'];
const ORB='orb';

const WHEN={bolt:0,frost:0,hammer:0,cannon:0,sword:1,spear:1,crossbow:1,bombard:1,dagger:2,trail:2},WHEN_N=['開場','第 1 章學招點','第 2 章學招點'];
const NOFIRST=MOVES.filter(id=>WHEN[id]>0),whenOf=at=>at==='start'?0:1+ +at.split('-')[0];
const KIND={dagger:'slash',sword:'slash',spear:'pierce',crossbow:'pierce',hammer:'smash'},KIND_N={slash:'斬',pierce:'刺',smash:'砸'};
const STATUS={pz:{n:'麻痺',by:'bolt',t:'正要出手的取消，下一次晚 1 步'},bn:{n:'灼燒',by:'trail',t:'每步扣血'},ic:{n:'結冰',by:'frost',t:'不能動'},ub:{n:'失衡',by:'cannon',t:'被吹開，撞到東西受傷'},ck:{n:'裂甲',by:'bombard',t:'每一招打它都多 30%'}};
const ST_OF={bolt:'pz',trail:'bn',frost:'ic',cannon:'ub',bombard:'ck'},ST_KEYS=['pz','bn','ic','ub','ck'];
const ST={steps:3,crack:1.3,burn:1,len:{}};
for(const id in ST_OF){const d=WEAPONS[id];ST.len[id]=d.stay?ST.steps:Math.round(ST.steps*d.b/d.b0)}
Object.assign(ST.len,{bolt:12,trail:6,frost:8,cannon:5,bombard:12});


const TYPES={
 soft:{n:'軟黏',weak:'frost',res:'cannon',k:['slime','splitter','frog']},
 fur:{n:'毛皮',weak:'trail',res:'frost',k:['wolf','boar']},
 light:{n:'輕小',weak:'cannon',res:'bombard',k:['bat','bomber']},
 shell:{n:'硬殼',weak:'bombard',res:'bolt',k:['golem','shield','archer']},
 robe:{n:'穿袍',weak:'bolt',res:'trail',k:['mage','shaman']},
};

const SPILL={frost:'旁邊的怪凍 1 步',trail:'火撲向旁邊的怪',bolt:'打斷旁邊的怪',cannon:'把旁邊的怪吹開 1 步',bombard:'裂開旁邊硬殼怪的殼'};
const isDrop=id=>WEAPONS[id].k==='drop';



const SLOT=['wp','hd','bd','gl','ft','rg'],SLOT_N={wp:'武器',hd:'頭盔',bd:'衣服',gl:'手套',ft:'鞋子',rg:'戒指'};
const GEAR={
 chainrod:{n:'引雷杖',slot:'wp',need:[['bolt']],lv:{bolt:1},v:[2,3,4],p:.6,t:'雷打完，再打全畫面最近的怪',m:'多 {v} 隻，傷害 60%，麻痺'},
 crossbolt:{n:'十字弩',slot:'wp',need:[['crossbow']],lv:{crossbow:1},v:[.5,.65,.8],t:'弩發動時，自己前後直線也中箭',m:'傷害 {%}'},
 emberrod:{n:'燼尾杖',slot:'wp',need:[['trail']],lv:{trail:1},v:[0,3,6],t:'火再往後 2 步，多鋪一次同樣的形狀',m:'火多燒 {v} 步'},
 frostmaul:{n:'震地錘',slot:'wp',need:[['hammer']],lv:{hammer:1},v:[.4,.55,.7],t:'錘砸到怪，離你最近那隻旁邊 1.5 步內的怪再受傷',m:'傷害 {%}'},
 siege:{n:'攻城炮',slot:'wp',need:[['bombard']],lv:{bombard:1},v:[.4,.55,.7],t:'地砸下後，身前 1.5 步那一圈再砸一次',m:'傷害 {%}'},
 twinorb:{n:'雙星杖',slot:'wp',need:[[ORB]],lv:{},v:[.4,.55,.7],k:2,t:'魔彈一次多打幾隻',m:'多 2 隻，傷害 {%}'},
 shadow:{n:'影刃',slot:'wp',need:[['dagger','sword']],lv:{},v:[.3,.4,.5],t:'離開一步時，那裡旁邊 1 步內的怪受傷，翻滾也算',m:'每隻受 {d} 傷害'},
 stormcrown:{n:'雷雨冠',slot:'hd',need:[['bolt']],lv:{bolt:2},v:[3,6,9],t:'麻痺留久一點',m:'多 {v} 步'},
 flamehorn:{n:'焰角盔',slot:'hd',need:[['trail']],lv:{trail:2},v:[2,4,6],t:'灼燒留久一點，多的幾步也扣血',m:'多 {v} 步'},
 frosthelm:{n:'霜岩盔',slot:'hd',need:[['frost']],lv:{frost:2},v:[1,1,2],t:'冰凍住怪久一點',m:'多凍 {v} 步'},
 siegehelm:{n:'攻城盔',slot:'hd',need:[['bombard','cannon']],lv:{bombard:2,cannon:2},v:[2,4,6],w:[1,1,2],t:'裂甲留久一點，風吹得更遠',m:'裂甲多 {v} 步，吹退多 {w} 步'},
 starcrown:{n:'星眼冠',slot:'hd',need:[[ORB]],lv:{[ORB]:2},v:[6,7,8],t:'魔彈打得更遠',m:'{v} 步內'},
 stillrobe:{n:'站樁袍',slot:'bd',need:[],lv:{},v:[.5,.65,.8],t:'原地等一步，12 步內下一招放兩次；12 步一次',m:'第二次傷害 {%}'},
 thornmail:{n:'反震甲',slot:'bd',need:[],lv:{},v:[2,2.5,3],t:'被怪碰到或射到，身邊 1 步內的怪受傷，每步 1 次',m:'每隻受 {d} 傷害'},
 shadowcloak:{n:'影披風',slot:'bd',need:[],lv:{},v:[1,2,3],t:'翻滾落地，旁邊 1 步內的怪停住，頭目除外',m:'停 {v} 步'},
 conductor:{n:'導電手套',slot:'gl',need:[['bolt','spear','crossbow']],lv:{},v:[1,2,3],p:.4,r:3,t:'雷、槍、弩打中後，電跳到 3 步內的怪；雷的電會麻痺',m:'跳 {v} 隻，傷害 40%'},
 emberheart:{n:'燃心手套',slot:'gl',need:[['trail']],lv:{},v:[.4,.55,.7],t:'鋪火時，外面多半步寬的一圈火',m:'那圈傷害 {%}'},
 iceshard:{n:'冰裂手套',slot:'gl',need:[['frost']],lv:{},v:[.4,.55,.7],t:'凍住的怪死掉會碎開，誰打死都算，1.5 步內受傷並凍住',m:'每隻受 {d} 傷害，凍 2 步'},
 magnet:{n:'聚石手套',slot:'gl',need:[['bombard']],lv:{},v:[1,2,3],t:'地砸下前，把外面的怪往中間拉 1 步；頭目、大隻的拉不動',m:'{v} 步內'},
 ricochet:{n:'彈射手套',slot:'gl',need:[[ORB]],lv:{},v:[1,2,3],p:.5,r:3,t:'魔彈打中後，再彈到 3 步內的怪',m:'彈 {v} 隻，傷害 50%'},
 chainblade:{n:'連斬手套',slot:'gl',need:[['dagger','sword']],lv:{},v:[.4,.55,.7],t:'匕首或劍打死怪，馬上再揮一次，每步 1 次',m:'傷害 {%}'},
 firestep:{n:'火行靴',slot:'ft',need:[['trail']],lv:{},v:[3,4,5],t:'走一步，離開的那步留火',m:'燒 {v} 步'},
 swiftboot:{n:'疾風靴',slot:'ft',need:[],lv:{},v:[8,7,6],t:'翻滾更快好',m:'每 {v} 步一次'},
 charge:{n:'衝鋒靴',slot:'ft',need:[],lv:{},v:[.3,.45,.6],k:3,t:'同方向連走 3 步，下一串招更痛（沒帶招就給魔彈）',m:'傷害 +{%}'},
 rootboot:{n:'穩根靴',slot:'ft',need:[],lv:{},v:[.6,.5,.4],t:'原地等的那一步，貼身被打扣得少，紅色範圍照扣；連續等第 2 步起無效',m:'只扣 {%}'},
 quickbolt:{n:'急電戒',slot:'rg',need:[['bolt','spear','crossbow']],lv:{bolt:[0,1,2],spear:[0,1,2],crossbow:[0,1,2]},v:[0,1,2],cd:{bolt:3,crossbow:3,spear:2},t:'雷、槍、弩更快放',m:'雷、弩少等 3 步，槍少等 2 步，各多 {v} 級'},
 heavyring:{n:'重擊戒',slot:'rg',need:[['hammer','bombard','cannon']],lv:{hammer:[0,1,2],bombard:[0,1,2],cannon:[0,1,2]},v:[0,1,2],cd:{hammer:2,bombard:2,cannon:2},t:'錘、地、風更快放',m:'少等 2 步，各多 {v} 級'},
 greed:{n:'貪心戒',slot:'rg',need:[],lv:{},v:[.25,.35,.5],t:'掉暗金裝時，可能多掉 1 件',m:'機會 {%}'},
 orbring:{n:'連星戒',slot:'rg',need:[[ORB]],lv:{},v:[12,6,3],t:'魔彈在原本不發的那一步多發一次',m:'每 {v} 步多一次'},
 pyrering:{n:'引火戒',slot:'rg',need:[['trail','dagger','sword']],lv:{},v:[1,2,3],p:.3,r:3,t:'火、匕首、劍打死怪，火跳到 3 步內的怪，每步 1 次',m:'跳 {v} 隻，每隻受那一下的 30%，灼燒'},
};

const BUILDS=[
 {k:'bolt',n:'連鎖雷',on:{wp:['chainrod','crossbolt'],hd:['stormcrown'],bd:['thornmail'],gl:['conductor'],ft:['charge'],rg:['quickbolt']},kit:['bolt','crossbow','spear']},
 {k:'fire',n:'火路刀',on:{wp:['emberrod'],hd:['flamehorn'],bd:['thornmail'],gl:['emberheart'],ft:['firestep'],rg:['pyrering']},kit:['trail','dagger','sword']},
 {k:'ice',n:'冰與錘',on:{wp:['frostmaul'],hd:['frosthelm'],bd:['stillrobe'],gl:['iceshard'],ft:['rootboot'],rg:['heavyring']},kit:['frost','hammer']},
 {k:'siege',n:'重炮',on:{wp:['siege'],hd:['siegehelm'],bd:['stillrobe'],gl:['magnet'],ft:['rootboot'],rg:['heavyring']},kit:['bombard','cannon']},
 {k:'orb',n:'魔彈雨',on:{wp:['twinorb'],hd:['starcrown'],bd:['thornmail'],gl:['ricochet'],ft:['charge'],rg:['orbring']},kit:[]},
 {k:'shadow',n:'影步',on:{wp:['shadow'],hd:['starcrown'],bd:['shadowcloak'],gl:['chainblade'],ft:['swiftboot'],rg:['pyrering']},kit:['dagger','sword']},
];
const noGear=()=>({wp:null,hd:null,bd:null,gl:null,ft:null,rg:null}),noWait=()=>({wp:0,hd:0,bd:0,gl:0,ft:0,rg:0});
const CHK={on:0,max:0};
const needOk=(P,id)=>GEAR[id].need.every(q=>q.some(m=>m===ORB?P.orb:P.kit.includes(m)));
function has(s,id){const G=GEAR[id],P=s.P;return G&&P.on[G.slot]===id&&s.step>=s.gat[G.slot]&&needOk(P,id)?P.bag[id]||0:0}

function gearSum(s){const lv={};for(const k of SLOT){const id=s.P.on[k],n=id?has(s,id):0;if(n)for(const m in GEAR[id].lv){const x=GEAR[id].lv[m];lv[m]=(lv[m]||0)+(x.length?x[n-1]:x)}}return{lv}}

function rate(M,g,spells,gw=1,c=null){const dm=M.atk*gw*TUNE.U,W2=spells.map(p=>({id:p.id,lv:p.lv+(g.lv[p.id]||0)})),q={dm,M},dmg={},part={};let total=0,fire=0;
 for(const w of W2){const d=WEAPONS[w.id],l=shOf(w)-1,n=dmg[w.id]=fireDmg(q,w,0);total+=n;fire+=part[w.id]=n*Math.pow(d.k==='near'?d.c[l]:Math.min(40,d.s[l].length),.6)*(d.k==='drop'?Math.min(3,d.life[l]*d.b0/d.b/2):1)/(d.stay?d.b0:w.id===ORB?d.b/(1+orbMore(c)):c?beatOf(c,w.id):d.b)}
 return{M,atk:1,ghp:1,dm,mhp:R(HP0*TUNE.U*M.hp*gw),weapons:W2,dmg,part,total:Math.min(MAXN,total),fire}}
const statsOf=s=>rate(s.M,gearSum(s),s.spells,growOf(s.lv),s);

const only=(s,on,P=s.P)=>({...s,P:{...P,on:{...noGear(),...on}},step:0,gat:noWait()});
function worthOf(s,on){const q=only(s,on),r=rate(s.M,gearSum(q),s.spells,growOf(s.lv),q),sh=(...m)=>m.reduce((n,id)=>n+(r.part[id]||0),0)/(r.fire||1),cnt=id=>{const w=r.weapons.find(w=>w.id===id),d=WEAPONS[id];return w?d.k==='near'?d.c[shOf(w)-1]:d.s[shOf(w)-1].length:1};
 let x=r.fire*r.mhp;for(const k of SLOT){const id=q.P.on[k],n=id?has(q,id):0;if(n){const G=GEAR[id],v=G.v[n-1];x*=WORTH[id]?WORTH[id](v,sh,cnt,G):1}}return x}

const WORTH={chainrod:(v,sh,c,G)=>1+v*G.p/c('bolt')*sh('bolt'),crossbolt:(v,sh,c)=>1+v*Math.min(1,W/c('crossbow')*2)*sh('crossbow'),siege:(v,sh)=>1+v*sh('bombard'),emberrod:(v,sh)=>1+sh('trail'),emberheart:(v,sh)=>1+v*sh('trail'),ricochet:(v,sh,c,G)=>1+v*G.p*sh(ORB),twinorb:(v,sh,c,G)=>1+v*G.k/c(ORB)*sh(ORB),
 frostmaul:(v,sh)=>1+v*sh('hammer'),iceshard:(v,sh)=>1+v*.5*sh('frost'),conductor:(v,sh,c,G)=>1+v*G.p*.5*sh('bolt','spear','crossbow'),pyrering:(v,sh,c,G)=>1+v*G.p*.5*sh('trail','dagger','sword'),
 stillrobe:()=>1.15,thornmail:()=>1.1,shadowcloak:()=>1.08,swiftboot:()=>1.05,charge:()=>1.12,rootboot:()=>1.05,shadow:()=>1.1,chainblade:()=>1.08,magnet:()=>1.08,
 stormcrown:v=>1.03**(v/3),flamehorn:v=>1.03**(v/2),frosthelm:v=>1.03**v,siegehelm:v=>1.03**(v/2),starcrown:v=>1.03**(v-5)};

function refit(s){s.M=mulOf(s.P.art,s.got);const q=statsOf(s),o=s.mhp;s.dm=q.dm;s.weapons=q.weapons;s.mhp=q.mhp;if(s.hp>0&&o!==q.mhp)s.hp=Math.max(1,Math.min(q.mhp,Math.floor(s.hp/o*q.mhp)))}

function gearWhy(s,a){const P=s.P;if(a.t==='off')return SLOT.includes(a.k)&&P.on[a.k]?null:'none';return!GEAR[a.id]||!P.bag[a.id]?'none':P.on[GEAR[a.id].slot]===a.id?'on':null}
function gearDo(s,a,ev){const off=a.t==='off',k=off?a.k:GEAR[a.id].slot,now=s.t===0;s.P={...s.P,on:{...s.P.on,[k]:off?null:a.id}};s.gat={...s.gat,[k]:off||now?0:s.step+TUNE.gon};if(k==='ft')setG(s,{run:0,chg:0,cT:-1});if(k==='bd')setG(s,{dbl:0});refit(s);if(!off&&now&&ev)ev.push({e:'gearOn',k,id:a.id})}
const setG=(s,o)=>{s.g={...s.g,...o}};
const rollOf=s=>{const v=has(s,'swiftboot');return v?GEAR.swiftboot.v[v-1]:ROLL};

function giveGear(s,id,star,ev,src='kill',x=s.x,y=s.y){const P=s.P,was=P.bag[id]||0,up=star>was;s.P=up?{...P,bag:{...P.bag,[id]:star}}:{...P,pity:P.pity+TUNE.gpd};if(up){s.found++;if(P.on[GEAR[id].slot]===id)refit(s)}ev&&ev.push({e:'gear',id,star,was,src,x,y});return up}

function gearPick(s,boss){const o=[];for(const id in GEAR){const G=GEAR[id];let w=!G.need.length?TUNE.gwt[1]:needOk(s.P,id)?TUNE.gwt[0]:G.need.every(q=>q.some(m=>m===ORB?s.P.orb:s.P.moves.includes(m)))?TUNE.gwt[2]:0;if(boss&&(G.slot==='wp'||G.slot==='hd'||G.slot==='gl'))w*=TUNE.gbx;if(w)o.push([id,w])}return pickW(s,o)}


const aside=(s,salt,f)=>{const keep=s.rng;s.rng=(Math.imul(keep^0x5bd1e995,0x9e3779b1)^Math.imul(salt*977+s.step*31+7,0x85ebca6b))|0;try{return f()}finally{s.rng=keep}};
function rollGear(cx,src,x,y){const{s,ev}=cx;if(s.ghost)return;aside(s,at(x,y)+500,()=>rollGear1(cx,src,x,y))}
function rollGear1(cx,src,x,y){const{s,ev}=cx;const one=from=>{let id=gearPick(s,src==='boss');if(s.P.bag[id])id=gearPick(s,src==='boss');const T=TUNE.gst[src][Math.min(s.L,1)];let r=RL.int(s,100),star=0;while(r>=T[star])r-=T[star++];giveGear(s,id,star+1,ev,from,x,y)};
 const g=has(s,'greed');one(src);if(g&&RL.int(s,1000)<GEAR.greed.v[g-1]*1000)one('more')}

function eliteGear(cx,e){const{s}=cx,c=Math.max(0,TUNE.cm.indexOf(e.cm)),hit=aside(s,e.i,()=>RL.int(s,10000))<TUNE.gdr[c]*10000,must=s.P.pity+1>=TUNE.gpt;s.P={...s.P,pity:hit||must?0:s.P.pity+1};if(hit||must)rollGear(cx,'kill',e.x,e.y)}

const GEO=['chainrod','crossbolt','emberrod','emberheart','siege','twinorb'];
function shapeAt(id,l,x,y,f){const d=WEAPONS[id],c=[];for(const[a,b]of offs(d.g6[l-1],f))if(inb(x+a,y+b))c.push(at(x+a,y+b));return c}
const ring8=(x,y)=>{const c=[];for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if((i!==x||j!==y)&&inb(i,j))c.push(at(i,j));return c};

function closest(s,x,y,n,no,r,f){const o=s.en.filter(e=>e.hp>0&&!no.has(e)&&(!r||d2(e.x,e.y,x,y)<=(r+BODY)*(r+BODY)&&!blocked(s.rocks,x,y,e.x,e.y))&&(!f||f(e)));o.sort((p,q)=>d2(p.x,p.y,x,y)-d2(q.x,q.y,x,y)||p.i-q.i);return o.slice(0,n)}
function gearCells(s,w,x=s.x,y=s.y,f=s.f){const on=s.P.on,o=[],id=w.id;if(!on.wp&&!on.gl)return o;const l=shOf(w),v=has2(s,on.wp),g=has2(s,on.gl);
 if(id==='bolt'&&v&&on.wp==='chainrod'){const no=new Set(nearTargets(s,w,x,y,f));o.push({id:'chainrod',c:closest(s,x,y,GEAR.chainrod.v[v-1],no).map(e=>at(e.x,e.y))})}
 else if(id===ORB&&v&&on.wp==='twinorb'){const no=new Set(nearTargets(s,w,x,y,f));o.push({id:'twinorb',c:nearTargets(s,w,x,y,f,GEAR.twinorb.k).filter(e=>!no.has(e)).map(e=>at(e.x,e.y))})}
 else if(id==='crossbow'&&v&&on.wp==='crossbolt'){const a=cellsOf(id,l,x,y,f),c=[];for(const[p,q]of offs(ray([0,4],WEAPONS.crossbow.g6[l-1].b),f)){const i=x+p,j=y+q;if(inb(i,j)&&!a.includes(at(i,j))&&!blocked(s.rocks,x,y,i,j))c.push(at(i,j))}o.push({id:'crossbolt',c})}
 else if(id==='bombard'&&v&&on.wp==='siege')o.push({id:'siege',c:offs(cir(1.5,1.5),f).filter(([p,q])=>inb(x+p,y+q)).map(([p,q])=>at(x+p,y+q))});
 else if(id==='trail'){let a=cellsOf(id,l,x,y,f);if(v&&on.wp==='emberrod'){const c=shapeAt(id,l,x-2*DX[f],y-2*DY[f],f).filter(c=>!a.includes(c)&&!s.rocks.includes(c));o.push({id:'emberrod',c});a=[...a,...c]}
  if(g&&on.gl==='emberheart'){const c=new Set(),g0=WEAPONS.trail.g6[l-1],O=offs({...g0,r:g0.r+.5},f);for(const[m,n]of v&&on.wp==='emberrod'?[[x,y],[x-2*DX[f],y-2*DY[f]]]:[[x,y]])for(const[p,q]of O){const i=m+p,j=n+q,k=inb(i,j)?at(i,j):-1;if(k>=0&&!a.includes(k)&&!s.rocks.includes(k))c.add(k)}o.push({id:'emberheart',c:[...c]})}}
 return o.filter(q=>q.c.length)}
const has2=(s,id)=>id?has(s,id):0;

const fakeOf=(P,s)=>({M:mulOf(P.art,s&&!s.end?s.got:null),spells:s?s.spells:fresh(P),lv:s?s.lv:1,step:s?s.step:0,gat:s?s.gat:noWait(),P}),idN=m=>WEAPONS[m].n;

const gearDmg=(s,id,star,by)=>{const v=GEAR[id].v[star-1],u=m=>unitDmg(s,weaponOf(s,m)),cut=by||(s.P.kit.includes('dagger')||!s.P.kit.includes('sword')?'dagger':'sword');
 return R(id==='shadow'?u(cut)*v:id==='iceshard'?u('frost')*v:id==='thornmail'?u(ORB)*v:u('trail')*gapOf(weaponOf(s,cut))*GEAR[id].p)};
const gearText=(id,star,s)=>{const v=GEAR[id].v[star-1],m=GEAR[id].m;return(v?m:m.split('，').filter(x=>!x.includes('{v}')).join('，')).replace('{v}',v).replace('{w}',()=>GEAR[id].w[star-1]).replace('{%}',Math.round(v*100)+'%').replace('{d}',()=>{if(!s)return'一些';return fmt(gearDmg(s,id,star))})};
const ownPlus=q=>{const g=gearSum(q).lv,o={};for(const p of q.spells)o[p.id]={own:p.lv,plus:g[p.id]||0};return o};

function gearK(s){const on=noGear();let n=0;for(const k of SLOT)if(s.P.on[k]&&s.gat[k]<=s.step){on[k]=s.P.on[k];n=1}if(!n)return 1;const a=worthOf(s,on),b=worthOf(s,noGear());return a>0&&b>0?Math.round(a/b*1e6)/1e6:1}

const mulAll=s=>{const M=mulOf(s.P.art,s.got);return{atk:M.atk*gearK(s),hp:M.hp}};
function gearView(P,s){const q=fakeOf(P,s),on={},bag=[];for(const k of SLOT){const id=P.on[k];on[k]=id?{id,left:Math.max(0,q.gat[k]-q.step)}:null}
 for(const id in GEAR){const star=P.bag[id];if(!star)continue;const G=GEAR[id],lv={},miss=G.need.filter(a=>!a.some(m=>m===ORB?P.orb:P.kit.includes(m))).map(a=>a.map(idN).join('或'));for(const m in G.lv){const x=G.lv[m],n=x.length?x[star-1]:x;if(n)lv[m]=n}
  let c0=null,c1=null;const mv={crossbolt:'crossbow',emberrod:'trail',emberheart:'trail',siege:'bombard'}[id];if(mv){const z={...only(q,{[G.slot]:id},{...P,kit:[mv]}),x:5,y:6,f:0,rocks:[],en:[]},w={id:mv,lv:mvLv(P,s&&!s.end?s.got:null,mv)};c0=cellsOf(mv,shOf(w),5,6,0);const w1={id:mv,lv:w.lv+(lv[mv]||0)};c1=[...new Set([...cellsOf(mv,shOf(w1),5,6,0),...gearCells(z,w1).flatMap(a=>a.c)])]}
  bag.push({id,n:G.n,k:G.slot,star,t:G.t,num:gearText(id,star,s&&!s.end?s:null),lv,need:G.need.map(a=>a.slice()),miss,ok:miss.length?0:1,c0,c1})}
 return{on,bag,mv:ownPlus(q),left:Object.keys(GEAR).length-bag.length}}

function gearTry(P,s,id){const why=gearWhy({P},{t:'wear',id});if(why==='none')return{mv:{},dmg:{},why};const q=fakeOf(P,s),a=only(q,P.on),b=only(q,{...P.on,[GEAR[id].slot]:id}),r=z=>rate(q.M,gearSum(z),q.spells,growOf(q.lv),z).dmg,x=r(a),y=r(b),dmg={};for(const m in y)dmg[m]=Math.round(y[m]/x[m]*100)/100;return{mv:ownPlus(b),dmg,why}}

const ADDS={hp:[100,.1],atk:[100,.1],xp:[40,.025],dr:[40,.0125],df:[10,.015],hk:[10,.0003],st:[10,.02],rv:[10,.03]},ARTLIM={xp:3,dr:3,df:.6,hk:.009,st:.2,rv:.3};
const ART=[
 {hp:'史萊姆之心',atk:'蝙蝠利牙',orb:'泥怪魔珠',dagger:'盾兵短刃',sword:'盾兵劍柄',hammer:'盾兵錘頭',bombard:'盾兵碎石',trail:'跳蛙火囊',frost:'跳蛙冰囊',cannon:'跳蛙風囊',spear:'弓手槍尖',crossbow:'弓手弩機',bolt:'弓手雷箭',xp:'蝙蝠之眼',dr:'弓手錢袋',st:'停擺指針',rv:'逆行齒輪'},
 {hp:'巨蛙之心',atk:'狼王利爪',orb:'沼泥魔珠',dagger:'狼牙匕',sword:'狼骨劍',trail:'狼火',frost:'寒蛙囊',cannon:'風蛙囊',spear:'骨槍尖',crossbow:'骨弩機',bolt:'骨雷箭',hammer:'雙頭錘',bombard:'雙頭岩',xp:'雙頭之眼',dr:'骨弓錢袋',df:'鐵盾殘片',hk:'吸血蝠牙'},
].map(o=>{for(const id in o){const[max,add]=ADDS[id]||[50,.02];o[id]={n:o[id],max,add}}return o});

const ARTRAW=[
 {slime:{atk:45,hp:30,orb:25},bat:{atk:60,xp:40},frog:{hp:40,frost:20,cannon:20,trail:20},shield:{hp:40,sword:15,dagger:15,hammer:15,bombard:15},archer:{atk:40,dr:30,spear:10,crossbow:10,bolt:10}},
 {slime:{atk:35,hp:40,orb:25},bat:{atk:60,xp:40},frog:{hp:50,frost:25,cannon:25},shield:{hp:70,atk:30},archer:{dr:40,spear:20,crossbow:20,bolt:20},wolf:{atk:45,dagger:15,sword:20,trail:20},splitter:{xp:40,hammer:30,bombard:30}}];
const isMv=id=>id in WEAPONS;
const ARTDROP=ARTRAW.map(T=>{const o={};for(const k in T){const q=o[k]={},m=Object.keys(T[k]).filter(isMv),sum=m.reduce((n,id)=>n+T[k][id],0);for(const id in T[k])if(!isMv(id))q[id]=T[k][id];Object.defineProperty(q,'mv',{enumerable:true,get:()=>TUNE.mv===null?sum||TUNE.mv0:TUNE.mv});q.fav=m}return o});

const r6=x=>Math.round(x*1e6)/1e6;
const nIn=(a,L,id)=>a&&a[L]&&a[L][id]||0,artN=(P,got,L,id)=>nIn(P.art,L,id)+nIn(got,L,id);
function mulOf(art,got){const M={atk:1,hp:1,w:{},xp:0,dr:0,df:0,hk:0,st:0,rv:0};for(let L=0;L<LEVELS;L++)for(const id in ART[L]){const v=(nIn(art,L,id)+nIn(got,L,id))*ART[L][id].add;if(!v)continue;if(id in ARTLIM)M[id]+=v;else if(isMv(id))M.w[id]=r6((M.w[id]||1)*(1+v));else M[id]=r6(M[id]*(1+v))}
 for(const k in ARTLIM)M[k]=Math.min(ARTLIM[k],r6(M[k]));return M}

const LVN=[5,30,80],lvBy=n=>1+LVN.filter(k=>n>=k).length;
const mvN=(P,got,id)=>{let n=0;for(let L=0;L<LEVELS;L++)n+=artN(P,got,L,id);return n};
const mvLv=(P,got,id)=>Math.max(P.mlv[id]||1,lvBy(mvN(P,got,id)));
const mvNext=(P,got,id)=>{const l=mvLv(P,got,id);return l>LVN.length?null:LVN[l-1]-mvN(P,got,id)};
const gotN=s=>{let n=0;for(const o of s.got)for(const id in o)n+=o[id];return n};

const roomOf=(s,L,id)=>ART[L][id].max-artN(s.P,s.got,L,id);
const lootIds=(s,L)=>Object.keys(ART[L]).filter(id=>(!isMv(id)||id===ORB||s.P.kit.includes(id))&&roomOf(s,L,id)>0);
function pickW(s,o){let n=0;for(const q of o)n+=q[1];if(!n)return null;let r=RL.int(s,n);for(const q of o)if((r-=q[1])<0)return q[0]}
const anyArt=(s,L)=>pickW(s,lootIds(s,L).filter(id=>!LEG.includes(id)).map(id=>[id,roomOf(s,L,id)]));

const LEG=['st','rv','df','hk'],TIER_N=['普通','稀有','傳說'],LEGP={foe:40,el:80,nest:80,hard:40,chest:40,boss:40},tierOf=id=>LEG.includes(id)?2:['hp','atk','xp','dr'].includes(id)?1:0;
const legArt=(s,L)=>pickW(s,lootIds(s,L).filter(id=>LEG.includes(id)).map(id=>[id,roomOf(s,L,id)])),tierPick=(s,L,pm,f)=>{const hit=RL.int(s,1000)<pm;return hit&&legArt(s,L)||f()||legArt(s,L)};
const dfOf=s=>s.hp*2<s.mhp?s.M.df:0;

function foeArt(s,L,k){const D=ARTDROP[L][k],ids=lootIds(s,L);if(!D)return anyArt(s,L);const mv=ids.filter(isMv),o=Object.keys(D).filter(id=>ids.includes(id)).map(id=>[id,D[id]]);if(mv.length)o.push(['mv',D.mv]);
 const id=pickW(s,o);return!id?anyArt(s,L):id==='mv'?pickW(s,mv.map(q=>[q,D.fav.includes(q)?TUNE.fav:1])):id}
const howMany=(s,x)=>{x=Math.round(x*1000);return Math.floor(x/1000)+(RL.int(s,1000)<x%1000?1:0)};

function give(cx,L,n,pick,x,y,src){const{s,ev}=cx,o={};let k=0;for(;k<n;k++){const id=pick();if(!id)break;s.got[L][id]=(s.got[L][id]||0)+1;o[id]=(o[id]||0)+1;if(roomOf(s,L,id)<=0)cx.full.push({e:'artFull',L,id})}
 if(ev)for(const id in o)ev.push({e:'art',L,id,n:o[id],have:artN(s.P,s.got,L,id),max:ART[L][id].max,x,y,src,tier:tierOf(id)});return k}

function gained(cx){const{s,ev}=cx;let ml=null;for(const p of s.spells){const to=mvLv(s.P,s.got,p.id);if(to>p.lv){ev&&ev.push({e:'mup',id:p.id,from:p.lv,to,n:mvN(s.P,s.got,p.id)});p.lv=to;(ml||(ml={...s.P.mlv}))[p.id]=to}}if(ml)s.P={...s.P,mlv:ml};refit(s);
 if(cx.full.length){if(ev){ev.push(...cx.full);for(const L of new Set(cx.full.map(q=>q.L)))if(!lootIds(s,L).length)ev.push({e:'artAll',L})}cx.full=[]}}


function drop(cx){const{s,ev}=cx,D=cx.dead.filter(e=>e.g);if(s.ghost||!D.length)return;const L=s.L,dr=1+s.M.dr;s.got=s.got.map(o=>({...o}));
 for(const e of D){if(e.k==='nest'){give(cx,L,howMany(s,TUNE.gn*dr),()=>tierPick(s,L,LEGP.nest,()=>anyArt(s,L)),e.x,e.y,'gate');continue}const n=howMany(s,TUNE.ad*(STAGES[L].form?TUNE.fa:1)*ENEMIES[e.k].x*(1+TUNE.ar*zoneRow(s,e.g-1))*(e.el?TUNE.ae:1)*dr*(e.cm||1));give(cx,L,n,()=>tierPick(s,L,e.el?LEGP.el:LEGP.foe,()=>foeArt(s,L,e.k)),e.x,e.y,'kill')}
 for(const g of new Set(D.map(e=>e.g))){const z=g-1,row=zoneRow(s,z),lv=s.zc[z]===null&&z!==s.map.boss&&!s.map.lock?lvOf(s,row):s.zc[z],key=L+'-'+row;if(!lv||s.P.first.includes(key)||s.en.some(e=>e.g===g)||s.far&&s.far.en.some(a=>a.some(e=>e.g===g))||!lootIds(s,L).length)continue;
  s.P={...s.P,first:[...s.P.first,key]};const q=D.filter(e=>e.g===g).pop(),h={e:'hard',L,row,lv,n:0};ev&&ev.push(h);h.n=give(cx,L,TUNE.ah,()=>tierPick(s,L,LEGP.hard,()=>anyArt(s,L)),q.x,q.y,'hard')}
 gained(cx);for(const e of D)if(e.el)eliteGear(cx,e)}
function bossArt(cx,x,y){const{s}=cx,L=s.L;if(s.ghost)return;s.got=s.got.map(o=>({...o}));let k=0;give(cx,L,howMany(s,TUNE.ab*(1+s.M.dr)),()=>k++?tierPick(s,L,LEGP.boss,()=>anyArt(s,L)):legArt(s,L)||anyArt(s,L),x,y,'boss');gained(cx);rollGear(cx,'boss',x,y)}

const dropMul=s=>s.boss||s.map.lock?1:TUNE.cm[lvOf(s,rowOf(s,s.y))];
function hardRows(s){const o=[],left=leftOf(s);for(let r=0;r<ROWS-1;r++)if(!s.P.first.includes(s.L+'-'+r)&&lvOf(s,r)>0&&left.some((n,z)=>n!==0&&zoneRow(s,z)===r))o.push(r);return o}

function artView(P,s,L){const got=s&&!s.end?s.got:null;let have=0,cap=0;const rows=Object.keys(ART[L]).map(id=>{const A=ART[L][id],m=isMv(id),old=nIn(P.art,L,id),g=nIn(got,L,id),n=old+g,locked=m&&id!==ORB&&!P.moves.includes(id)?1:0;if(!locked){have+=n;cap+=A.max}
  return{id,tier:tierOf(id),name:A.n,from:Object.keys(ARTRAW[L]).filter(k=>ARTRAW[L][k][id]),max:A.max,old,got:g,n,add:A.add,total:r6(n*A.add),full:n>=A.max?1:0,locked,lv:m?mvLv(P,got,id):null,next:m?mvNext(P,got,id):null,kit:m?(id===ORB||P.kit.includes(id)?1:0):null}});
 return{have,cap,pct:Math.floor(have/cap*100),rows}}
const ENEMIES={
 slime:{n:'泥怪',hp:2,d:1,x:1,t:'每步靠近 1 步，貼到就打'},
 bat:{n:'蝙蝠',hp:1,d:1,x:1,t:'每 2 步飛 2 步，貼到就咬'},
 wolf:{n:'狼',hp:2,d:1,x:1,t:'每步跑 2 步，2 步內就咬得到'},
 archer:{n:'骷髏弓手',hp:2,d:1,x:2,t:'7 步內看得到就瞄準，1～4 步後射一條直線'},
 bomber:{n:'炸彈怪',hp:2,d:2,x:2,t:'靠近後 2～4 步爆炸（半徑 1.5 步）；先打死牠只炸別的怪'},
 splitter:{n:'雙頭泥怪',hp:4,d:1,x:2,t:'打死裂成 2 隻泥怪'},
 golem:{n:'石像兵',hp:9,d:2,x:3,t:'每 2 步走 1 步，很硬，會擋路'},
 boar:{n:'野豬',hp:4,d:2,x:2,t:'同一邊就蓄力，1～4 步後衝過整條線'},
 mage:{n:'火法師',hp:3,d:2,x:3,t:'在你腳下畫圈，2～4 步後燒一圈（半徑 1.5 步）'},
 shaman:{n:'巫醫',hp:3,d:1,x:3,t:'每 3 步幫附近的怪補血'},
 frog:{n:'跳蛙',hp:3,d:1,x:2,t:'每 3 步跳一次，先標落點，最遠 2 步；你躲開，牠就發呆 1 步'},
 shield:{n:'盾兵',hp:3,d:2,x:2,t:'正面擋住，幾乎打不動；繞到側面或背後打。走路時才轉向'},
 nest:{n:'怪巢',hp:10,d:0,x:6,fix:1,t:'每 4 步生 2 隻怪，打掉會掉神器'},
 horn:{n:'召兵號角',hp:14,d:0,x:6,fix:1,t:'不會動。毀掉它，骨弩將軍這趟就叫不來弓手，還給 1 件傳說神器'},

 mudking:{n:'泥王',hp:160,d:2,x:12,boss:1,t:'拍地打身邊 2.5 步；召喚泥怪'},
 marshal:{n:'骨弩將軍',hp:160,d:2,x:12,boss:1,t:'朝你射一條直線；召喚弓手'},
 tusk:{n:'獠牙巨豬',hp:1250,d:3,x:12,boss:1,t:'衝撞 3 步寬的整條路'},
 pyre:{n:'焚火巫后',hp:1800,d:3,x:12,boss:1,t:'同時燒你腳下和你前方兩塊 3×3'},
 bell:{n:'午夜鐘魔',hp:7700,d:3,x:12,boss:1,t:'敲鐘震一半的步子（棋盤狀）；放震波；召喚狼'},
};
for(const y in TYPES)for(const k of TYPES[y].k)ENEMIES[k].ty=y;
const typeOf=k=>ENEMIES[k].ty?TYPES[ENEMIES[k].ty]:null;
const nameOf=k=>k==='night'?'漫長的夜':ENEMIES[k].n;

const STAGES=[
 {n:'村口',add:1,r0:45,r1:90,mix:[['slime',10,0],['bat',4,8],['frog',4,14],['shield',3,32],['archer',3,44]],first:[['bat',8],['frog',14],['shield',32],['archer',44]],end:'boss',boss:['mudking'],form:1,more:['bomber','shaman','nest']},
 {n:'枯樹林',add:2,r0:75,r1:135,mix:[['slime',10,0],['bat',4,0],['wolf',4,10],['archer',3,15],['frog',3,0],['shield',3,20],['splitter',2,30]],end:'boss',boss:['marshal']},
];
const BOOM=4;
const CALM={k:'slime',w:4,q:.7};


const cache=new Map();
function cellsOf(id,lv,x,y,f){const key=id+lv+'|'+f;let o=cache.get(key);if(!o){const d=WEAPONS[id];o=offs(d.g6[lv-1],f);cache.set(key,o)}const c=[];for(const[a,b]of o)if(inb(x+a,y+b))c.push(at(x+a,y+b));return c}

const shOf=w=>Math.min(MAXSH,w.sh||w.lv), dlOf=w=>w.dl||w.lv;
const geomOf=(s,w,f=s.f)=>{const g=WEAPONS[w.id].g6,q=g&&g[shOf(w)-1];return g?{...(q.t==='l'||q.t==='m'?{segs:segsOf(s,q,s.x,s.y,f).map(h=>({...h,ux:ux(h.f),uy:uy(h.f)}))}:{}),...g[shOf(w)-1],x:s.cx+s.x,y:s.cy+s.y,ux:ux(f),uy:uy(f),f}:{...(w.id===ORB?{t:'c'}:{t:'s',h:0}),r:WEAPONS[w.id].r,o:0,x:s.cx+s.x,y:s.cy+s.y,ux:ux(f),uy:uy(f),f,near:1}};

const ringOf=(s,T)=>{const r=s&&s.P&&s.P.on&&s.P.on.rg;return r&&GEAR[r].cd&&T>=s.gat.rg&&needOk(s.P,r)?r:null};
const beatOf=(s,id)=>{const b=WEAPONS[id].b,r=ringOf(s,s?s.step:0),c=r&&GEAR[r].cd[id];return c?Math.max(Math.min(b,TUNE.gcd),b-c):b};

const rdyOf=(s,id)=>s.rdy[id]||0;
const canHit=(s,w)=>{if(WEAPONS[w.id].k==='drop')return s.en.some(e=>e.hp>0&&cheb(e.x,e.y,s.x,s.y)<=TUNE.near);if(!s.en.length)return false;
 const c=targetCells(s,w,s.x,s.y,s.f),hit=c=>s.en.some(e=>e.hp>0&&c.includes(at(e.x,e.y)));return hit(c)||gearCells(s,w).some(q=>(q.id==='siege'||q.id==='crossbolt')&&hit(q.c))};

function lineUp(s){const L=s.weapons.filter(w=>w.id!==ORB&&rdyOf(s,w.id)<s.step+s.weapons.length).map((w,i)=>({w,i,r:rdyOf(s,w.id)})).sort((p,q)=>p.r-q.r||(KIND[p.w.id]?1:0)-(KIND[q.w.id]?1:0)||p.i-q.i),o=[];
 for(const q of L)if(q.r<=s.step+o.length&&canHit(s,q.w))o.push(q.w);return o}

function castNow(s){const L=lineUp(s);if(!L.length)return null;const w=L[0],c=s.ch;if(c&&c.at===s.step-1&&c.ids.indexOf(w.id)>=c.i)return{w,ch:{...c,at:s.step,i:c.i+1,ids:[...c.ids.slice(0,c.i),w.id,...c.ids.slice(c.i).filter(x=>x!==w.id)]}};return{w,ch:{t:s.step,at:s.step,i:1,ids:L.map(x=>x.id)}}}

const ringOrb=s=>{const n=s&&s.P&&s.P.on?has(s,'orbring'):0;return n?GEAR.orbring.v[n-1]:0},orbMore=s=>{const v=ringOrb(s);return v?GAP[2]/v:0};
const orbAt=(s,step)=>{if(step%GAP[2]===ORB_AT)return true;const v=ringOrb(s);return!!v&&step%v===(v===GAP[2]?1:4)};

function nextIn(s,id){if(!s.weapons.some(w=>w.id===id))return 0;if(id!==ORB)return Math.max(1,rdyOf(s,id)-s.step);let k=1;while(!orbAt(s,s.step+k))k++;return k}
const countdown=nextIn,isReady=(s,id)=>id!==ORB&&nextIn(s,id)===1;

const FILL=1.2;
const gapOf=w=>{const d=WEAPONS[w.id];return d.stay?1:d.b/d.b0*(w.id==='mine'?1:FILL)*(w.id===ORB?TUNE.ob:1)};
const frontOf=(f,x,y,ex,ey)=>(ex-x)*DX[f]+(ey-y)*DY[f];
function nearTargets(s,w,x,y,f,more=0){const o=[],sc=w.id===ORB?has(s,'starcrown'):0,r=sc?GEAR.starcrown.v[sc-1]:WEAPONS[w.id].r;for(const e of s.en)if(e.hp>0&&(r?d2(e.x,e.y,x,y)<=(r+BODY)*(r+BODY)&&(w.id===ORB||frontOf(f,x,y,e.x,e.y)>=0):0))o.push(e);
 o.sort((p,q)=>d2(p.x,p.y,x,y)-d2(q.x,q.y,x,y)||p.i-q.i);const n=WEAPONS[w.id].c[shOf(w)-1]+more,t=[];for(const e of o){if(blocked(s.rocks,x,y,e.x,e.y))continue;t.push(e);if(t.length>=n)break}return t}

function blocked(R,x,y,a,b){const dx=a-x,dy=b-y,ax=abs(dx),ay=abs(dy),sx=Math.sign(dx),sy=Math.sign(dy);if(ax+ay<2)return false;let P=null;for(const c of R){const i=(c%W-x)*(sx||1),j=(((c/W)|0)-y)*(sy||1);if(i<0||j<0||i>ax||j>ay||(!i&&!j)||(i===ax&&j===ay))continue;
  const v=2*(ax*j-ay*i);if(abs(v)<ax+ay)return true;if(abs(v)===ax+ay){const k=(i+j)*2+(v>0?1:0);P=P||[];if(P.includes(k^1))return true;P.push(k)}}return false}

function footprint(s,w,x=s.x,y=s.y,f=s.f){const a=targetCells(s,w,x,y,f),G=gearCells(s,w,x,y,f),o=G.length?[...new Set([...a,...G.flatMap(q=>q.c)])]:a;return o.filter(c=>!s.rocks.includes(c)||WEAPONS[w.id].k!=='drop')}

const reach=(s,x,y,f,n)=>{let b=0;while(b<Math.ceil(n)){const a=x+DX[f]*(b+1),c=y+DY[f]*(b+1);if(!inb(a,c)||s.rocks.includes(at(a,c)))break;b++}return Math.min(n,b*(f<4?1:Math.SQRT2))};
const segsOf=(s,g,x,y,f)=>(g.t==='m'?g.ks.map(k=>[turn(f,k),g.b]):[[f,g.b],...(g.a<0?[[turn(f,4),-g.a]]:[])]).map(([h,n])=>({t:'l',a:0,b:reach(s,x,y,h,n),w:g.w,f:h})).filter(q=>q.b>0);
function targetCells(s,w,x,y,f){const d=WEAPONS[w.id];if(d.k!=='near'){let c=cellsOf(w.id,shOf(w),x,y,f);const g=d.g6[shOf(w)-1];if(g.t==='l'||g.t==='m'){const S=segsOf(s,g,x,y,f);c=c.filter(q=>S.some(h=>inG(h,q%W-x,((q/W)|0)-y,h.f,BODY)));for(const e of s.en)if(e.hp>0){const b=BODY_OF(e.k),q=at(e.x,e.y);if(b>BODY&&!c.includes(q)&&S.some(h=>inG(h,e.x-x,e.y-y,h.f,b)))c.push(q)}return c}if(d.k==='hit')for(const e of s.en)if(e.hp>0){const b=BODY_OF(e.k),q=at(e.x,e.y);if(b>BODY&&!c.includes(q)&&inG(d.g6[shOf(w)-1],e.x-x,e.y-y,f,b))c.push(q)}return c}const t=nearTargets(s,w,x,y,f);if(!d.splash)return t.map(e=>at(e.x,e.y));
 const o=new Set();for(const e of t)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(inb(e.x+i,e.y+j))o.add(at(e.x+i,e.y+j));return[...o]}


const orb0=()=>ENEMIES.slime.hp*HPK.all*HP_MUL*TUNE.hp/2.5;
const dOf=(id,lv)=>{const d=WEAPONS[id].d,l=Math.min(MAXLV,lv),up=1+TUNE.lvx*Math.max(0,lv-MAXLV);return id===ORB?orb0()*d[l-1]*up:!d[0]?0:d[0]*Math.pow(d[l-1]/d[0],TUNE.wp)*up};
const baseDmg=(s,id,lv)=>R(dOf(id,lv)*s.dm*(s.M.w[id]||1));

const salvoLv=w=>2*Math.min(4,w.lv)-1;
const salvoOf=(s,fire)=>fire.length<2?0:TUNE.sv*fire.reduce((n,w)=>n+salvoLv(w),0);

function fireDmg(s,w,add){const df=WEAPONS[w.id];return R((dOf(w.id,dlOf(w))+(df.k==='drop'&&df.g!=='mine'?add/3:add))*s.dm*(s.M.w[w.id]||1)*(w.m||1)*gapOf(w))}



const newP=()=>({v:34,tv:2,orb:1,art:Array.from({length:LEVELS},()=>({})),moves:[],kit:[],mlv:{},first:[],on:noGear(),bag:{},pity:0,open:1,runs:0,log:[],b1:0,won:0,goal:{}});

function startRun(P,L,seed){
 const s={v:26,seed:seed|0,rng:(seed|0)^0x3b9aca07,phase:'play',step:0,L,L0:L,t:0,x:VX,y:HOLD,f:0,run:0,P,got:P.art.map(()=>({})),st:{n:P.moves.length,lv:Object.fromEntries([ORB,...P.moves].map(id=>[id,mvLv(P,null,id)]))},M:null,xpR:0,hkR:0,learnt:[],zc:[],dm:1,dm0:1,hp:0,mhp:0,found:0,deep:L*ROWS,met:0,big:0,clr:[],lq:[],offer:null,end:null,rollT:0,gat:noWait(),rdy:{},ch:null,g:{dbl:0,dblCd:0,run:0,rd:-1,chg:0,cT:-1,wait:0},
  xp:0,lv:1,need:need(1),xpAll:0,tot0:0,mhp0:0,lowAt:0,bossR:0,redT:0,stk:null,hpL:[],by:null,spells:fresh(P),weapons:[],en:[],nid:1,loot:[],traps:[],marks:[],haz:[],rocks:[],bud:0,
  kills:0,best:0,most:0,hurtBy:{},dmgBy:{},taken:0,lkD:0,lkN:0,res:null};
 refit(s);s.hp=s.mhp;head(s);startLevel(s,L);if(!P.runs)opening(s);if(!P.moves.length){s.lq=['start'];next(s,null)}return s}

function head(s){s.tot0=statsOf(s).total;s.mhp0=s.mhp;s.dm0=s.dm;s.gk0=gearK(s)}

function newGame(seed,opts={}){const P=opts.P||newP();return startRun(opts.pick?{...P,moves:opts.pick.slice(),kit:opts.pick.slice(0,KITMAX)}:P,opts.L||0,seed)}
const nextSeed=s=>(Math.imul(s.seed^Math.imul(s.step+1,0x9E3779B1),1597334677)+s.P.runs)|0;

const fresh=(P,got)=>[...(P.orb?[ORB]:[]),...P.kit].map(id=>({id,lv:mvLv(P,got,id)}));
function settle(s,died){const P={...s.P},run=P.runs+1,got=s.got.map(o=>({...o})),kept=got.map(o=>{const q={};for(const id in o)q[id]=died?Math.ceil(o[id]/2):o[id];return q}),A=mulOf(P.art),N=s.M;
 P.art=P.art.map((a,L)=>{const q={...a};for(const id in kept[L])q[id]=(q[id]||0)+kept[L][id];return q});P.runs=run;const B=mulOf(P.art),atk=[A.atk,B.atk],hp=[A.hp,B.hp],gk=[s.gk0||1,gearK({...s,P,step:0,gat:noWait(),M:B,got:s.got.map(()=>({})),spells:fresh(P),lv:1})];
 P.log=[...P.log,{L:s.L0,deep:s.deep,met:s.met,clr:s.clr,steps:s.step,got,kept,atk,hp,gk,kills:s.kills,lv:s.lv,d0:s.tot0,d1:statsOf(s).total,stk:s.stk?s.stk.why:null,by:s.by,bossR:s.bossR,low:died&&s.lowAt?s.step-s.lowAt:0,end:died?'死掉':s.clr.length&&s.phase==='clear'?'打倒頭目':'時光回溯'}];
 const Q={P,step:0,gat:noWait()},q=rate(B,gearSum(Q),fresh(P),1,Q),peak={atk:N.atk,hp:N.hp};
 const ups=[ORB,...s.P.moves].map(id=>({id,from:s.st.lv[id]||1,to:mvLv(s.P,s.got,id)})).filter(q=>q.to>q.from),learned=s.P.moves.slice(s.st.n).map(id=>({id,kit:s.P.kit.includes(id)?1:0}));
 return{P,info:{died:died?1:0,run,got,kept,ups,learned,atk,hp,gk,peak,full:peak,d0:s.tot0,d1:q.total,h0:s.mhp0,h1:q.mhp,by:died?s.by:null,deep:s.deep,steps:s.step,kills:s.kills,big:s.big}}}

const rebornLook=s=>settle(s,0).info,deadLook=s=>settle(s,1).info;

const nowMul=s=>{const a=mulOf(s.P.art);return{atk:[a.atk,s.M.atk],hp:[a.hp,s.M.hp]}};
const gainOf=s=>{const{atk:a,hp:h}=nowMul(s);return Math.round(Math.sqrt(a[1]/a[0]*(h[1]/h[0]))*100)/100};
const stuck=s=>({on:!!s.stk,why:s.stk?s.stk.why:null,got:gotN(s),gain:gainOf(s),...nowMul(s),get dmg(){const q=settle(s,0).info;return q.d1/q.d0}});

function oneHit(q){let t=0,n=0;for(const w of q.weapons)if(w.id!==ORB){t+=q.dmg[w.id]/gapOf(w);n++}return n?t/n:q.weapons.length?oldSum(q):0}
function oldSum(q){let t=0;for(const w of q.weapons)t+=q.dmg[w.id]/gapOf(w);return t}

function hitsOf(s){const d=oneHit(statsOf(s));if(!d)return{foe:0,boss:0};let a=0,k=0,b=0;for(const e of s.en){if(e.hp<=0||e.k==='nest'||e.k==='horn')continue;if(ENEMIES[e.k].boss)b=Math.max(b,e.hp/d);else if(!e.sl&&abs(e.x-s.x)+abs(e.y-s.y)<=4){a+=e.mh/d;k++}}return{foe:k?a/k:0,boss:b}}

function watch(s,ev){if(s.ghost)return;if(s.hp>=s.mhp*.4)s.lowAt=0;else if(!s.lowAt)s.lowAt=s.step;if(!s.redT&&!s.boss&&!s.map.lock&&lvOf(s,rowOf(s,s.y))>1){s.redT=s.step;ev&&ev.push({e:'red'})}
 s.hpL=[...s.hpL,s.hp/s.mhp].slice(-6);if(s.stk||s.phase!=='play'||gotN(s)<TUNE.sg)return;const L=s.hpL,h=hitsOf(s);let n=0;for(let i=1;i<L.length;i++)if(L[i]<L[i-1])n++;
 const why=h.foe>TUNE.sh||h.boss>TUNE.sb?'hit':s.hp<s.mhp*TUNE.sl&&n>=2&&L[L.length-1]<L[0]?'hp':null;if(!why)return;s.stk={why,at:s.step};ev&&ev.push({e:'stuck',why,got:gotN(s),gain:gainOf(s),...nowMul(s)})}


const ROWK=new Map();function rowFoe(L,row){const mu=mulAt(L,row),t=row*LAST/(ROWS-1),st=STAGES[L],fm=st.form?formOf(L,row):[];let a=0,w=0,p=0;for(const[k,g,m]of fm.length?fm.map(k=>[k,1,0]):[...st.mix,[CALM.k,CALM.w,0]])if(t>=m){a+=hpOf(k,mu)*g;w+=g;p=Math.max(p,(ENEMIES[k].d+st.add)*mu*TUNE.U*TUNE.at)}return{hp:a/w,d:p}}

function lvOf(s,row,q=statsOf(s),k=1){const n=oneHit(q);if(!n)return row?2:1;const f=rowFoe(s.L,row),h=f.hp*k/n,p=f.d*k*(1-s.M.df/2)/q.mhp;return h<=TUNE.gh&&p<=TUNE.gp?0:h<=TUNE.sh&&p<=TUNE.yp?1:2}

const bossX=(s,q=statsOf(s))=>hpOf(STAGES[s.L].boss[0],TUNE.b[s.L])/Math.max(1,oldSum(q));
const bossOk=(s,q=statsOf(s))=>bossX(s,q)<=TUNE.bz&&(ENEMIES[STAGES[s.L].boss[0]].d+STAGES[s.L].add)*TUNE.b[s.L]*TUNE.U*TUNE.at*(1-s.M.df/2)/q.mhp<=TUNE.bp;
const zoneRow=(s,z)=>s.map.rg?s.map.rg[z]:0;

function leftOf(s){if(s.left)return s.left;const o=s.far?s.far.en.map(e=>e.length):new Array(ZN).fill(0);for(const e of s.en)if(!e.nx)o[zoneAt(e.x+s.cx,e.y+s.cy)]++;return o.map((n,z)=>s.seen[z]?n:null)}
const DIR8=['上','右上','右','右下','下','左下','左','左上'];


const learnPool=(s,L)=>MOVES.filter(id=>!s.P.moves.includes(id)&&WHEN[id]<=1+L);
const learnLeft=s=>learnPool(s,s.L).length?s.map.learn.filter(q=>!s.learnt.includes(s.L+'-'+q.row)):[];
function nextLearn(s){for(const L of[...Array(LEVELS).keys()].sort((a,b)=>(a!==s.L)-(b!==s.L)||a-b))if(learnPool(s,L).length)for(const row of LEARN_ROWS)if(!s.learnt.includes(L+'-'+row))return{n:s.P.moves.length+1,L,row};return null}

const GOALS=[{id:'nest1',L:0,n:'拆掉一個怪巢',t:'怪吃掉的時間，巢裡藏了一段。',ok:q=>q.L===0&&q.nest},{id:'elite',L:0,n:'打倒一隻強怪',t:'牠吃得多，身上的時間也多。',ok:q=>q.L===0&&q.elite},{id:'gear',L:0,n:'換上第一件裝備',t:'強怪身上會掉。',ok:q=>q.gear},{id:'boss1',L:0,boss:1,n:'打倒泥王',t:'時針在牠肚子裡。',ok:q=>q.L===0&&q.boss},
 {id:'nest2',L:1,n:'拆掉一個怪巢',t:'拆了，這片林子才靜得下來。',ok:q=>q.L===1&&q.nest},{id:'horn',L:1,n:'進狼洞毀掉召兵號角',t:'沒了號角，將軍叫不來弓手。',ok:q=>q.L===1&&q.horn},{id:'leg',L:1,n:'拿到一個傳說神器',t:'毀掉號角會拿到一個。',ok:q=>q.leg},{id:'boss2',L:1,boss:1,n:'打倒骨弩將軍',t:'分針在他手上。',ok:q=>q.L===1&&q.boss},
 ...['c9','c10','c11','c12'].map(id=>({id,L:2,n:'還沒開放',t:'',soon:1}))];
const goalOn=s=>s.P.goal||{},wearing=P=>SLOT.some(k=>P.on&&P.on[k]),hasLeg=s=>[...(s.P.art||[]),...(s.got||[])].some(o=>o&&LEG.some(id=>o[id]>0));
function light(s,id,ev){if(s.ghost||goalOn(s)[id])return;s.P={...s.P,goal:{...goalOn(s),[id]:s.P.runs+1}};ev&&ev.push({e:'goal',id})}
function goalCheck(s,dead,ev,boss){if(s.ghost)return;const on=goalOn(s);if(!GOALS.some(g=>g.ok&&!on[g.id]))return;const q={L:s.L,nest:dead.some(e=>e.k==='nest'),elite:dead.some(e=>e.el&&!e.m),gear:wearing(s.P),horn:!!s.horn,leg:hasLeg(s),boss:!!boss};for(const g of GOALS)if(g.ok&&!on[g.id]&&g.ok(q))light(s,g.id,ev)}

function goalOld(s){if(!s||!s.P||s.P.goal)return s;const P=s.P,g={},r=P.runs+1,bag=Object.keys(P.bag||{}).length,maps=[s.map,...(s.scs||[]).map(q=>q&&q.map)].filter(Boolean);if(maps.some(m=>(m.items||[]).some(i=>i.k==='nest'&&i.open)))g[s.L?'nest2':'nest1']=r;if(!(P.open>1)&&!P.b1&&(P.pity>0||bag))g.elite=r;if(wearing(P)||bag)g.gear=r;if(P.open>1||P.b1)g.boss1=r;if(s.L===1&&s.horn)g.horn=r;if(hasLeg(s))g.leg=r;if(P.won)g.boss2=r;
 const log=P.log||[];s.P={...P,goal:g,...(log.length<P.runs||log.some(q=>!(q.steps>=0))?{cut:[log.length,s.phase==='dead'?0:s.step]}:{})};return s}

function tally(s){const c=s.P.cut||[0,0];return{runs:s.P.runs+1,steps:s.P.log.slice(c[0]).reduce((n,q)=>n+(q.steps||0),0)+s.step-c[1],part:s.P.cut?1:0}}
const walkOk=(g,c)=>c>=0&&(g[c]==='.'||g[c]==='?'),fieldTo=(()=>{let k='',g=null,D=null;return(m,src)=>{const q=src.join();if(q!==k||g!==m){k=q;g=m;D=walkField(m,src)}return D}})();

function wayTo(s,cells){const g=s.map.g,X=s.cx+s.x,Y=s.cy+s.y,[tx,ty]=cells[0],D=fieldTo(g,cells.map(c=>wat(c[0],c[1]))),h=wat(X,Y),far=Math.max(abs(tx-X),abs(ty-Y));if(D[h]>=999||!D[h])return{dir:[tx-X,ty-Y],steps:far};
 const see=(x,y)=>{const n=Math.max(abs(x-X),abs(y-Y))*2;for(let i=1;i<n;i++)if(!walkOk(g,wat(Math.round(X+(x-X)*i/n),Math.round(Y+(y-Y)*i/n))))return false;return true};let x=X,y=Y,b=null;
 for(let i=0;i<7;i++){const v=D[wat(x,y)];if(!v)break;let to=null,w=1e9;for(let k=0;k<8;k++){const a=x+DX[k],c=y+DY[k],m=wat(a,c);if(m<0||D[m]!==v-1||k>3&&(!walkOk(g,wat(a,y))||!walkOk(g,wat(x,c))))continue;const q=d2(a,c,tx,ty);if(q<w){w=q;to=[a,c]}}if(!to)break;[x,y]=to;if(!b||see(x,y))b=[x,y]}
 return{dir:b?[b[0]-X,b[1]-Y]:[tx-X,ty-Y],steps:D[h]}}


const WEAK='還打不贏，先去變強。',RISK='這裡還太危險，先去變強。';
function goalNext(s){const on=goalOn(s),bs=GOALS.find(q=>q.L===s.L&&q.boss),g=GOALS.find(q=>q.L===s.L&&!on[q.id]),m=s.map,o=g?{id:g.id,n:g.n,t:g.t}:{id:'',n:'再'+bs.n,t:s.L<LEVELS-1?'打倒牠才能走進下一章。':''},X=s.cx+s.x,Y=s.cy+s.y,end=(w,c)=>({...o,s:w,to:c[0],...wayTo(s,c)}),no={...o,s:'',dir:null,steps:0};
 if(s.phase!=='play'&&s.phase!=='learn')return no;if(s.boss){const e=s.en.find(e=>e.m);return e?end('頭目',[[s.cx+e.x,s.cy+e.y]]):no}
 const door=to=>{const q=m.ports.filter(p=>p.to===(s.sc?0:to)&&SCN.usable(s,p)),p=s.sc===1?q[q.length-1]:q[0];return p?end(s.sc?'出口':to===1?'狼洞':'樓梯',[[p.x,p.y],[p.x+1,p.y]]):no},
  boss=()=>!m.ports?end('營地',[m.camp]):m.hall?end('大廳',[m.camp]):door(2),
  near=l=>{if(!l.length)return null;const D=walkField(m.g,[wat(X,Y)]),q=statsOf(s);let b=l[0],v=1e9;for(const c of l){const n=D[wat(c[0],c[1])]+(lvOf(s,rowAt(s,c[0],c[1]),q)>1?30:0);if(n<v){v=n;b=c}}return b},
  strong=()=>near([...s.en.filter(e=>e.el&&!e.m&&e.hp>0).map(e=>[s.cx+e.x,s.cy+e.y]),...(s.far?s.far.en.flat().filter(e=>e.el&&!e.m).map(e=>[e.x,e.y]):[])]),
  elite=()=>{const e=strong();return e?end('強怪',[e]):boss()},horn=()=>s.sc===1?end('號角',[m.horn]):door(1);
 const risk=v=>{if(!v.to)return v;const q=statsOf(s);return(v.s==='營地'||v.s==='大廳'?!bossOk(s,q):!m.ports&&lvOf(s,rowAt(s,v.to[0],v.to[1]),q)>1)?{...v,t:RISK}:v};
 if(!g||g.boss){const p=plan(s);if(p.ok)return boss();const l=/^學第/.test(p.why),d=(m.ports||[]).find(q=>q.x===p.to[0]&&q.y===p.to[1]);if(p.to===m.camp||d&&d.to===2)return{...boss(),t:RISK};
  return{...end(l?'石碑':d?(s.sc?'出口':'狼洞'):p.to===m.horn?'號角':p.why===ITEM.chest.n||p.why===ITEM.altar.n||p.why===ITEM.nest.n?p.why:'練功處',d?[p.to,[d.x+1,d.y]]:[p.to]),t:l?'先去'+p.why+'。':WEAK}}
 return risk((()=>{if(g.id==='gear'&&Object.keys(s.P.bag||{}).length)return{...no,n:'按 B 換上裝備',t:''};if(g.id==='elite'||g.id==='gear')return elite();if(g.id==='horn')return horn();if(g.id==='leg')return s.horn?elite():horn();
 const ns=q=>q.items.filter(i=>i.k==='nest'&&!i.open),c=near(ns(m).map(i=>[i.x,i.y]));if(c)return end('怪巢',[c]);if(s.scs){const k=s.scs.findIndex(q=>q&&ns(q.map).length);if(k>=0)return door(k)}return boss()})())}

const goalMemo=new WeakMap();
function goalOf(s){if(s.goal)return s.goal;const k=[s.step,s.phase,s.L,s.sc,s.cx,s.cy,s.x,s.y,s.horn,s.boss?1:0].join(),c=goalMemo.get(s);if(c&&c.k===k&&c.P===s.P)return c.v;const on=goalOn(s),v={all:GOALS.map(g=>({id:g.id,L:g.L,n:g.n,on:on[g.id]?1:0})),next:goalNext(s)};goalMemo.set(s,{k,P:s.P,v});return v}

function plan(s){const m=s.map,q=statsOf(s),X=s.cx+s.x,Y=s.cy+s.y,row=rowOf(s),ok=bossOk(s,q);let to=m.camp,why='打得贏頭目了',boss=1;
 if(s.boss){const e=s.en.find(e=>e.m);why='頭目就在這裡';if(e)to=[e.x+s.cx,e.y+s.cy]}else if(!ok&&row<6){const lp=learnLeft(s).filter(p=>lvOf(s,p.row,q)<2).sort((a,b)=>d2(a.x,a.y,X,Y)-d2(b.x,b.y,X,Y))[0],it=(m.items||[]).filter(p=>!p.open&&s.seen[zoneAt(p.x,p.y)]&&lvOf(s,rowAt(s,p.x,p.y),q)<2&&d2(p.x,p.y,X,Y)<196).sort((a,b)=>d2(a.x,a.y,X,Y)-d2(b.x,b.y,X,Y))[0];
  if(it&&(!lp||d2(it.x,it.y,X,Y)<d2(lp.x,lp.y,X,Y))){boss=0;to=[it.x,it.y];why=ITEM[it.k].n}else if(lp){boss=0;to=[lp.x,lp.y];why='學第 '+(s.P.moves.length+1)+' 招'}else{let b=1e9;for(let z=0;z<ZN;z++){const[x,y]=mid(m,z);if(s.seen[z]||m.rg[z]>=6||lvOf(s,m.rg[z],q)>1)continue;const d=d2(x,y,X,Y)+m.rg[z]*20;if(d<b){b=d;to=[x,y]}}if(b<1e9){boss=0;why='去沒走過的地方找寶箱、練等級'}else why='往頭目營地走，越遠怪越強'}}
 if(m.ports)[to,why,boss]=SCN.lead(s,ok,to,why,boss);
 return{to,why,boss,ok,q}}
function guide(s){const m=s.map,X=s.cx+s.x,Y=s.cy+s.y,{to,why,boss,ok,q}=plan(s);
 const dx=to[0]-X,dy=to[1]-Y,n=dx||dy?DIR8[((Math.round(Math.atan2(dx,-dy)/(Math.PI/4))%8)+8)%8]:'這裡',zone=zoneAt(to[0],to[1]);return{zone,to,dir:[dx,dy],at:n,steps:Math.max(abs(dx),abs(dy)),why,lv:boss?ok?1:2:Math.min(m.ports?1:2,lvOf(s,rowAt(s,to[0],to[1]),q)),boss,el:0,goal:s.goal||(s.ghost||!s.far?null:goalOf(s))}}
const ITEM={horn:{n:'召兵號角',t:'毀掉它，骨弩將軍這趟就叫不來弓手，旁邊的出口也會開，還給 1 件傳說神器'},chest:{n:'寶箱',t:'拿到 4 個神器'},altar:{n:'祭壇',t:'血回滿，只能用一次'},nest:{n:'怪巢',t:'打掉就掉神器，不打會一直生怪'},learn:{n:'石碑',t:'學一招新的'}};
const spLv=(s,id)=>{for(const p of s.spells)if(p.id===id)return p.lv;return 0};
const elsOf=(s,id)=>[id];

function take(s,id,at){const on=s.P.kit.length<KITMAX?1:0;s.P={...s.P,moves:[...s.P.moves,id],kit:on?[...s.P.kit,id]:s.P.kit};if(at!=='start')s.learnt=[...s.learnt,at];if(on){s.spells=[...s.spells,{id,lv:mvLv(s.P,s.got,id)}];refit(s)}if(at==='start')head(s);if(!learnPool(s,s.L).length)s.map={...s.map,learn:[]};return on}/**/

function kitWhy(s,ids){return s.phase!=='play'||s.t!==0?'time':!Array.isArray(ids)||ids.length>KITMAX||new Set(ids).size!==ids.length||ids.some(id=>!s.P.moves.includes(id))?'ids':null}
function kitDo(s,ids,ev){s.P={...s.P,kit:ids.slice()};s.spells=fresh(s.P,s.got);s.rdy=Object.fromEntries(Object.entries(s.rdy).filter(q=>ids.includes(q[0])));refit(s);if(!s.step)head(s);ev&&ev.push({e:'kit',ids:s.P.kit})}
const ST_HAT={pz:'stormcrown',bn:'flamehorn',ic:'frosthelm',ck:'siegehelm'};
const stLen=(s,w)=>{const h=s&&s.P?ST_HAT[ST_OF[w]]:null,v=h?has(s,h):0;return(ST.len[w]||ST.steps)+(v?GEAR[h].v[v-1]:0)};
const statusOf=e=>ST_KEYS.filter(k=>e[k]>0).map(k=>({k,n:STATUS[k].n,left:e[k]}));
const namesOf=L=>L.map(id=>WEAPONS[id].n).join('、');

const helmV=(s,id,k='v')=>{const n=s&&s.P?has(s,id):0;return n?GEAR[id][k][n-1]:0};
const ST_TXT={frost:'凍住的怪 {n} 步不能動也不能打；頭目、怪巢凍不住',bolt:'怪正要出手就打斷；沒在出手的，{n} 步內下一次攻擊晚 1 步。頭目、怪巢只會晚 1 步',cannon:'把怪往外吹 {a} 步，怕風的 {b} 步；撞到石頭或別的怪會受傷、停 1 步。頭目、怪巢吹不動',trail:'灼燒 {n} 步，每步扣血；頭目燒不著',bombard:'裂甲 {n} 步，每一招打牠都多 30%；頭目不會裂甲'};
const descOf=(id,s)=>{const w=helmV(s,'siegehelm','w');return(ST_TXT[id]||'').replace('{n}',stLen(s,id)).replace('{a}',3+w).replace('{b}',4+w)};

function foesOf(L){const st=STAGES[L];return[...st.mix.map(m=>({k:m[0]})),...(st.more||[]).map(k=>({k})),...st.boss.map(k=>({k,boss:1}))]}

function opening(s){for(const[tx,ty,lo,hi]of[[s.x-3,s.y-2,4,99],[s.x+4,s.y,4,5]]){let b=-1,bd=1e9;for(let c=0;c<N;c++){const x=c%W,y=(c/W)|0,m=abs(x-s.x)+abs(y-s.y),d=abs(x-tx)+abs(y-ty);if(d>=bd||cheb(x,y,s.x,s.y)<=2||m<lo||m>hi||s.rocks.includes(c)||s.en.some(e=>e.x===x&&e.y===y))continue;b=c;bd=d}if(b>=0)s.en.push(mk(s,'slime',b%W,(b/W)|0))}}
const KNOB={many:1.9};
function need(l){const a=TUNE.need;return l<=3?a[l-1]:Math.round(a[2]+a[3]*(l-3))}
function dist(s){const d=new Int16Array(N).fill(-1),q=new Int16Array(N);for(const r of s.rocks)d[r]=-2;let n=1;q[0]=at(s.x,s.y);d[q[0]]=0;for(let i=0;i<n;i++){const c=q[i],x=c%W,y=(c/W)|0,v=d[c]+1;for(let k=0;k<8;k++){const a=x+DX[k],b=y+DY[k];if(!inb(a,b))continue;const m=at(a,b);if(d[m]!==-1||k>3&&(d[at(a,y)]===-2||d[at(x,b)]===-2))continue;d[m]=v;q[n++]=m}}return d}


const FK={s:'slime',b:'bat',f:'frog',S:'shield',A:'archer',B:'bomber',M:'shaman',N:'nest'},GUARD=['shield','archer','shaman'];
const FORM=[
 [['....s....','..s.s.s..','.s.s.s.s.','....s.s..'],['.s.s.s.s.','..s...s..','.s.s.s.s.'],['..sss....','..sss....','.....sss.','......s..']],
 [['..f...f..','....f....','..f...f..'],['....f....','.f.....f.','...f.f...'],['.f.......','..f.f....','.....f.f.']],
 [['..b...b..','.........','.s..b....'],['....b....','..b...s..','....b....'],['.b.....b.','....s....','....b....']],
 [['..A.A.A..','..S.S.S..'],['...A.A...','..S...S..','...S.S...'],['.A.A.....','.S.S.A...','.....S...']],
 [['..s.s.s..','...B.B...','..s.s.s..'],['.s.sss.s.','...B.B...','....s....'],['..ss.....','..sB.....','.....Bs..','.....ss..']],
 [['....M....','..b...b..','...s.s...'],['..b.M.b..','.........','....b....'],['.b..M....','.........','...b.b...']],
 [['...A.....','.f.....f.','...S.S...'],['....M....','..B......','..S.S.S..'],['..A...A..','...S.S...','....B....']],
];
const NESTF=[['...b.b...','....N....','..s...s..','..b...b..'],['...b.b...','....N....','..M...M..','..b...b..']];
const LASTN=4;
const GATES=[2,5],NEST={every:4,n:2,max:10,part:4,heal:.2,kinds:['slime','bat']};
const gateOf=s=>(s.map.gates||[]).find(q=>!q.open)||null;
const formOf=(L,row)=>{const o=[],g=GATES.indexOf(row);if(row<FORM.length)for(const t of g<0?FORM[row]:[NESTF[g]])for(const ch of t.join(''))if(FK[ch])o.push(FK[ch]);return o};

function layout(T,z,o,d,mi,at0){const X=ZX[z%3],Y=ZY[(z/3)|0];let ci=(T.length-1)>>1,cj=4,c0=[(X[0]+X[1])>>1,(Y[0]+Y[1])>>1];if(at0){ci=T.findIndex(t=>t.includes('N'));cj=T[ci].indexOf('N');c0=at0}const out=[],L=[];
 T.forEach((t,i)=>[...t].forEach((ch,j)=>{if(FK[ch])L.push([ch==='N'?0:1,i,j,FK[ch]])}));L.sort((p,q)=>p[0]-q[0]||p[1]-q[1]||p[2]-q[2]);
 for(const[,i,j,k]of L){const a=i-ci,b=(j-cj)*mi,x=c0[0]+DX[d]*a-DY[d]*b,y=c0[1]+DY[d]*a+DX[d]*b;let w=-1,v=1e9;for(let n=0;n<o.length;n++){const q=abs(o[n]%WW-x)+abs(((o[n]/WW)|0)-y);if(q<v){v=q;w=n}}if(w>=0)out.push([k,o.splice(w,1)[0]])}return out}

function gateFall(cx){const{s,ev}=cx;for(const e of cx.dead.slice()){if(e.k!=='nest'||!e.ns)continue;const q=(s.map.gates||[]).find(q=>q.n===e.ns);if(!q||q.open)continue;
  for(const o of s.en)if(o.ns===q.n&&o.hp>0){o.hp=0;o.b=o.bd=0;die(cx,o,'gate')}s.marks=s.marks.filter(m=>m.ns!==q.n);
  if(s.far){const gone=s.far.en.flat().filter(o=>o.ns===q.n);if(gone.length){s.far={...s.far,en:s.far.en.map(a=>a.filter(o=>o.ns!==q.n))};for(const o of gone)if(!o.nx){cx.xp+=ENEMIES[o.k].x;cx.dead.push({...o,hp:0,cm:e.cm,x:Math.max(0,Math.min(W-1,o.x-s.cx)),y:Math.max(0,Math.min(H-1,o.y-s.cy))})}}}
  const g=s.map.g.split('');for(const c of q.cells)g[c]='.';s.map={...s.map,g:g.join(''),gates:s.map.gates.map(p=>p===q?{...p,open:1}:p)};setRocks(s);ev&&ev.push({e:'gate',n:q.n,row:q.row,x:e.x,y:e.y,cells:q.cells})}}

function brood(cx){const{s,occ,ev}=cx;for(const e of cx.brood||[]){if(e.hp<=0)continue;let n=s.marks.filter(m=>m.ns===e.ns).length;for(const o of s.en)if(o.ns===e.ns&&o.nx)n++;if(s.far)for(const a of s.far.en)for(const o of a)if(o.ns===e.ns&&o.nx)n++;
  const z=zoneAt(e.x+s.cx,e.y+s.cy),o=[];for(let r=1;r<3;r++){const a=[];for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const x=e.x+i,y=e.y+j,c=at(x,y);if(Math.max(abs(i),abs(j))!==r||!inb(x,y)||occ[c]||(x===s.x&&y===s.y)||s.rocks.includes(c)||s.marks.some(m=>m.x===x&&m.y===y))continue;a.push([x,y])}const k=a.length?(s.step*5)%a.length:0;o.push(...a.slice(k),...a.slice(0,k))}
  const c=[];for(let i=0;i<NEST.n&&n<NEST.max&&o.length&&s.en.length+s.marks.length<62;i++,n++){const[x,y]=o.splice(i&&o.length>3?3:0,1)[0];s.marks.push({x,y,k:NEST.kinds[i%NEST.kinds.length],nx:1,ns:e.ns});c.push(at(x,y))}if(c.length)ev&&ev.push({e:'brood',id:e.i,x:e.x,y:e.y,cells:c})}}

const zoneAt=(X,Y)=>Math.max(0,Math.min(7,Y>>3))*ZC+Math.max(0,Math.min(7,X>>3)), wat=(X,Y)=>X<0||Y<0||X>=WW||Y>=WH?-1:Y*WW+X;
const ZX=Array.from({length:ZC},(_,i)=>[i*8,i*8+7]),ZY=ZX,inRoom=(z,X,Y)=>zoneAt(X,Y)===z;
const mid=(m,z)=>[(z%8)*8+4,(z>>3)*8+4];

function walkField(g,src){const d=new Int16Array(WW*WH).fill(999),q=new Int16Array(WW*WH),ok=c=>g[c]==='.'||g[c]==='?';let n=0;for(const c of src)if(c>=0&&d[c]){d[c]=0;q[n++]=c}
 for(let i=0;i<n;i++){const c=q[i],x=c%WW,y=(c/WW)|0,v=d[c]+1;for(let k=0;k<8;k++){const a=x+DX[k],b=y+DY[k],m=wat(a,b);if(m<0||d[m]<=v||!ok(m)||k>3&&(!ok(wat(a,y))||!ok(wat(x,b))))continue;d[m]=v;q[n++]=m}}return d}
const forked=()=>true;

function genMap(s){const BD=3;for(let tr=0;tr<60;tr++){const g=new Array(WW*WH).fill('.'),I=(a,b)=>a+RL.int(s,b-a+1),sx=I(22,41),sy=I(22,41),cs=[[11,11],[52,11],[11,52],[52,52]].sort((a,b)=>d2(b[0],b[1],sx,sy)-d2(a[0],a[1],sx,sy)),camp=cs[0],far=Math.sqrt(d2(camp[0],camp[1],sx,sy))-CAMP,doors=[];
  const clear=(x,y)=>d2(x,y,sx,sy)>12&&d2(x,y,camp[0],camp[1])>90,put=(x,y,c)=>{if(x>=BD&&y>=BD&&x<WW-BD&&y<WH-BD&&clear(x,y))g[y*WW+x]=c};
  for(let y=0;y<WH;y++)for(let x=0;x<WW;x++){const e=Math.min(x,y,WW-1-x,WH-1-y);if(e<BD||e===BD&&RL.int(s,3)===0)g[y*WW+x]='^'}
  for(let i=0;i<46;i++){const x=I(4,59),y=I(4,59),n=I(2,6);let a=x,b=y;for(let k=0;k<n;k++){put(a,b,'T');a+=I(-1,1);b+=I(-1,1)}}
  for(let i=0;i<30;i++){const x=I(4,59),y=I(4,59);put(x,y,'o');if(RL.int(s,2))put(x+1,y,'o');if(RL.int(s,2))put(x,y+1,'o')}
  for(let i=0;i<9;i++){const x=I(7,54),y=I(7,54),n=I(3,5),v=RL.int(s,2);for(let k=0;k<n;k++)if(k!==2||n<5)put(x+(v?0:k),y+(v?k:0),'#');if(RL.int(s,2))put(x+(v?1:0),y+(v?0:1),'#')}
  for(let y=camp[1]-9;y<=camp[1]+9;y++)for(let x=camp[0]-9;x<=camp[0]+9;x++){const q=d2(x,y,camp[0],camp[1]);if(q>CAMP*CAMP&&q<=62){const c=y*WW+x;if(abs(x-camp[0])<=1||abs(y-camp[1])<=1){doors.push(c);g[c]='.'}else g[c]='#'}else if(q<=CAMP*CAMP)g[y*WW+x]='.'}

  for(let ch=1;ch;){ch=0;for(let c=WW;c<WW*(WH-1);c++)if(g[c]==='.'&&!doors.includes(c)){let n=0;for(const d of[-1,1,-WW,WW])if(g[c+d]==='.')n++;if(n<2&&clear(c%WW,(c/WW)|0)){g[c]='T';ch=1}}}
  const D=walkField(g,[sy*WW+sx]);for(let c=0;c<g.length;c++)if(g[c]==='.'&&D[c]===999)g[c]='T';if(D[camp[1]*WW+camp[0]]===999||!doors.some(c=>D[c]<999))continue;
  const ringAt=(x,y)=>Math.max(0,Math.min(6,Math.floor(Math.sqrt(d2(x,y,sx,sy))/far*7))),rg=Array.from({length:ZN},(_,z)=>{const[a,b]=mid(0,z);return d2(a,b,camp[0],camp[1])<=40?7:ringAt(a,b)});
  const items=[],learn=[],open=(x,y)=>{if(!clear(x,y)||g[y*WW+x]!=='.')return false;for(let d=0;d<8;d++)if(g[(y+DY[d])*WW+x+DX[d]]!=='.')return false;return items.concat(learn).every(q=>d2(q.x,q.y,x,y)>=25)};

  const Z=RL.shuffle(s,[...Array(ZN).keys()]),spot=z=>{for(let k=0;k<14;k++){const x=(z%8)*8+RL.int(s,8),y=(z>>3)*8+RL.int(s,8);if(open(x,y))return[x,y]}return null},used=new Set();
  for(const r of LEARN_ROWS)for(const z of Z)if(rg[z]===r&&!used.has(z)){const p=spot(z);if(p){used.add(z);learn.push({x:p[0],y:p[1],row:r,z});break}}if(learn.length<2)continue;
  let n=0;for(const z of Z){if(used.has(z)||rg[z]===7)continue;const p=spot(z);if(!p)continue;items.push({k:n%7===0?'nest':n%7===3||n%7===5?'altar':'chest',x:p[0],y:p[1],open:0});n++}if(n<26)continue;
  return{g:g.join(''),z:rg.map(r=>r===7?'boss':'camp'),rg,boss:zoneAt(camp[0],camp[1]),camp,start:zoneAt(sx,sy),sx,sy,items,chests:[],learn,doors,best:0,shut:0,gates:[]}}throw Error('排不出地圖')}

function populate(s){const m=s.map,st=STAGES[s.L],E=[...Array(ZN)].map(()=>[]);m.items.forEach((q,i)=>{const z=zoneAt(q.x,q.y),r=m.rg[z],add=(k,x,y,el)=>{const e=mk(s,k,x,y);e.mu=mulAt(s.L,r);if(el){e.el=1;e.mu=r6(e.mu*ELITE)}e.hp=e.mh=hpOf(k,e.mu);e.sl=k==='nest'?0:1;e.g=z+1;if(k==='nest'||q.k==='nest')e.ns=100+i;e.it=i+1;E[z].push(e)};
  if(q.k==='nest')add('nest',q.x,q.y);const n=q.k==='altar'?0:q.k==='nest'?2:RL.int(s,3);for(let k=0;k<n;k++){const d=RL.int(s,8);if(!E[z].some(e=>e.x===q.x+DX[d]&&e.y===q.y+DY[d]))add(roll(s,st,CALM,r*LAST/7),q.x+DX[d],q.y+DY[d],q.k==='chest'&&k===0&&r>0&&i%3===0)}});s.far={en:E,loot:[...Array(ZN)].map(()=>[])}}
const camOf=(s,X,Y)=>s.map.lock?[s.cx,s.cy]:[X-VX,Y-HOLD];
function setRocks(s){const o=[],g=s.map.g;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const w=wat(s.cx+x,s.cy+y),c=w<0?'^':g[w];if(c!=='.'&&c!=='?')o.push(at(x,y))}s.rocks=o}
const isWall=(s,x,y)=>{const c=wat(s.cx+x,s.cy+y);return c<0||s.map.g[c]==='#'||s.map.g[c]==='^'};
function load(s){if(!s.far)return;let en=s.far.en;const inV=o=>o.x>=s.cx&&o.y>=s.cy&&o.x<s.cx+W&&o.y<s.cy+H;for(let z=0;z<ZN;z++)if(en[z].length&&en[z].some(inV)){if(en===s.far.en)en=en.slice();for(const e of en[z])if(inV(e))s.en.push({...e,x:e.x-s.cx,y:e.y-s.cy});en[z]=en[z].filter(e=>!inV(e))}if(en!==s.far.en)s.far={...s.far,en}}
const crowd=s=>{const st=STAGES[s.L];return(st.r0+st.r1)/2*LAST/100*CALM.q*KNOB.many};
function startLevel(s,L){
 s.L=L;s.t=0;if(SLOT.some(k=>s.gat[k]>s.step)){s.gat=noWait();refit(s)}s.run=0;s.en=[];s.loot=[];s.traps=[];s.marks=[];s.haz=[];s.bud=0;
 s.idle=0;s.bt=0;s.boss=null;s.nr=0;s.far=null;
 s.sc=0;s.scs=null;s.fol=[];s.pt=null;s.horn=0;
 if(L===1){const q=SCN.begin(s);s.map=q.map;s.far=q.far;s.seen=q.seen;s.zc=q.zc;s.sec=q.sec;s.nr=q.nr;s.open=[];s.cx=s.cy=0;const[a,b]=camOf(s,s.map.sx,s.map.sy);s.cx=a;s.cy=b;s.x=s.map.sx-a;s.y=s.map.sy-b;setRocks(s);load(s);look(s);s.phase='play';return}
 s.map=genMap(s);s.seen=new Array(ZN).fill(0);s.open=[];s.zc=new Array(ZN).fill(null);
 s.cx=s.cy=0;s.x=s.map.sx;s.y=s.map.sy;s.sec=new Array(8).fill(0);if(!learnPool(s,L).length)s.map.learn=[];populate(s);const[a,b]=camOf(s,s.x,s.y);s.cx=a;s.cy=b;s.x-=a;s.y-=b;setRocks(s);load(s);look(s);
 s.phase='play'}

const look=s=>{const X=s.cx+s.x,Y=s.cy+s.y;let q=s.seen;for(let z=0;z<ZN;z++)if(!q[z]&&d2((z%8)*8+4,(z>>3)*8+4,X,Y)<=81){if(q===s.seen)q=q.slice();q[z]=1}if(q!==s.seen){s.seen=q;s.idle=0;return 1}return 0};
const NODOOR=[];function flat(s){s.map={g:'.'.repeat(WW*WH),z:new Array(ZN).fill('camp'),rg:new Array(ZN).fill(0),boss:0,camp:[11,11],start:36,sx:32,sy:32,items:[],chests:[],learn:[],doors:NODOOR,best:0,shut:0,gates:[],lock:1};s.cx=s.cy=20;s.x=s.y=12;s.far=null;s.seen=new Array(ZN).fill(1);s.zc=new Array(ZN).fill(null);s.nr=NEAR.length;s.rocks=[];return s}

const campD=(s,x=s.x,y=s.y)=>d2(s.cx+x,s.cy+y,s.map.camp[0],s.map.camp[1]),bossDist=s=>s.map.ports&&!s.map.hall?99:Math.max(0,Math.ceil(Math.sqrt(campD(s))-CAMP));

function progress(s){const X=s.cx+s.x,Y=s.cy+s.y,m=s.map,dx=m.camp[0]-X,dy=m.camp[1]-Y;return{zone:zoneAt(X,Y),px:X,py:Y,zones:m.z.map((k,z)=>s.seen[z]||k==='boss'?k:null),seen:s.seen,bossZone:m.boss,dir:[dx,dy],steps:Math.max(abs(dx),abs(dy)),boss:bossDist(s),k:STAGES[s.L].boss[0],arena:!!s.boss,hunt:0,idle:s.idle,row:rowOf(s)+1,gate1:null,gate2:null,bossDown:s.clr.includes(s.L)?1:0,nest:null}}

function follow(cx){const{s,occ,ev}=cx,X=s.cx+s.x,Y=s.cy+s.y,was=bossDist(s),[a,b]=camOf(s,X,Y),dx=a-s.cx,dy=b-s.cy;
 if(dx||dy){const on=o=>inb(o.x,o.y),gone=[];cx.dx=dx;cx.dy=dy;s.cx=a;s.cy=b;s.x-=dx;s.y-=dy;
  for(const e of s.en){e.x-=dx;e.y-=dy;if(!on(e))gone.push(e)}
  const sh=o=>o.map(q=>({...q,x:q.x-dx,y:q.y-dy})),lo=sh(s.loot),out=lo.filter(q=>!on(q));
  if(s.far&&(gone.length||out.length)){const en=s.far.en.slice(),gm=s.far.loot.slice();
   for(const e of gone){const x=e.x+a,y=e.y+b,z=zoneAt(x,y);if(e.k==='bomber'||e.k==='boar'||e.k==='frog')e.a=0;if(!e.rv&&!e.nx)en[z]=en[z].concat({...e,x,y})}
   for(const q of out){const x=q.x+a,y=q.y+b,z=zoneAt(x,y);gm[z]=gm[z].concat({...q,x,y})}s.far={en,loot:gm}}
  if(gone.length)s.en=s.en.filter(on);s.loot=lo.filter(on);s.traps=sh(s.traps).filter(on);s.marks=sh(s.marks).filter(on);
  const cs=c=>{const o=[];for(const q of c){const x=q%W-dx,y=((q/W)|0)-dy;if(inb(x,y))o.push(at(x,y))}return o};
  s.haz=s.haz.filter(h=>!gone.some(e=>e.i===h.id)).map(h=>{const o={...h,c:cs(h.c)};if(h.p)o.p=cs(h.p);return o}).filter(h=>h.c.length);
  load(s);setRocks(s);occ.fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
  ev&&ev.push({e:'cam',dx,dy,gone:gone.map(e=>e.i)})}
 const z=zoneAt(X,Y);if(s.zc[z]===null&&!s.ghost&&!s.map.lock&&z!==s.map.boss){s.zc=s.zc.slice();s.zc[z]=lvOf(s,zoneRow(s,z))}if(look(s)){ev&&ev.push({e:'zone',z,k:s.map.z[z]})}
 if(!s.map.lock){const r=rowOf(s,s.y),k=s.L+'-'+r;if(s.L*ROWS+r>s.deep)s.deep=s.L*ROWS+r;if(s.map.learn.some(q=>q.x===X&&q.y===Y)&&learnPool(s,s.L).length&&!s.learnt.includes(k)&&!s.lq.includes(k))s.lq=[...s.lq,k]}
 const d=bossDist(s);while(s.nr<NEAR.length&&d<=NEAR[s.nr]){ev&&ev.push({e:'near',n:NEAR[s.nr],k:STAGES[s.L].boss[0]});s.nr++}}

function enter(cx){const{s,occ,ev}=cx;if(s.boss||s.map.lock||s.map.ports&&!s.map.hall||campD(s)>25)return;
 for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.marks=[];s.haz=[];occ.fill(null);s.bud=0;
 const g=s.map.g.split('');for(const c of s.map.doors)g[c]='#';s.map={...s.map,g:g.join(''),shut:1};setRocks(s);s.traps=s.traps.filter(t=>!s.rocks.includes(at(t.x,t.y)));s.loot=s.loot.filter(t=>!s.rocks.includes(at(t.x,t.y)));
 s.met=1;s.bossR=Math.round(bossX(s)*10)/10;s.boss=STAGES[s.L].boss[0];let bx=s.map.camp[0]-s.cx,by=s.map.camp[1]-s.cy;{const ax=s.x-bx,ay=s.y-by;if(ax*ax+ay*ay<9){bx-=Math.sign(ax)*4||(ay?0:4);by-=Math.sign(ay)*4}}const e=mk(s,s.boss,bx,by);e.m=1;e.z=1;s.en.push(e);occ[at(bx,by)]=e;ev&&ev.push({e:'shut'},{e:'boss',k:s.boss,id:e.i,x:bx,y:by})}


function clone(s){const o={...s};o.spells=s.spells.map(p=>({...p}));o.weapons=s.weapons.map(w=>({...w}));o.en=s.en.map(e=>({i:e.i,k:e.k,mu:e.mu||1,x:e.x,y:e.y,hp:e.hp,mh:e.mh,a:e.a,z:e.z,m:e.m,f:e.f||0,q:e.q||0,b:e.b||0,bd:e.bd||0,bw:e.bw||0,c:e.c||0,sl:e.sl||0,g:e.g||0,el:e.el||0,nx:e.nx||0,hd:e.hd||0,ns:e.ns||0,pz:e.pz||0,bn:e.bn||0,ic:e.ic||0,ub:e.ub||0,ck:e.ck||0,pd:e.pd||0,rv:e.rv||0,it:e.it||0}));
 o.loot=s.loot.slice();o.traps=s.traps.map(e=>({...e}));o.marks=s.marks.map(e=>({...e}));o.haz=s.haz.map(e=>({...e}));o.hurtBy={...s.hurtBy};o.dmgBy={...s.dmgBy};return o}


const cornerCut=(s,x,y,d)=>d>3&&(s.rocks.includes(at(x+DX[d],y))||s.rocks.includes(at(x,y+DY[d])));
function rollBlock(s,d){const x=s.x+DX[d]*2,y=s.y+DY[d]*2,a=x-DX[d],b=y-DY[d];if(!inb(x,y))return'out';if(s.rocks.includes(at(a,b))||s.rocks.includes(at(x,y))||cornerCut(s,s.x,s.y,d)||cornerCut(s,a,b,d))return'rock';return s.en.some(e=>e.hp>0&&e.x===x&&e.y===y)?'foe':null}

const deal=(s,n)=>s.ghost?[]:RL.shuffle(s,MOVES.filter(id=>!s.P.moves.includes(id)&&WHEN[id]<=whenOf(s.lq[0]))).slice(0,n);
const opens=(s,t)=>Array.from({length:s.P.open},(_,L)=>({t,L}));

const freeActions=s=>[...(s.phase==='play'?opens(s,'re'):[]),...[...Object.keys(s.P.bag).map(id=>({t:'wear',id})),...SLOT.map(k=>({t:'off',k}))].filter(a=>!gearWhy(s,a))];
function legalActions(s){
 if(s.phase==='learn')return s.offer.map(id=>({t:'key',id}));
 if(s.phase==='dead')return opens(s,'go');
 if(s.phase==='clear')return[...(s.L<LEVELS-1?[{t:'next'}]:[]),...opens(s,'re')];
 const o=[];for(let d=0;d<8;d++){const x=s.x+DX[d],y=s.y+DY[d];if(inb(x,y)&&!s.rocks.includes(at(x,y))&&!cornerCut(s,s.x,s.y,d))o.push({t:'m',d})}if(s.rollT<=0)for(let d=0;d<8;d++)if(!rollBlock(s,d))o.push({t:'d',d});o.push({t:'w'});return o}
const GEAR_A=['wear','off'];
function can(s,a){if(!a)return false;if(a.t==='kit')return!kitWhy(s,a.ids);if(GEAR_A.includes(a.t))return!gearWhy(s,a);if(a.t==='re')return(s.phase==='play'||s.phase==='clear')&&a.L>=0&&a.L<s.P.open&&a.L%1===0;return legalActions(s).some(b=>b.t===a.t&&b.d===a.d&&b.L===a.L&&b.id===a.id)}
function step(s,a){if(!can(s,a))throw Error('不合法的操作 '+JSON.stringify(a));
 const o=clone(s),ev=[];apply(o,a,ev);return{state:o,events:ev}}


function apply(s,a,ev){
 if(a.t==='key'){const at=s.lq[0];s.lq=s.lq.slice(1);const kit=take(s,a.id,at);s.offer=null;ev&&ev.push({e:'key',id:a.id,at,kit});next(s,ev);return}
 if(a.t==='kit'){kitDo(s,a.ids,ev);return}
 if(GEAR_A.includes(a.t)){gearDo(s,a,ev);goalCheck(s,[],ev);return}
 if(a.t==='re'||a.t==='go'){const q=a.t==='re'?settle(s,0):{P:s.P,info:s.end},n=startRun(q.P,a.L,nextSeed(s));for(const k of Object.keys(s))delete s[k];Object.assign(s,n);ev&&ev.push({e:'reborn',L:a.L,info:q.info});return}
 if(a.t==='next'){startLevel(s,s.L+1);s.deep=Math.max(s.deep,s.L*ROWS);ev&&ev.push({e:'go',L:s.L});return}
 const occ=new Array(N).fill(null);for(const e of s.en)occ[at(e.x,e.y)]=e;
 const cx={s,ev,occ,dead:[],kills:0,hurt:0,dx:0,dy:0,xp:0,full:[],xn:new Map(),dm:{},G:SLOT.some(k=>s.P.on[k])},M0=s.M;
 s.step++;s.t++;if(s.rollT>0)s.rollT--;
 if(cx.G)for(const k of SLOT)if(s.P.on[k]&&s.gat[k]===s.step){refit(s);ev&&ev.push({e:'gearOn',k,id:s.P.on[k]})}

 if(a.t==='m'){const nx=s.x+DX[a.d],ny=s.y+DY[a.d],o=occ[at(nx,ny)];
  s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;
  if(o){s.run=0;walked(cx,-1,a.d);ev&&ev.push({e:'bump',x:nx,y:ny});hit(cx,o,R(s.dm),'bump')}
  else{const x=s.x,y=s.y;s.x=nx;s.y=ny;follow(cx);walked(cx,1,a.d,x-cx.dx,y-cx.dy)}}
 else if(a.t==='d'){
  const x=s.x,y=s.y,o=occ[at(x+DX[a.d],y+DY[a.d])];s.run=(a.d===s.f&&s.run>0)?s.run+1:1;s.f=a.d;s.x=x+DX[a.d]*2;s.y=y+DY[a.d]*2;s.rollT=rollOf(s)-1;cx.roll=1;follow(cx);
  ev&&ev.push({e:'roll',x:x-cx.dx,y:y-cx.dy,tx:s.x,ty:s.y,over:o?o.i:null});if(has(s,'swiftboot'))glow(cx,'swiftboot');walked(cx,2,a.d,x-cx.dx,y-cx.dy)}
 else{s.run=0;walked(cx,0)}

 for(const e of s.en.filter(e=>e.b>0))if(e.b>0&&e.hp>0){e.b--;ev&&ev.push({e:'burn',id:e.i,x:e.x,y:e.y,n:e.bd,left:e.b});hit(cx,e,e.ck>0?R(e.bd*ST.crack):e.bd,e.bw,{dot:1});if(e.hp>0&&!e.b)e.bd=0}
 const nx=cx.nh?s.en.filter(e=>!(cx.nh[e.i]>=Math.max(1,Math.floor(e.mh/NEST.part)))):s.en,sv=nx.length<s.en.length?{...s,en:nx}:s;
 const now=castNow(sv),orb=!now&&orbAt(s,s.step)?s.weapons.find(w=>w.id===ORB):null;

 const T0=now?now.ch.t:-1,cv=cx.G&&(now?s.g.chg||s.g.cT===T0:s.g.chg&&s.weapons.every(w=>w.id===ORB))?has(s,'charge'):0,tk=now?((s.g.st||0)>=s.step?s.M.st||0:0)+((s.g.rv||0)>=s.step?s.M.rv||0:0):0,cm=(cv?1+GEAR.charge.v[cv-1]:1)+tk,up=w=>cm>1?{...w,m:cm}:w;let used=0;
 const shoot=(w,cs,d,els)=>{const T=[];cx.dm[w.id]=d;for(const c of cs){const e=occ[c];if(e&&e.hp>0){if(cx.G)T.push({e,x:e.x,y:e.y,pz:e.pz>0,ic:e.ic>0,bn:e.bn>0});cast(cx,e,d,w.id,els,1)}}return T};

 if(orb){const cs=targetCells(sv,orb,s.x,s.y,s.f);if(cs.length){const d=fireDmg(s,up(orb),0),more=cx.G?gearCells(s,orb):[];used=1;ev&&ev.push({e:'fire',w:ORB,cells:cs,d,els:[ORB],chain:{i:0,n:0}});const T=shoot(orb,cs,d,[ORB]);if(cx.G)gearHit(cx,orb,T,cs,more,0);blow(cx)}}
 if(now){
  const w=now.w,cN=now.ch,add=salvoOf(s,s.weapons.filter(x=>cN.ids.includes(x.id))),chain={i:cN.i,n:cN.ids.length},dv=cx.G&&s.g.dbl>=s.step?has(s,'stillrobe'):0,dbl=dv?GEAR.stillrobe.v[dv-1]:0;used=1;s.ch=cN;s.rdy={...s.rdy,[w.id]:s.step+beatOf(s,w.id)};
  if(ev&&cN.i===1&&chain.n>1)ev.push({e:'salvo',n:chain.n,add});
  {const df=WEAPONS[w.id],els=elsOf(s,w.id),d=fireDmg(s,up(w),add);
   if(dbl)setG(s,{dbl:0,dblCd:s.step+TUNE.sr-1});

   if(df.k==='drop'){const er=w.id==='trail'&&cx.G?has(s,'emberrod'):0,cs=cellsOf(w.id,shOf(w),s.x,s.y,s.f),life=df.life[shOf(w)-1]+(er?GEAR.emberrod.v[er-1]:0);cx.dm[w.id]=d;
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,life,els,chain});
    for(const c of cs)lay(s,c,{g:df.g,d,t:life,w:w.id,els});
    if(cx.G){for(const q of gearCells(s,w)){const k=q.id==='emberheart'?GEAR.emberheart.v[has(s,'emberheart')-1]:1;for(const c of q.c)lay(s,c,{g:df.g,d:R(d*k),t:life,w:w.id,els},k<1);proc(cx,q.id,q.c,null,w.id)}
     if(dbl)twice(cx,w,cs.map(c=>occ[c]),cs,dbl)}
   }else{const more=cx.G?gearCells(s,w):[];if(cx.G&&w.id==='bombard')pull(cx,w);const cs=targetCells(s,w,s.x,s.y,s.f);
    ev&&ev.push({e:'fire',w:w.id,cells:cs,d,els,chain});
    const T=shoot(w,cs,d,els);if(cx.G)gearHit(cx,w,T,cs,more,dbl);
    blow(cx);
    }}
 }
 if(tk)setG(s,{st:0,rv:0,...((s.g.st||0)>=s.step?{stC:s.step+11}:{})});
 if(cv&&used){if(s.g.chg)setG(s,{chg:0,run:0,cT:T0});proc(cx,'charge',[at(s.x,s.y)],null)}

 for(const t of s.traps){if(t.g==='mine'){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}else{const e=occ[at(t.x,t.y)];if(e&&e.hp>0){if(t.els)cast(cx,e,t.d,t.w,t.els,0,t.ex);else hit(cx,e,t.d,t.w)}}t.t--}
 blow(cx);shatter(cx);again(cx);pyre(cx);

 resolveHaz(cx);

 sear(cx);shatter(cx);pyre(cx);
 if(s.hp>0)enemies(cx);
 shatter(cx);pyre(cx);wear(s);
 if(s.hp>0&&s.t>NIGHT&&s.t%3===0){const n=R(s.mhp/HP0),real=Math.min(n,s.hp);s.hp-=n;s.taken+=n;cx.last=nameOf('night');s.by='night';s.hurtBy.night=(s.hurtBy.night||0)+n;ev&&ev.push({e:'hurt',n,real,k:'night',x:s.x,y:s.y})}
 for(const t of s.traps)if(t.g==='mine'&&t.t>0){const e=occ[at(t.x,t.y)];if(e&&e.hp>0)boom(cx,t)}
 s.traps=s.traps.filter(t=>t.t>0);
 const down=s.en.find(e=>e.m&&e.hp<=0);if(down)ev&&ev.push({e:'down',k:down.k,id:down.i,x:down.x,y:down.y});
 gateFall(cx);s.en=s.en.filter(e=>e.hp>0);if(a.t==='w'&&s.hp>0&&s.step>=s.g.dblCd&&has(s,'stillrobe'))setG(s,{dbl:s.step+TUNE.sr});
 if(s.hp>0){if(a.t==='w'&&s.M.st&&s.step>=(s.g.stC||0))setG(s,{st:s.step+3});if(a.t==='d'&&s.M.rv)setG(s,{rv:s.step+3})}
 if(s.hp>0){if(cx.kills&&s.M.hk){const v=r6((s.hkR||0)+s.mhp*s.M.hk*Math.min(TUNE.hkn,cx.kills)),n=Math.floor(v);s.hkR=r6(v-n);if(n)heal(s,n,ev,'hk')}if(cx.xp){const v=cx.xp*(100+Math.round(s.M.xp*100))+s.xpR;s.xpR=v%100;addXp(s,Math.floor(v/100),ev)}}
if(!s.ghost&&s.hp>0)useItem(cx);
 drop(cx);const stat=()=>{const a=M0,b=s.M;if(ev&&(a.atk!==b.atk||a.hp!==b.hp))ev.push({e:'stat',atk:[a.atk,b.atk],hp:[a.hp,b.hp]})};
 if(cx.kills>s.best)s.best=cx.kills;if(s.en.length>s.most)s.most=s.en.length;
 goalCheck(s,cx.dead,ev);
 if(s.hp<=0){stat();s.hp=0;s.phase='dead';s.res={win:false,reason:'被'+cx.last+(cx.last===nameOf('night')?'拖死':'打死'),stage:s.L+1};if(!s.ghost){const q=settle(s,1);s.P=q.P;s.end=q.info}ev&&ev.push({e:'over',info:s.end});return}

 spawn(cx);SCN.emerge(cx);

 if(s.boss&&!s.en.some(e=>e.m)){const L=s.L;s.loot=[];
  for(const e of s.en)ev&&ev.push({e:'flee',x:e.x,y:e.y,k:e.k});s.en=[];s.haz=[];s.marks=[];s.traps=[];s.clr=[...s.clr,L];s.lq=[];
  const run=s.P.runs+1,first=L?!s.P.won:!s.P.b1;s.P={...s.P,open:Math.max(s.P.open,Math.min(LEVELS,L+2)),b1:s.P.b1||(L===0?run:0),won:s.P.won||(L===LEVELS-1?run:0)};
  bossArt(cx,down?down.x:s.x,down?down.y:s.y);goalCheck(s,cx.dead,ev,1);if(L===LEVELS-1&&!s.ghost&&!s.P.fin)s.P={...s.P,fin:run};/**/ev&&ev.push({e:'clear',L,first:first?1:0,won:L===LEVELS-1?1:0});heal(s,Math.ceil(s.mhp*.35),ev);stat();s.phase='clear';return}
 SCN.cross(cx);
 stat();next(s,ev);if(!s.ghost)watch(s,ev)}

function next(s,ev){if(s.lq.length&&MOVES.some(id=>!s.P.moves.includes(id)&&WHEN[id]<=whenOf(s.lq[0]))){s.offer=deal(s,OFFER);s.phase='learn';ev&&ev.push({e:'learn',at:s.lq[0],offer:s.offer,kit:s.P.kit.length<KITMAX?1:0});return}s.lq=[];s.phase='play'}


function hazFollow(s,e){if(e.k==='shield')s.haz=s.haz.filter(h=>h.id!==e.i);
 if(e.k==='bomber')for(const h of s.haz)if(h.id===e.i){h.c=[];for(let j=e.y-1;j<=e.y+1;j++)for(let i=e.x-1;i<=e.x+1;i++)if(inb(i,j))h.c.push(at(i,j));h.g={...h.g,x:e.x+s.cx,y:e.y+s.cy}}}
function shove(cx,x0,y0,dir,list){const{s,occ,ev}=cx,m=e=>cheb(e.x,e.y,x0,y0);
 for(const e of list.filter(e=>e.hp>0&&!ENEMIES[e.k].boss&&!ENEMIES[e.k].fix).sort((a,b)=>dir*(m(b)-m(a))||a.i-b.i)){const dx=e.x-x0,dy=e.y-y0,r=Math.max(abs(dx),abs(dy));if(!r)continue;
  const x=e.x+dir*(abs(dx)*12>=r*5||dir<0?Math.sign(dx):0),y=e.y+dir*(abs(dy)*12>=r*5||dir<0?Math.sign(dy):0),c=at(x,y);if(!inb(x,y)||occ[c]||s.rocks.includes(c)||(x===s.x&&y===s.y))continue;
  ev&&ev.push({e:'shove',id:e.i,x:e.x,y:e.y,tx:x,ty:y});occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[c]=e;
  hazFollow(s,e)}}

function useItem(cx){const{s,ev}=cx;SCN.horn(cx);const I=s.map.items;if(!I)return;const X=s.cx+s.x,Y=s.cy+s.y,set=(i)=>{s.map={...s.map,items:s.map.items.map((q,k)=>k===i?{...q,open:1}:q)}};
 for(const e of cx.dead)if(e.k==='nest'&&e.it&&!I[e.it-1].open){set(e.it-1);ev&&ev.push({e:'item',k:'nest',x:e.x,y:e.y,t:'怪巢拆了，掉神器'})}
 const i=I.findIndex(q=>!q.open&&q.k!=='nest'&&q.x===X&&q.y===Y);if(i<0)return;const k=I[i].k;set(i);if(k==='altar'){heal(s,s.mhp-s.hp,ev);ev&&ev.push({e:'item',k,x:s.x,y:s.y,t:'祭壇：血回滿'})}
 else{s.got=s.got.map(o=>({...o}));const n=give(cx,s.L,4,()=>tierPick(s,s.L,LEGP.chest,()=>anyArt(s,s.L)),s.x,s.y,'chest');ev&&ev.push({e:'item',k,x:s.x,y:s.y,n,t:'寶箱：拿到 '+n+' 個神器'});gained(cx)}}
function addXp(s,v,ev){if(!v)return;s.xp+=v;s.xpAll+=v;ev&&ev.push({e:'xp',n:v});
 while(s.xp>=s.need){s.xp-=s.need;const was=ev&&statsOf(s);s.lv++;s.need=need(s.lv);refit(s);if(ev){const q=statsOf(s);ev.push({e:'up',lv:s.lv,d0:was.total,d1:q.total,h0:was.mhp,h1:q.mhp})}heal(s,Math.ceil(s.mhp*TUNE.up),ev)}}
function heal(s,n,ev,src){const o=s.hp;s.hp=Math.min(s.mhp,s.hp+n);if(ev&&s.hp>o){const q={e:'heal',n:s.hp-o};if(src)q.src=src;ev.push(q)}}
function freeze(s,e,z){if(ENEMIES[e.k].fix)return;e.z=Math.max(e.z,z);s.haz=s.haz.filter(h=>h.id!==e.i);if(e.k==='bomber'||e.k==='boar'||e.k==='frog')e.a=0}


function relOf(e,w,els){const y=typeOf(e.k);if(!y)return null;if(w===y.res&&!e.c)return'resist';return els.includes(y.weak)?'weak':null}




function cast(cx,e,n,w,els,direct,gg){const{s,ev}=cx,rel=relOf(e,w,els),wk=rel==='weak'?typeOf(e.k).weak:null,z=direct&&rel!=='resist'&&WEAPONS[w].z||0,cr=wk==='bombard'&&!e.c,sk=rel!=='resist'&&ST_OF[w];
 const ck=e.ck>0?ST.crack:1;
 if(rel==='resist'||ck>1)n=R(n*ck*(rel==='resist'?.5:1));
 if(cr)e.c=1;
 if(wk==='trail')ignite(cx,e,R(n/2),w);
 const g1=R(s.dm*gapOf(s.weapons.find(q=>q.id===w)||{id:w}));if(direct&&n>g1&&shielded(s,e)){ev&&ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=g1}
 hit(cx,e,n,w,{rel,els,ck:ck>1?1:0,g:gg?1:0});if(e.hp<=0){if(wk&&wk!=='trail')(cx.spill||(cx.spill=[])).push({k:wk,x:e.x,y:e.y,id:e.i});return}
 if(sk)afflict(cx,e,sk,w);
 if(ENEMIES[e.k].boss||ENEMIES[e.k].fix)return;
 if(cr||(rel==='resist'&&els.includes(typeOf(e.k).weak))){e.c=1;ev&&ev.push({e:'crack',id:e.i,x:e.x,y:e.y,brk:cr?0:1})}
 if(z||wk==='frost'){freeze(s,e,z+(w==='frost'?helmV(s,'frosthelm'):0)+(wk==='frost'?z?1:2:0));e.ic=e.z;ev&&ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}
 if(wk==='bolt'){const had=s.haz.some(h=>h.id===e.i);s.haz=s.haz.filter(h=>h.id!==e.i);e.a=e.k==='mage'?6:0;ev&&ev.push({e:'stop',id:e.i,x:e.x,y:e.y,had:had?1:0})}
 if(w==='cannon'&&sk)(wk?(cx.blow||(cx.blow=[])):(cx.puff||(cx.puff=[]))).push(e)}


const glow=(cx,id)=>{if(cx.ev&&!cx.ev.some(v=>v.e==='proc'&&v.id===id))cx.ev.push({e:'proc',id,cells:[],from:null,w:null})};
function afflict(cx,e,k,w,short){const{s,ev}=cx,E=ENEMIES[e.k],big=E.boss||E.fix;if(E.boss&&k!=='pz'||E.fix&&(k==='ic'||k==='ub'))return;const n=short?ST.steps:stLen(s,STATUS[k].by);e[k]=n;ev&&ev.push({e:'st',id:e.i,x:e.x,y:e.y,k,n});if(!short&&has(s,ST_HAT[k]||''))glow(cx,ST_HAT[k]);
 if(k==='pz'){const h=s.haz.find(h=>h.id===e.i);if(!h)e.pd=1;else if(big){h.t++;e.pd=0;ev&&ev.push({e:'late',id:e.i,x:e.x,y:e.y})}else{s.haz=s.haz.filter(h=>h.id!==e.i);e.a=e.k==='mage'?6:0;e.pd=0;ev&&ev.push({e:'stop',id:e.i,x:e.x,y:e.y,had:1})}}}

function sear(cx){const{s,ev}=cx,N=ST.burn*s.dm*(s.M.w.trail||1);for(const e of s.en.filter(e=>e.bn>0&&e.hp>0))if(e.hp>0){const n=R(N*(e.ck>0?ST.crack:1));ev&&ev.push({e:'sear',id:e.i,x:e.x,y:e.y,n,left:e.bn-1});hit(cx,e,n,'trail',{dot:1})}}
function wear(s){for(const e of s.en)if(e.hp>0)for(const k of ST_KEYS)if(e[k]>0&&!--e[k]&&k==='pz')e.pd=0}
function ignite(cx,e,d,w){e.b=2;if(d>=e.bd){e.bd=d;e.bw=w}cx.ev&&cx.ev.push({e:'ignite',id:e.i,x:e.x,y:e.y,d:e.bd})}

function gust(cx,e,n){const{s,occ}=cx;for(let k=0;k<n;k++){const dx=e.x-s.x,dy=e.y-s.y,r=Math.max(abs(dx),abs(dy));if(!r)return 0;const x=e.x+(abs(dx)*12>=r*5?Math.sign(dx):0),y=e.y+(abs(dy)*12>=r*5?Math.sign(dy):0),c=at(x,y);if(!inb(x,y))return 0;if(occ[c]||s.rocks.includes(c))return 1;occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[c]=e;hazFollow(s,e)}return 0}
function slam(cx,e){const{s}=cx;freeze(s,e,1);hit(cx,e,R(2*s.dm*(s.M.w.cannon||1)*(e.ck>0?ST.crack:1)),'cannon',{dot:1})}
function blow(cx){const P=spillOver(cx),L=cx.blow||[];cx.blow=null;const{s,ev}=cx,q={...cx,ev:null},m=e=>cheb(e.x,e.y,s.x,s.y),w=helmV(s,'siegehelm','w');
 for(const{e,d}of P){if(L.includes(e))continue;const x=e.x,y=e.y;shove(q,d.x,d.y,1,[e]);ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y,from:d.id})}
 for(const e of L.filter(e=>e.hp>0).sort((a,b)=>m(b)-m(a)||a.i-b.i)){const x=e.x,y=e.y;const b=gust(cx,e,4+w);ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y});if(b)slam(cx,e)}
 const F=cx.puff||[];cx.puff=null;if(w&&F.length+L.length)glow(cx,'siegehelm');
 for(const e of F.filter(e=>e.hp>0&&!L.includes(e)).sort((a,b)=>m(b)-m(a)||a.i-b.i)){const x=e.x,y=e.y,b=gust(cx,e,3+w);if(e.x!==x||e.y!==y)ev&&ev.push({e:'blow',id:e.i,x,y,tx:e.x,ty:e.y,st:1});if(b)slam(cx,e)}}

function spillOver(cx){const D=cx.spill,P=[];if(!D)return P;cx.spill=null;const{s,ev,occ}=cx,seen=new Set();
 for(const d of D)for(let j=d.y-1;j<=d.y+1;j++)for(let i=d.x-1;i<=d.x+1;i++){const e=inb(i,j)&&occ[at(i,j)];if(!e||e.hp<=0||seen.has(d.k+e.i))continue;if(ENEMIES[e.k].boss||ENEMIES[e.k].fix)continue;seen.add(d.k+e.i);
  if(d.k==='frost'){freeze(s,e,1);e.ic=e.z;ev&&ev.push({e:'st',id:e.i,x:i,y:j,k:'ic',n:e.ic},{e:'ice',id:e.i,x:i,y:j,z:e.z,from:d.id})}
  else if(d.k==='bolt'){const had=s.haz.some(h=>h.id===e.i);if(had)freeze(s,e,0);if(e.k==='mage')e.a=6;else if(e.k==='shaman')e.a=0;ev&&ev.push({e:'stop',id:e.i,x:i,y:j,had:had?1:0,from:d.id})}
  else if(d.k==='cannon')P.push({e,d});
  else if(d.k==='bombard'&&ENEMIES[e.k].ty==='shell'&&!e.c){e.c=1;ev&&ev.push({e:'crack',id:e.i,x:i,y:j,from:d.id})}}
 return P}

const shielded=(s,e)=>{if(e.k!=='shield'||e.c)return false;const dx=s.x-e.x,dy=s.y-e.y,p=dx*ux(e.f)+dy*uy(e.f);return p>0&&p*p>=.58682*(dx*dx+dy*dy)};
const faceTo=(s,e,tie)=>{const dx=s.x-e.x,dy=s.y-e.y;return abs(dx)>abs(dy)?(dx>0?1:3):abs(dy)>abs(dx)?(dy>0?2:0):tie===undefined?(dy>0?2:0):tie};

const weaponOf=(s,id)=>s.weapons.find(w=>w.id===id)||{id,lv:1};
const proc=(cx,id,cells,from,w)=>{if(cx.ev&&cells.length)cx.ev.push({e:'proc',id,cells,from:from===undefined?null:from,w:w||null})};

const unitDmg=(s,w)=>fireDmg(s,w,0)/gapOf(w);
function extra(cx,e,w,p,st,d,one){if(!e||e.hp<=0)return 0;const{s,ev,xn}=cx,c=xn.get(e.i)||0;if(c>=TUNE.gmax)return 0;xn.set(e.i,c+1);const rel=relOf(e,w,[w]),no=rel==='resist',ck=e.ck>0;
 let n=R((one?unitDmg(s,weaponOf(s,w)):d||cx.dm[w]||fireDmg(s,weaponOf(s,w),0))*p*(ck?ST.crack:1)*(no?.5:1));if(rel==='weak'&&w==='trail')ignite(cx,e,R(n/2),w);
 const g1=R(s.dm*(one?1:gapOf(weaponOf(s,w))));if(n>g1&&shielded(s,e)){ev&&ev.push({e:'guard',id:e.i,x:e.x,y:e.y,f:e.f,n,w});n=g1}
 hit(cx,e,n,w,{rel:no||w==='trail'?rel:null,els:[w],ck:ck?1:0,g:1,x:1});if(e.hp<=0||no||!st)return 1;afflict(cx,e,st,w,one);if(ENEMIES[e.k].boss||ENEMIES[e.k].fix)return 1;
 if(st==='ic'){freeze(s,e,one?2:WEAPONS.frost.z+helmV(s,'frosthelm'));e.ic=e.z;ev&&ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}
 if(st==='ub'){const q=cx.puff||(cx.puff=[]);if(!q.includes(e))q.push(e)}return 1}

const extras=(cx,L,w,p,st,d,one)=>{const c=[];for(const e of L){if(!e||e.hp<=0)continue;const k=at(e.x,e.y);if(extra(cx,e,w,p,st,d,one))c.push(k)}return c};

function gearHit(cx,w,T,cs,more,dbl){const{s,occ}=cx,id=w.id,got=new Set(T.map(t=>t.e)),me=at(s.x,s.y),v=k=>{const n=has(s,k);return n?GEAR[k].v[n-1]:0};
 for(const q of more){const G=GEAR[q.id],p=G.p||v(q.id),L=q.c.map(c=>occ[c]).filter(e=>e&&e.hp>0);extras(cx,L,id,p,q.id==='chainrod'?'pz':null);for(const e of L)got.add(e);proc(cx,q.id,q.c,me,id)}

 const jump=(k,t,w2,st,f,d)=>{const L=closest(s,t.x,t.y,v(k),got,GEAR[k].r,f);for(const e of L)got.add(e);proc(cx,k,extras(cx,L,w2,GEAR[k].p,st,d),at(t.x,t.y),id)},near=f=>T.filter(f).sort((a,b)=>(abs(a.x-s.x)+abs(a.y-s.y))-(abs(b.x-s.x)+abs(b.y-s.y))||a.e.i-b.e.i)[0];
 if(['bolt','spear','crossbow'].includes(id)&&v('conductor')){const t=near(()=>1);if(t)jump('conductor',t,id,id==='bolt'?'pz':null)}
 if(id===ORB&&v('ricochet'))for(const t of T)jump('ricochet',t,id,null);
 if(id==='hammer'&&v('frostmaul')){const t=near(()=>1);if(t)proc(cx,'frostmaul',extras(cx,ring8(t.x,t.y).map(c=>occ[c]).filter(e=>e!==t.e),id,v('frostmaul')),at(t.x,t.y),id)}
 if(dbl)twice(cx,w,WEAPONS[id].k==='near'?T.map(t=>t.e):cs.map(c=>occ[c]),cs,dbl)}
function twice(cx,w,L,cs,p){extras(cx,L,w.id,p,ST_OF[w.id]||null);proc(cx,'stillrobe',cs,at(cx.s.x,cx.s.y),w.id)}

function lay(s,c,o,weak,long){if(s.rocks.includes(c))return;const x=c%W,y=(c/W)|0;let q=null;for(const t of s.traps)if(t.x===x&&t.y===y&&t.g===o.g){q=t;break}
 if(!q){q={x,y,...o};if(weak)q.ex=1;s.traps.push(q);return}if(!long&&o.d>=q.d){q.d=o.d;q.w=o.w;q.els=o.els;if(weak)q.ex=1;else delete q.ex}q.t=Math.max(q.t,o.t)}

function pull(cx,w){const{s}=cx,n=has(s,'magnet');if(!n)return;const a=cellsOf(w.id,shOf(w),s.x,s.y,s.f),r=GEAR.magnet.v[n-1],x=s.x+3*DX[s.f],y=s.y+3*DY[s.f],L=s.en.filter(e=>e.hp>0&&!e.el&&e.k!=='golem'&&!ENEMIES[e.k].boss&&!a.includes(at(e.x,e.y))&&a.some(c=>cheb(c%W,(c/W)|0,e.x,e.y)<=r)),was=L.map(e=>at(e.x,e.y));
 shove(cx,x,y,-1,L);proc(cx,'magnet',L.filter((e,i)=>at(e.x,e.y)!==was[i]).map(e=>at(e.x,e.y)),inb(x,y)?at(x,y):null,w.id)}

function shatter(cx){const D=cx.ice;if(!D)return;cx.ice=null;const{s,occ}=cx,n=has(s,'iceshard');cx.shat=1;if(n)for(const d of D)proc(cx,'iceshard',extras(cx,ring8(d.x,d.y).map(c=>occ[c]),'frost',GEAR.iceshard.v[n-1],'ic',0,1),at(d.x,d.y),'frost');cx.shat=0}

function pyre(cx){const K=cx.pyre;if(!K||cx.pyred)return;cx.pyre=null;const{s}=cx,n=has(s,'pyrering'),G=GEAR.pyrering;cx.pyred=1;if(n)proc(cx,'pyrering',extras(cx,closest(s,K.x,K.y,G.v[n-1],new Set(),G.r),'trail',G.p,'bn',K.n),at(K.x,K.y),'trail')}

function again(cx){const{s,occ}=cx,n=cx.cut&&!cx.cutd?has(s,'chainblade'):0;if(!n)return;cx.cutd=1;const cs=cellsOf(cx.cut,shOf(weaponOf(s,cx.cut)),s.x,s.y,s.f);extras(cx,cs.map(c=>occ[c]),cx.cut,GEAR.chainblade.v[n-1]);proc(cx,'chainblade',cs,at(s.x,s.y),cx.cut)}

const SHOT=['archer','marshal'];
function thorns(cx){const{s,occ}=cx,n=has(s,'thornmail');if(!n)return;cx.thorn=1;extras(cx,ring8(s.x,s.y).map(c=>occ[c]),ORB,GEAR.thornmail.v[n-1],null,0,1);proc(cx,'thornmail',ring8(s.x,s.y),at(s.x,s.y),ORB)}

function walked(cx,how,d,x,y){const{s,occ}=cx,g=s.g;if(!cx.G){if(how>0&&(g.wait||g.run))setG(s,{wait:0,run:0});if(how===0)setG(s,{wait:g.wait+1});return}
 const c=how===1&&has(s,'charge'),run=c?Math.min(GEAR.charge.k,g.rd===d&&g.run>0?g.run+1:1):0;setG(s,{run,rd:d===undefined?-1:d,chg:run>=GEAR.charge.k?1:g.chg,wait:how===0?g.wait+1:how>0?0:g.wait});
 if(how===0){const n=s.g.wait===1?has(s,'rootboot'):0;cx.root=n?GEAR.rootboot.v[n-1]:0}
 if(how<1)return;let n=has(s,'shadow');
 if(n){const w=s.P.kit.includes('dagger')?'dagger':'sword';extras(cx,ring8(x,y).map(c=>occ[c]),w,GEAR.shadow.v[n-1],null,0,1);proc(cx,'shadow',ring8(x,y),inb(x,y)?at(x,y):null,w)}
 if(how===1&&(n=has(s,'firestep'))&&inb(x,y)){const w=weaponOf(s,'trail');lay(s,at(x,y),{g:'fire',d:fireDmg(s,w,0),t:GEAR.firestep.v[n-1],w:'trail',els:['trail']},0,1);proc(cx,'firestep',[at(x,y)],null,'trail')}
 if(how===2&&(n=has(s,'shadowcloak'))){const c=[];for(const k of ring8(s.x,s.y)){const e=occ[k];if(e&&e.hp>0&&!ENEMIES[e.k].boss&&!ENEMIES[e.k].fix){freeze(s,e,GEAR.shadowcloak.v[n-1]);c.push(k);cx.ev&&cx.ev.push({e:'ice',id:e.i,x:e.x,y:e.y,z:e.z})}}proc(cx,'shadowcloak',c,at(s.x,s.y))}}

function hit(cx,e,n,w,m={}){const{s,ev}=cx;if(m.x&&CHK.on){const k=cx.xc||(cx.xc=new Map()),n=(k.get(e.i)||0)+1;k.set(e.i,n);CHK.max=Math.max(CHK.max,n);if(n>TUNE.gmax)throw Error('附加傷害超過上限')}if(e.k==='nest'){const N=cx.nh||(cx.nh={}),left=Math.max(1,Math.floor(e.mh/NEST.part))-(N[e.i]||0);if(left<=0)return;n=Math.min(n,left);N[e.i]=(N[e.i]||0)+Math.min(n,e.hp)}/**/const o=Math.min(n,e.hp);e.hp-=n;s.dmgBy[w]=Math.min(MAXN,(s.dmgBy[w]||0)+o);if(o>s.big&&!m.chain)s.big=o;if(ev){const h={e:'hit',id:e.i,x:e.x,y:e.y,n,real:o,chain:m.chain?1:0,w,rel:m.rel||null,els:m.els||[]};if(m.dot)h.dot=1;if(m.ck)h.ck=1;if(m.g)h.g=1;ev.push(h)}if(ev&&ENEMIES[e.k].boss&&e.hp>0&&e.hp<=e.mh*LOW&&e.hp+n>e.mh*LOW)ev.push({e:'low',id:e.i,k:e.k,x:e.x,y:e.y});if(e.sl){e.sl=0;ev&&e.hp>0&&ev.push({e:'wake',id:e.i,k:e.k,x:e.x,y:e.y,by:'hit'})}if(e.hp<=0){cx.kn=n;die(cx,e,w,m)}}
function die(cx,e,w,m={}){const{s,ev,occ}=cx,c=at(e.x,e.y);if(occ[c]===e)occ[c]=null;if(!cx.shat&&e.ic>0&&has(s,'iceshard'))(cx.ice||(cx.ice=[])).push({x:e.x,y:e.y});if(!m.g&&cx.G){if(!m.chain&&!cx.pyre&&(w==='trail'||w==='dagger'||w==='sword')&&has(s,'pyrering'))cx.pyre={x:e.x,y:e.y,n:cx.kn};if(KIND[w]==='slash'&&!m.dot&&!m.chain&&!cx.cut)cx.cut=w}s.kills++;cx.kills++;
 ev&&ev.push({e:'die',id:e.i,x:e.x,y:e.y,k:e.k,w});
 if(!e.nx)cx.xp+=ENEMIES[e.k].x;if(e.g&&!s.ghost){const r=zoneRow(s,e.g-1),c=cx.cm||(cx.cm={});e.cm=c[r]||(c[r]=s.map.lock?1:TUNE.cm[lvOf(s,r)])}cx.dead.push(e);
 if(s.haz.length)s.haz=s.haz.filter(h=>h.id!==e.i);
 if(e.b>0||e.bd>0){const d=e.bd,by=e.bw;e.b=e.bd=0;ev&&ev.push({e:'flame',id:e.i,x:e.x,y:e.y,n:d});
  for(let j=e.y-1;j<=e.y+1;j++)for(let i=e.x-1;i<=e.x+1;i++)if(inb(i,j)){const q=occ[at(i,j)];if(q&&q!==e&&q.hp>0){if(ENEMIES[q.k].ty==='fur')ignite(cx,q,R(d/2),by);hit(cx,q,d,by,{dot:1,g:m.g})}}}
 if(e.k==='splitter')for(let k=0,d=0;d<4&&k<2;d++){const x=e.x+DX[d],y=e.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){k++;const b=mk(s,'slime',x,y);b.z=1;s.en.push(b);occ[at(x,y)]=b}}
 if(e.k==='bomber'){ev&&ev.push({e:'boom',x:e.x,y:e.y,by:'you'});area(cx,e.x,e.y,1,R(BOOM*TUNE.U*TUNE.hp*e.mu),w,{chain:1,g:m.g})}}
function area(cx,x,y,r,n,w,m){
 for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(inb(i,j)){const e=cx.occ[at(i,j)];if(e&&e.hp>0)hit(cx,e,n,w,m)}}
function boom(cx,t){t.t=0;cx.ev&&cx.ev.push({e:'boom',x:t.x,y:t.y,by:'you'});area(cx,t.x,t.y,1,t.d,t.w)}

const HP_MUL=.7;
const HPK={all:.56},
hpOf=(k,mu)=>{const E=ENEMIES[k];const v=E.hp*HPK.all*(E.boss?TUNE.bh:TUNE.hp*(k==='mage'?1:HP_MUL))*mu*TUNE.U;return k==='nest'?R(v/NEST.part)*NEST.part:R(v)};
function mk(s,k,x,y){const mu=ENEMIES[k].boss?TUNE.b[s.L]:mulAt(s.L,rowAt(s,s.cx+x,s.cy+y)),hp=hpOf(k,mu),e={i:s.nid++,k,mu,x,y,hp,mh:hp,a:0,z:0,m:0,f:0,q:0,b:0,bd:0,bw:0,c:0,sl:0,g:0,nx:0,hd:0,ns:0,pz:0,bn:0,ic:0,ub:0,ck:0,pd:0};if(k==='shield')e.f=faceTo(s,e);return e}
function hurt(cx,n,k,x,y,red){const{s,ev}=cx;if(s.hp<=0)return;
 if(cx.roll&&!red){ev&&ev.push({e:'dodge',k,x,y,n});return}
 if(cx.root&&!red)n=Math.max(1,Math.round(n*cx.root));
 const cap=s.map.lock?1:TUNE.cap[s.boss?3:lvOf(s,rowOf(s,s.y))];if(cap<1)n=Math.min(n,Math.max(0,Math.floor(s.mhp*cap)-cx.hurt));if(n<=0)return;
 const real=Math.min(n,s.hp);s.hp-=n;s.taken+=n;cx.hurt+=n;cx.last=nameOf(k);s.by=k;s.hurtBy[k]=(s.hurtBy[k]||0)+n;ev&&ev.push({e:'hurt',n,real,k,x,y});if(cx.G&&s.hp>0&&!cx.thorn&&(!red||SHOT.includes(k)))thorns(cx)}
const dmgOf=(s,e)=>{const E=ENEMIES[e.k];return E.d?R((E.d+STAGES[s.L].add)*e.mu*TUNE.U*TUNE.at*(1-dfOf(s))):0};

const MAXT=4;
function resolveHaz(cx){const{s,occ,ev}=cx;if(!s.haz.length)return;const now=[];const keep=[];for(const h of s.haz){h.t--;(h.t<=0?now:keep).push(h)}s.haz=keep;const me=at(s.x,s.y);
 for(const h of now){const src=s.en.find(e=>e.i===h.id);if(!src||src.hp<=0)continue;
  ev&&ev.push({e:'blast',k:h.k,c:h.c,g:h.g,x:src.x,y:src.y});
  const on=h.c.includes(me);if(on)hurt(cx,h.d,h.k,src.x,src.y,1);
  if(h.k==='bomber'){src.hp=0;occ[at(src.x,src.y)]=null;ev&&ev.push({e:'boom',x:src.x,y:src.y,by:'foe'});area(cx,src.x,src.y,1,R(BOOM*TUNE.U*TUNE.hp*src.mu),'bump',{chain:1});
   if(!src.nx)cx.xp+=1}
  if(h.k==='shield')src.z=1;
  if(h.k==='frog'){const c=h.c[0],ox=src.x,oy=src.y;let to=on?-1:c;if(on){let b=1e9;for(let d=0;d<8;d++){const x=s.x+DX[d],y=s.y+DY[d],q=at(x,y),v=abs(x-ox)+abs(y-oy);if(inb(x,y)&&(!occ[q]||occ[q]===src)&&!s.rocks.includes(q)&&v<b){b=v;to=q}}}
   if(to>=0&&!occ[to]&&to!==me&&!s.rocks.includes(to)){occ[at(ox,oy)]=null;src.x=to%W;src.y=(to/W)|0;occ[to]=src}
   const got=on;src.a=got?2:1;src.z=1;ev&&ev.push({e:'hop',id:src.i,x:ox,y:oy,tx:src.x,ty:src.y,hit:got?1:0});if(!got&&ev)ev.push({e:'daze',id:src.i,x:src.x,y:src.y})}
  if(h.k==='boar'||h.k==='tusk'){let to=-1;for(const c of h.p){if(c===me||s.rocks.includes(c))break;if(!occ[c])to=c}
   if(to>=0){occ[at(src.x,src.y)]=null;src.x=to%W;src.y=(to/W)|0;occ[to]=src}src.a=h.k==='boar'?3:0;src.z=1}}}

function enemies(cx){const{s,occ,ev}=cx;const D=dist(s),px=s.x,py=s.y,rock=s.rocks;
 let bites=0,aims=0;const nk=e=>Math.min(9,d2(e.x,e.y,px,py))*1e6+e.i;
 const bk=[];for(const e of s.en)if(e.hp>0){const q=D[at(e.x,e.y)]+1;(bk[q]||(bk[q]=[])).push(e)}const list=[];for(let q=0;q<bk.length;q++){const b=bk[q];if(b){for(let i=1;i<b.length;i++){const e=b[i];let j=i-1;while(j>=0&&nk(b[j])>nk(e)){b[j+1]=b[j];j--}b[j+1]=e}for(const e of b)list.push(e)}}
 const free=(x,y)=>inb(x,y)&&!occ[at(x,y)]&&!(x===px&&y===py)&&D[at(x,y)]!==-2;
 const go=(e,x,y)=>{occ[at(e.x,e.y)]=null;e.x=x;e.y=y;occ[at(x,y)]=e};
 const hop=(e,x,y)=>{const mx=(e.x+x)/2,my=(e.y+y)/2;return isWall(s,Math.floor(mx),Math.floor(my))||isWall(s,Math.ceil(mx),Math.ceil(my))};
 const adj=e=>D[at(e.x,e.y)]===1,X0=s.cx,Y0=s.cy,red=(t,g,f,bx,by)=>{const c=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(D[at(x,y)]!==-2&&inG(g,x-bx,y-by,f))c.push(at(x,y));return c};

 const walk=e=>{const d0=D[at(e.x,e.y)];if(d0<0)return false;const q=(e.i*5)%8,sx=px+DX[q]*2,sy=py+DY[q]*2,near=d0<=7;let bx=-1,by,bs=near?d0*3+d2(e.x,e.y,sx,sy)*.35+1:1e9;
  for(let k=0;k<8;k++){const d=(k+e.i)&7,x=e.x+DX[d],y=e.y+DY[d];if(!free(x,y)||d>3&&(D[at(x,e.y)]===-2||D[at(e.x,y)]===-2))continue;const v=D[at(x,y)];if(v<0||v>d0+(near?0:1))continue;const sc=v*3+(near?d2(x,y,sx,sy)*.35:v===d0?2:d2(x,y,px,py)*.01);if(sc<bs){bs=sc;bx=x;by=y}}
  if(bx>=0){go(e,bx,by);return true}return false};
 const late=e=>{if(!e.pd)return false;e.pd=0;if(e.k==='golem'||e.k==='bat')e.a=1;ev&&ev.push({e:'late',id:e.i,x:e.x,y:e.y});return true};
 const atk=e=>{if(e.q||!e.m&&bites>=4||late(e))return;bites++;const n=dmgOf(s,e);hurt(cx,n,e.k,e.x,e.y);};

 const sight=e=>!e.q&&!blocked(rock,e.x,e.y,px,py);
 const lane=(e,w,len)=>{const dx=px-e.x,dy=py-e.y,l=Math.sqrt(dx*dx+dy*dy)||1,X=dx/l,Y=dy/l,p=[];let b=0;for(let k=1;k<=len;k++){const x=Math.round(e.x+X*k),y=Math.round(e.y+Y*k);if(!inb(x,y)||D[at(x,y)]===-2)break;b=k;if(!p.includes(at(x,y)))p.push(at(x,y))}const c=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(D[at(x,y)]===-2||x===e.x&&y===e.y)continue;const u=(x-e.x)*X+(y-e.y)*Y,v=-(x-e.x)*Y+(y-e.y)*X,o=u<0?u:u>b?u-b:0;if(o*o+v*v<=w*w+1e-9)c.push(at(x,y))}return{c,p,g:{t:'l',x:e.x+X0,y:e.y+Y0,ux:X,uy:Y,a:0,b,w}}};
 const disc=(x,y,r)=>({c:red(0,cir(r),0,x,y),g:{t:'c',x:x+X0,y:y+Y0,r,o:0}});

 const out=(c,T)=>{const all=[...s.haz,{c,t:T}];let end=0;for(const h of all)end=Math.max(end,h.t);let q=[at(px,py)];for(let k=1;k<=end;k++){const red=new Uint8Array(N),nx=[];for(const h of all)if(h.t===k)for(const z of h.c)red[z]=1;
   for(const z of q)for(let m=0;m<9;m++){const x0=z%W,y0=(z/W)|0,x=x0+(m<8?DX[m]:0),y=y0+(m<8?DY[m]:0),o=at(x,y);if(m>3&&m<8&&inb(x,y)&&(D[at(x,y0)]===-2||D[at(x0,y)]===-2))continue;if(inb(x,y)&&D[o]!==-2&&!red[o]){red[o]=1;nx.push(o)}}if(!nx.length)return false;q=nx}return true};
 const warn=(e,Z,t,p)=>{const c=Z.c;let T=t+(e.pd?1:0);while(T<=MAXT&&!out(c,T))T++;if(T>MAXT)return false;late(e);const h={id:e.i,k:e.k,c,t:T,d:dmgOf(s,e)};h.g=Z.g;if(p)h.p=p;s.haz.push(h);return true};
 for(const e of list){if(e.hp<=0||s.hp<=0)continue;if(e.sl){if(d2(e.x,e.y,px,py)<=WAKE*WAKE){e.sl=0;ev&&ev.push({e:'wake',id:e.i,k:e.k,x:e.x,y:e.y,by:'near'})}continue}if(e.z>0){e.z--;if(e.q)e.q--;continue}
  const d=D[at(e.x,e.y)]<0?99:D[at(e.x,e.y)];
  switch(e.k){
  case'slime':case'splitter':if(adj(e))atk(e);else walk(e);break;
  case'wolf':if(adj(e)){atk(e);break}walk(e);if(adj(e))atk(e);else walk(e);break;
  case'golem':e.a^=1;if(e.a)break;if(adj(e))atk(e);else walk(e);break;
  case'bat':e.a^=1;if(e.a)break;if(adj(e)){atk(e);break}walk(e);if(!adj(e))walk(e);break;
  case'archer':{if(e.a>0)e.a--;if(aims<2&&sight(e)&&d2(e.x,e.y,px,py)<=49&&e.a<=0&&warn(e,lane(e,.45,7),1)){e.a=5;aims++}else if(d>3&&!e.hd)walk(e);break}
  case'nest':if(++e.a%NEST.every===0)(cx.brood||(cx.brood=[])).push(e);break;
  case'horn':break;
  case'boar':{if(s.haz.some(h=>h.id===e.i))break;if(e.a>0)e.a--;const c=sight(e)&&d>1&&d<=7&&e.a<=0?lane(e,.45,7):null;if(c&&c.p.length&&warn(e,c,1,c.p));else if(adj(e))atk(e);else walk(e);break}
  case'bomber':if(e.a)break;if(d2(e.x,e.y,px,py)<=6.25&&!e.q&&warn(e,disc(e.x,e.y,1.5),2))e.a=1;else walk(e);break;
  case'mage':if(e.a>0)e.a--;if(d<=7&&e.a<=0&&!e.q&&warn(e,disc(px,py,1.5),2))e.a=6;else if(d>4&&s.step&1)walk(e);break;
  case'shaman':if(++e.a>=3){e.a=0;let n=0;const got=[];for(const o of s.en)if(o!==e&&o.hp>0&&o.hp<o.mh&&!ENEMIES[o.k].boss&&d2(o.x,o.y,e.x,e.y)<=6.25){const h0=o.hp;o.hp=Math.min(o.mh,o.hp+R(o.k==='nest'?o.mh*NEST.heal:2*TUNE.U*TUNE.hp*o.mu));got.push([o.i,o.hp-h0]);n++}if(n&&ev)ev.push({e:'mend',x:e.x,y:e.y,got})}else if(d>4){if(!e.hd)walk(e)}else if(adj(e))atk(e);break;
  case'frog':{if(e.q||s.haz.some(h=>h.id===e.i))break;if(e.a===1){e.a=0;break}const t=e.a===2?2:1;e.a=0;
   let c=-1;if(cheb(e.x,e.y,px,py)<=2&&!hop(e,px,py))c=at(px,py);else{let b=1e9;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const x=e.x+i,y=e.y+j;if(!free(x,y)||hop(e,x,y)||s.haz.some(h=>h.k==='frog'&&h.c[0]===at(x,y)))continue;const v=(abs(x-px)+abs(y-py))*10+abs(abs(x-px)-abs(y-py));if(v<b){b=v;c=at(x,y)}}}
   if(c>=0)warn(e,{c:[c],g:{t:"c",x:c%W+X0,y:((c/W)|0)+Y0,r:.9,o:0}},t);break}
  case'shield':{const ox=e.x,oy=e.y;if(adj(e)){if(e.f===faceTo(s,e)){if(!e.q&&!s.haz.some(h=>h.id===e.i))warn(e,{c:[at(px,py)],g:{t:"c",x:px+X0,y:py+Y0,r:.9,o:0}},1);break}
    e.hd=0;for(let k=0;k<4;k++){const d=(k+e.i)&3;if(free(e.x+DX[d],e.y+DY[d])){go(e,e.x+DX[d],e.y+DY[d]);break}}}else if(!e.hd)walk(e);
   if(e.x!==ox||e.y!==oy)e.f=faceTo(s,e,e.x>ox?1:e.x<ox?3:e.y>oy?2:0);break}
  default:boss(e,d)}if(e.q)e.q--}
 function call(e,k,n){const cs=[];for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(free(e.x+i,e.y+j)&&D[at(e.x+i,e.y+j)]>0&&cheb(e.x+i,e.y+j,px,py)>2)cs.push([e.x+i,e.y+j]);RL.shuffle(s,cs);for(const c of cs.slice(0,n))s.marks.push({x:c[0],y:c[1],k});ev&&ev.push({e:'call',x:e.x,y:e.y})}
 function boss(e,d){e.a++;const busy=s.haz.some(h=>h.id===e.i);if(busy)return;const a=e.a;
  if(e.k==='mudking'){if(a%4===0&&d2(e.x,e.y,px,py)<=12&&warn(e,disc(e.x,e.y,2.5),2))return;if(a%7===0){call(e,'slime',3);return}}
  if(e.k==='marshal'){if(a%4===0&&sight(e)&&warn(e,lane(e,.9,12),1))return;if(a%9===0&&!s.horn){call(e,'archer',2);return}}
  if(adj(e))atk(e);else if(s.step&1||e.k==='tusk')walk(e)}
}

function spawn(cx){const{s,occ,ev}=cx;
 const st=STAGES[s.L],keep=[];
 for(const m of s.marks){const c=at(m.x,m.y);if(occ[c]||(m.x===s.x&&m.y===s.y)){m.w=(m.w||0)+1;if(m.w<6||m.m){let ok=0;if(m.w>1)for(let d=0;d<4&&!ok;d++){const x=m.x+DX[d],y=m.y+DY[d];if(inb(x,y)&&!occ[at(x,y)]&&!(x===s.x&&y===s.y)&&!s.rocks.includes(at(x,y))){m.x=x;m.y=y;ok=1}}keep.push(m)}continue}
  const e=mk(s,m.k,m.x,m.y);if(m.m)e.m=1;if(m.nx)e.nx=1;if(m.ns)e.ns=m.ns;s.en.push(e);occ[c]=e;ev&&ev.push({e:'spawn',id:e.i})}
 s.marks=keep;
 const md=CALM;
 enter(cx);
 if(s.boss)s.bt++;if(cx.kills)s.idle=0;else s.idle++;
 brood(cx);if(s.ghost)return;

 if(!s.boss&&!s.map.lock){const r=Math.min(7,rowOf(s)),t=s.step%(WAVE.on+WAVE.off),aw=s.en.filter(e=>!e.sl&&e.k!=='nest'&&e.k!=='horn').length;if(s.step>2&&t<WAVE.on&&t%WAVE.gap===0&&aw<WAVE.cap[r]){const D=dist(s),o=[...Array(8)].map(()=>[]);for(let c=0;c<N;c++){if(D[c]<WAVE.r0||D[c]>24||occ[c])continue;const dx=c%W-s.x,dy=((c/W)|0)-s.y,q=dx*dx+dy*dy;if(q<WAVE.r0*WAVE.r0||campD(s,c%W,(c/W)|0)<=81)continue;const ax=abs(dx),ay=abs(dy),k=ay*12>ax*29?(dy<0?0:4):ax*12>ay*29?(dx>0?2:6):dx>0?(dy<0?1:3):dy>0?5:7;o[k].push(c)}
  const K=RL.shuffle(s,[0,1,2,3,4,5,6,7]).filter(k=>o[k].length).sort((a,b)=>s.sec[a]-s.sec[b]),n=Math.min(WAVE.cap[r]-aw,1+(r>1?1:0)+(t===0?2:0));s.sec=s.sec.slice();
  for(let i=0;i<n&&i<K.length;i++){const k=K[i],c=o[k][RL.int(s,o[k].length)],e=mk(s,roll(s,st,md,r*LAST/7),c%W,(c/W)|0);e.mu=mulAt(s.L,r);e.hp=e.mh=hpOf(e.k,e.mu);e.rv=1;e.g=zoneAt(s.cx+e.x,s.cy+e.y)+1;s.sec[k]++;s.en.push(e);occ[c]=e;ev&&ev.push({e:'come',id:e.i,k:e.k,x:e.x,y:e.y,sec:k})}}}

 if(s.boss){s.bud+=Math.round(st.r0*DEN.boss*(1+Math.floor(s.bt/12)*0.4)*md.q*KNOB.many);if(s.bt%4===0){let n=Math.floor(s.bud/100);s.bud-=n*100;n=Math.min(n,62-s.en.length-s.marks.length);const q=RL.int(s,4);for(let i=0;i<n;i++)place(s,occ,roll(s,st,md,LAST),1,(s.L>=2&&i%3===2)?(q+2)&3:q,0)}}}
function roll(s,st,md,t){let sum=0;for(const m of st.mix)if(t>=m[2])sum+=m[1];sum+=md.w;let r=RL.int(s,sum);for(const m of st.mix)if(t>=m[2]&&(r-=m[1])<0)return m[0];return md.k}

function place(s,occ,k,n,side,m){if(s.horn&&k==='archer')k='slime';
 for(let tr=0;tr<60;tr++){const a=RL.int(s,W),b=RL.int(s,H),c=at(a,b),q=campD(s,a,b);if(q>36||q<16||occ[c]||s.rocks.includes(c)||d2(a,b,s.x,s.y)<20||s.marks.some(q=>q.x===a&&q.y===b))continue;s.marks.push({x:a,y:b,k});return}}




const maskOf=new WeakMap();
function observe(s){const o=clone(s);if(!('seed'in s)&&s.far===null)return o;
 delete o.rng;delete o.seed;delete o.bud;o.left=leftOf(s);o.far=null;o.scs=null;const m=s.map;let R=maskOf.get(s.seen);
 if(!R||R.src!==m.g){let g='';for(let c=0;c<WW*WH;c++)g+=s.seen[zoneAt(c%WW,(c/WW)|0)]?m.g[c]:'?';R={src:m.g,g};maskOf.set(s.seen,R)}
 o.map={...m,g:R.g,z:m.z.map((k,z)=>s.seen[z]||k==='boss'?k:null),items:m.items.filter(q=>q.open||s.seen[zoneAt(q.x,q.y)])};o.goal=goalOf(s);return o}
const result=s=>s.res;
const hash=s=>RL.hash(s);

function imagine(obs,rng){const o=clone(obs);o.seed=0;o.rng=rng|0;o.bud=0;o.ghost=1;delete o.left;delete o.goal;return o}

function preview(s,a){const o=imagine(observe(s),1),ev=[];const k=s.kills;apply(o,a,ev);const rel={};for(const e of ev)if(e.e==='hit'&&e.rel&&rel[e.id]!=='weak')rel[e.id]=e.rel;const dx=o.cx-s.cx,dy=o.cy-s.cy,rk=o.rocks;return{dx,dy,rel,hurt:o.taken-s.taken,kills:o.kills-k,dead:o.phase==='dead',dodge:ev.filter(e=>e.e==='dodge').length,guard:ev.filter(e=>e.e==='guard').length,by:ev.filter(e=>e.e==='hurt').map(e=>({k:e.k,n:e.n})),fires:ev.filter(e=>e.e==='fire').map(e=>e.w),
 at:[o.x,o.y,o.f],fire:ev.filter(e=>e.e==='fire').map(e=>{const p=ev.filter(q=>q.e==='proc'&&q.w===e.w&&GEO.includes(q.id)),c=p.length?[...new Set([...e.cells,...p.flatMap(q=>q.cells)])]:e.cells;return{w:e.w,cells:WEAPONS[e.w].k==='drop'?c.filter(c=>!rk.includes(c)):c}})}}

const save=s=>JSON.stringify({v:42,h:RL.hash(s),s:SCN.lean(s)});

function toTier(s){if(!s||!s.P||s.P.tv)return s;const f=a=>a.map(o=>{const q={...o};for(const id of['xp','dr'])if(q[id])q[id]=Math.min(40,Math.ceil(q[id]*.8));for(const id of['df','hk'])if(q[id])q[id]=Math.min(10,Math.ceil(q[id]/5));return q});s.P={...s.P,tv:2,art:f(s.P.art)};s.got=f(s.got);const hp=s.hp;refit(s);s.hp=Math.min(hp,s.mhp);return s}

function anew2(s){toTier(s);const P=s.phase==='dead'?s.P:s.phase==='clear'?settle(s,0).P:{...s.P,art:s.P.art.map((a,L)=>{const q={...a};for(const id in s.got[L])q[id]=(q[id]||0)+s.got[L][id];return q})};return startRun({...P,open:Math.max(P.open,2)},1,s.seed)}

function restore(t,info){try{const o=JSON.parse(t);if(!o||![34,37,39,42].includes(o.v)||!o.s||!o.s.P)return null;const s=o.v===34?o.s:SCN.full(o.s);if(RL.hash(s)!==o.h)return null;for(const[k,v]of Object.entries({sc:0,scs:null,fol:[],pt:null,horn:0}))if(s[k]===undefined)s[k]=v;if(s.L===1&&!s.map.ports){const n=anew2(goalOld(s));if(info)info.re=1;return n}return goalOld(toTier(s))}catch{return null}}

const OLD_LVN=[5,20,50],toP=(Q,got)=>{const mlv={...Q.mlv};for(const id of[ORB,...Q.moves]){const n=mvN(Q,got,id),l=1+OLD_LVN.filter(k=>n>=k).length;if(l>(mlv[id]||1))mlv[id]=l}return{...Q,v:34,mlv,kit:Q.kit.slice(0,KITMAX)}};
const oldOf=(t,v)=>{const o=JSON.parse(t);return o&&o.v===v&&o.s&&o.s.P&&RL.hash(o.s)===o.h?o.s:null};

function goOn(s0,P){const{cdr,...o}=s0,b=newGame(1),s={...o,P,rdy:{},ch:null,g:{...(o.g||b.g),cT:-1}};if(s.gk0===undefined)s.gk0=1;
 if(Object.keys(b).some(k=>!(k in s))||!s.map||!Array.isArray(s.map.gates)||!(s.L>=0&&s.L<LEVELS)||s.en.some(e=>!ENEMIES[e.k])||s.weapons.some(w=>!WEAPONS[w.id]))return null;
 if(s.phase!=='dead'){s.spells=fresh(P,s.got);const hp=s.hp;refit(s);s.hp=Math.min(hp,s.mhp)}if(s.end&&!s.end.gk)s.end={...s.end,gk:[1,1]};legalActions(s);statsOf(s);return s}

function from28(t){try{const s=oldOf(t,28);if(!s)return null;const{nid,...Q}=s.P,P={...toP(Q,s.phase==='dead'?null:s.got),on:noGear(),bag:{},pity:0};if(s.phase!=='dead')P.art=P.art.map((a,L)=>{const q={...a};for(const id in s.got[L])q[id]=(q[id]||0)+s.got[L][id];return q});return startRun(P,s.L,s.seed)}catch{return null}}

function from31(t){try{const s=oldOf(t,28);if(!s)return null;const{nid,...Q}=s.P;return goOn({...s,gat:noWait()},{...toP(Q,s.phase==='dead'?null:s.got),on:noGear(),bag:{},pity:0})}catch{return null}}

function from32(t){try{const s=oldOf(t,32);return s?goOn(s,toP(s.P,s.phase==='dead'?null:s.got)):null}catch{return null}}

function dmgShare(s){const q0=[...new Set([...s.weapons.map(w=>w.id),...Object.keys(s.dmgBy)])].map(id=>({id,n:WEAPONS[id]?WEAPONS[id].n:'撞到怪',d:s.dmgBy[id]||0})),T=q0.reduce((n,q)=>n+q.d,0);if(!T)return[];
 for(const q of q0){q.x=q.d/T*100;q.p=Math.floor(q.x)}let left=100-q0.reduce((n,q)=>n+q.p,0);for(const q of q0.slice().sort((a,b)=>(b.x-b.p)-(a.x-a.p)||b.d-a.d))if(left-->0)q.p++;return q0.sort((a,b)=>b.d-a.d).map(({id,n,p})=>({id,n,p}))}


function loadLoot(s){const inV=o=>o.x>=s.cx&&o.y>=s.cy&&o.x<s.cx+W&&o.y<s.cy+H;if(!s.far.loot.some(a=>a.some(inV)))return;for(const a of s.far.loot)for(const q of a)if(inV(q))s.loot.push({...q,x:q.x-s.cx,y:q.y-s.cy});s.far={...s.far,loot:s.far.loot.map(a=>a.filter(q=>!inV(q)))}}

function hornGift(cx,e){const{s}=cx,L=s.L;if(s.ghost)return null;s.got=s.got.map(o=>({...o}));let id=null;give(cx,L,1,()=>id=legArt(s,L)||anyArt(s,L),e.x,e.y,'horn');gained(cx);return id&&{id,n:ART[L][id].n,tier:tierOf(id)}}
const SCN=SCENE_MAKE({RL,W,H,WW,WH,ZN,DX,DY,d2,zoneAt,walkField,mid,mulAt,rowAt,lvOf,learnPool,LEARN_ROWS,populate,mk,hpOf,ENEMIES,camOf,setRocks,load,loadLoot,look,hornGift,TIER_N});

const C={SCN,mk,camOf,inG,geomOf,GEOM,BODY,BODY_OF,OCT,ITEM,CAMP,WAVE,d2,dist,rowAt,bossDist,campD,ux,uy,ORB,next,WHEN,WHEN_N,whenOf,NOFIRST,orb0,oneHit,nearTargets,guide,learnLeft,nextLearn,lvOf,rowFoe,bossX,bossOk,zoneRow,leftOf,DIR8,forked,TUNE,ROWS,CHESTS,START,SX,SY,ART,ARTDROP,ARTLIM,LVN,KITMAX,ELITE,mulOf,gotN,artN,artView,lvBy,mvLv,mvNext,mvN,dropMul,hardRows,lootIds,learnPool,kitWhy,growOf,gainOf,stuck,hitsOf,fresh,HP0,MAXMOVE,MAXLV,MAXSH,OFFER,LEARN_ROWS,MAXN,rowOf,mulAt,fmt,GEAR,SLOT,SLOT_N,BUILDS,CHK,has,gearSum,gearCells,rollGear,giveGear,gearView,gearTry,gearK,mulAll,rollOf,from28,from31,from32,dmgShare,USE,noWait,rate,statsOf,worthOf,refit,gearWhy,newP,startRun,settle,rebornLook,deadLook,freeActions,can,save,restore,dOf,blocked,KNOB,dmgOf,startLevel,flat,HOLD,VX,WW,WH,ZW,ZH,ZN,ZX,ZY,ZT,HUNT,WAKE,DEN,progress,zoneAt,inRoom,walkField,isWall,ROLL,rollBlock,hpOf,HPK,W,H,N,LEVELS,LAST,NIGHT,nameOf,DX,DY,WEAPONS,MOVES,ARMS,KIND,KIND_N,STATUS,ST_OF,ST_KEYS,ST,get MANY(){return KNOB.many},ENEMIES,STAGES,beatOf,countdown,footprint,baseDmg,salvoOf,salvoLv,SPELLS,spLv,TYPES,typeOf,relOf,elsOf,SPILL,shOf,dlOf,stLen,statusOf,descOf,foesOf,fireDmg,cellsOf,need,targetCells,gateOf,GATES,NEST,FORM,NESTF,FK,formOf,layout,nextIn,isReady,lineUp,canHit,gapOf,GAP,FILL,ringOf,orbAt,orbMore,unitDmg,
 newGame,legalActions,step,observe,result,hash,apply,clone,imagine,preview,shielded};
Object.assign(C,{ROLE,GOOD_N,lackOf,lackTxt,LEG,TIER_N,tierOf,toTier,dfOf,GOALS,goalOf,tally,from28:t=>goalOld(toTier(from28(t))),from31:t=>goalOld(toTier(from31(t))),from32:t=>goalOld(toTier(from32(t)))});
if(typeof module!=='undefined'&&module.exports)module.exports=C;else g.CORE=C;
})(typeof globalThis!=='undefined'?globalThis:this);
