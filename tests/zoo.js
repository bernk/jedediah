// close-up portraits: node zoo.js out quality size hour  "kind:arg:dist:yawOffset:height" ...
const {chromium}=require('playwright');(async()=>{
const [,,out,q,size,hour,...L]=process.argv;const [w,h]=size.split('x').map(Number);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:w,height:h}});
p.on('console',m=>{const t=m.text();if(!/GPU stall|GL Driver/.test(t)&&m.type()!='log')console.log(m.type()+':',t.slice(0,1200))});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,800)));
await p.goto('http://127.0.0.1:8123/dev/dev.html?q='+q);await p.waitForFunction('window.ready',null,{timeout:100000});
for(const [i,v] of L.entries()){const [k,a,dist,off,ht]=v.split(':');
const r=await p.evaluate(([k,a,dist,off,ht,hour])=>{const e=E;e.env.setTime(+hour);const c=e.camera;c.rotation.order='YXZ';dist=+dist;off=+off*Math.PI/180;ht=+ht;let x,y,z,yaw=0;
 e.env.update(0,c);
 if(k=='a'){const [sp,st]=a.split('.');const an=e.fauna.list.find(q=>q.sp==sp&&(!st||q.state==st));if(sp=='orca'){e.fauna.pod=()=>{};an.x=900;an.z=0;an.y=e.env.sea-.6;an.yaw=0;an.pitch=.1;an.up=1;const u=e.fauna.update.bind(e.fauna);e.fauna.update=(d,m,v)=>{u(d,m,v);const H=e.fauna.herds.orca;H.begin();H.put(an);H.end()}}
  if(st=='fly'||st==undefined&&false){}
  e.me={x:an.x+90,z:an.z,speed:0,boat:false};if(sp=='raccoon'){an.state='idle';an.t=9}e.fauna.me=e.me;e.fauna.update(.01,e.me,e.env);an.head=an.head||0;x=an.x;y=an.y;z=an.z;yaw=an.yaw}
 else{[x,z]=a.split(',').map(Number);y=e.world.ground(x,z)}
 const cx=x+Math.cos(yaw+off)*dist,cz=z+Math.sin(yaw+off)*dist;c.position.set(cx,Math.max(y+ht,e.world.ground(cx,cz)+.3,e.env.sea+.3),cz);c.lookAt(x,y+(k=='a'?.45:1.6),z);c.updateMatrixWorld();e.env.update(0,c);const adapt=e.world.cover(cx,cz).canopy;e.env.adapt=1+.5*adapt;e.frame(.001);e.frame(.001);return [x|0,z|0,+y.toFixed(1)]},[k,a,dist,off,ht,hour]);
await p.screenshot({path:`${out}-${i}.png`});console.log(v,r.join())}
await b.close()})();
