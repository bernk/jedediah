// paddle right round the island at mid tide by following the 2.5 m depth line, then swim a stretch
module.exports=async({p,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(600);
 log('round',await ev(()=>{const P=G.player,k=P.kayak,w=G.world,env=G.engine.env,e=G.engine;e.fauna.update=()=>{};G.readouts=()=>{};G.hear=()=>{};G.stars=()=>{};G.aim=()=>{};env.setTime(13);env.update(0,e.camera);
  // offshore ring: march out from the centre line until deep water, then smooth
  const cx=-20,cz=30,way=[];for(let i=0;i<72;i++){const a=i/72*6.283;const ex=Math.cos(a)*1000,ez=Math.sin(a)*1350;const ang=.62;const x0=cx+ex*Math.cos(-ang)*.75-ez*Math.sin(-ang)*.95,z0=cz+ex*Math.sin(-ang)*.75+ez*Math.cos(-ang)*.95;way.push([x0,z0]);}
  // breadth first search over deep water between neighbouring way points
  const N=512,S=8,ok=new Uint8Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++)ok[j*N+i]=env.sea-w.ground(i*S-2044,j*S-2044)>.9?1:0;const id=(x,z)=>Math.round((z+2044)/S)*N+Math.round((x+2044)/S);
  const near=q=>{let b=-1,bd=1e9;for(let r=0;r<60;r++)for(let i=0;i<Math.max(1,r*6);i++){const a=i/Math.max(1,r*6)*6.283,m=id(q[0]+Math.cos(a)*r*S,q[1]+Math.sin(a)*r*S);if(ok[m]){return m;}}return b;};
  const path=(s,t)=>{const from=new Int32Array(N*N).fill(-1),q=[s];from[s]=s;for(let c=0;c<q.length;c++){const n=q[c];if(n===t)break;for(const d of [1,-1,N,-N,N+1,N-1,1-N,-N-1]){const m=n+d;if(m>0&&m<N*N&&ok[m]&&from[m]<0){from[m]=n;q.push(m);}}}if(from[t]<0)return null;const o=[];for(let n=t;n!==s;n=from[n])o.push(n);return o.reverse();};
  // visit the bays in order round the shore
  const stops=[[690,318],[620,560],[900,1000],[420,1290],[36,1190],[-360,900],[-560,560],[-880,300],[-700,215],[-900,60],[-800,-330],[-960,-440],[-1040,-700],[-1130,-900],[-700,-1010],[-200,-860],[300,-420],[560,-120],[690,318]].map(near);let tot=0,stuck=[],secs=0;const res=[];
  P.boat=true;k.x=(stops[0]%N)*S-2044;k.z=Math.floor(stops[0]/N)*S-2044;
  for(let s=1;s<stops.length;s++){const r=path(stops[s-1],stops[s]);if(!r){res.push('no water route '+s);const n=stops[s];k.x=(n%N)*S-2044;k.z=Math.floor(n/N)*S-2044;continue;}let i=0,still=0;while(i<r.length){const j=Math.min(r.length-1,i+2),x=(r[j]%N)*S-2044,z=Math.floor(r[j]/N)*S-2044,d=Math.hypot(x-k.x,z-k.z);if(d<13){i+=2;if(i>=r.length)break;continue;}let t=Math.atan2(z-k.z,x-k.x)-k.yaw;t=Math.atan2(Math.sin(t),Math.cos(t));const ox=k.x,oz=k.z;P.paddle(.05,{x:Math.max(-1,Math.min(1,t*2.2)),y:Math.abs(t)>1.2?-.15:-1,run:true,look:[0,0]},env);P.events=P.events||[];P.events.length=0;const m=Math.hypot(k.x-ox,k.z-oz);tot+=m;secs+=.05;still=m<.03?still+.05:0;if(still>8){stuck.push((k.x|0)+','+(k.z|0));k.x=x;k.z=z;still=0;}}}
  return {metres:tot|0,minutes:(secs/60).toFixed(1),stuck:stuck.join(' '),res};}));
 log('swim',await ev(()=>{const P=G.player,w=G.world,env=G.engine.env;P.moveTo(372,196,.2);run(.2);const z0=P.p.z;let min=9,sw=0;run(40,{y:-1},1/30,()=>{if(P.swimming)sw++;min=Math.min(min,P.p.y-env.sea);});return {moved:Math.hypot(P.p.x-372,P.p.z-196)|0,swimSecs:sw/30|0,minY:min.toFixed(2),tip:document.getElementById('tip').textContent}}));
 log('edge',await ev(()=>{const P=G.player;P.boat=true;P.kayak.x=1500;P.kayak.z=-700;P.kayak.yaw=-.4;run(90,{y:-1,run:true},1/20);return [P.kayak.x|0,P.kayak.z|0,document.getElementById('tip').textContent]}));
};
