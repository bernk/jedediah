// usage: node pt.js scenario.js WxH[:touch[:scale]] params  -> runs a scenario against the real page
const {chromium}=require('playwright'),path=require('path');(async()=>{
const [,,file,size,params='q=medium']=process.argv,[wh,touch,sc]=size.split(':'),[w,h]=wh.split('x').map(Number);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:touch==='touch',isMobile:touch==='touch',deviceScaleFactor:+(sc||1)});const p=await c.newPage();const errs=[];
p.on('console',m=>{const t=m.text();if(/GPU stall|GL Driver|Automatic fallback/.test(t))return;if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+t.slice(0,900));else console.log('log:',t.slice(0,600))});p.on('pageerror',e=>errs.push('uncaught: '+(e.stack||e).slice(0,900)));
const T=Date.now();await p.goto('http://127.0.0.1:8123/play?'+params);
const api={p,T,b,c,shot:async(n)=>{await p.screenshot({path:n+'.png'});},ready:()=>p.waitForFunction('window.ready',null,{timeout:150000}),log:(...a)=>console.log(((Date.now()-T)/1000).toFixed(1)+'s',...a),ev:(f,...a)=>p.evaluate(f,...a)};
try{await require(path.resolve(file))(api);}catch(e){console.log('SCENARIO FAILED',e.stack.slice(0,1200));}
console.log(errs.length?errs.slice(0,12).join('\n'):'no page errors');await b.close();})();
