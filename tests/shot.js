// usage: node shot.js outPrefix quality WxH "name|x,eye,z|yaw,pitch|hour[|fov]" ...
const {chromium}=require('playwright');(async()=>{
const [,,out,q,size,...views]=process.argv;const [w,h]=size.split('x').map(Number);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
p.on('console',m=>{const t=m.text();if(!/GPU stall|GL Driver/.test(t))console.log(m.type()+':',t.slice(0,1500))});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,800)));
await p.goto('http://127.0.0.1:8123/dev/dev.html?q='+q);await p.waitForFunction('window.ready',null,{timeout:110000});
for(const v of views){const [n,pos,dir,hour,fov]=v.split('|');const t=Date.now();
const r=await p.evaluate(([pos,dir,hour,fov])=>{const e=E,[x,y,z]=pos.split(',').map(Number),[yaw,pit]=dir.split(',').map(Number);e.env.setTime(+hour);if(fov)e.setFov(+fov);else e.setFov(62);
const c=e.camera,g=e.world.ground(x,z);c.position.set(x,Math.max(g,e.env.tideAt(e.env.absHours))+y,z);c.rotation.order='YXZ';c.rotation.set(pit*Math.PI/180,-yaw*Math.PI/180,0);c.updateMatrixWorld();e.env.update(0,c);e.frame(.016);e.frame(.016);const i=e.renderer.info.render;return {calls:i.calls,tris:i.triangles,g:+g.toFixed(1),sea:+e.env.sea.toFixed(2)}},[pos,dir,hour,fov]);
await p.screenshot({path:out+'-'+n+'.png'});console.log(n,JSON.stringify(r),Date.now()-t+'ms');}
await b.close();})();
