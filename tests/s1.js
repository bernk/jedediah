module.exports=async({p,shot,ready,log,ev})=>{
 await p.waitForTimeout(350);await shot('s1-load');await ready();log('ready');await ev(()=>G.engine.frame(0));await p.waitForTimeout(1300);await shot('s1-title');
 await p.click('#play');await p.waitForTimeout(900);log(await ev(()=>({mode:G.mode,en:G.input.enabled,x:G.player.p.x,z:G.player.p.z,sea:G.engine.env.sea,lock:!!document.pointerLockElement})));
 await ev(()=>{run(1);draw()});await p.waitForTimeout(900);await shot('s1-start');
 log(await ev(()=>{run(3,{y:-1});return {x:G.player.p.x,z:G.player.p.z,v:G.player.kayak.v}}));
};
