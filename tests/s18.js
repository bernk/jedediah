// tablet and sideways phone layouts, in play and with panels open
module.exports=async({p,shot,ready,log,ev})=>{
 const n=process.env.N;await ready();await ev(()=>G.engine.frame(0));await p.waitForTimeout(1300);await shot(n+'-title');await p.tap('#play');await p.waitForTimeout(800);await ev(()=>{run(1.2,{y:-1});draw()});await p.waitForTimeout(700);await shot(n+'-start');
 await ev(()=>{const c=G.engine.built.campAt[0];G.player.moveTo(c.fire.x+1.4,c.fire.z,-.6);G.quiet=-1;G.timers={};run(.8);draw()});await p.waitForTimeout(500);await shot(n+'-camp');await p.tap('#use');await p.waitForTimeout(300);await shot(n+'-rest');await p.tap('#rest .shut');await p.waitForTimeout(200);
 await p.tap('#raise');await ev(()=>{run(.5);draw()});await p.waitForTimeout(500);await shot(n+'-camera');await p.tap('#lower');await p.waitForTimeout(200);await p.tap('[data-open=map]');await p.waitForTimeout(400);await shot(n+'-map');await p.tap('#map .shut');await p.waitForTimeout(200);
 await ev(()=>{const g=G.things.find(t=>t.f.id==='dollar');G.engine.env.setTime(10.4);G.player.moveTo(g.x+1.2,g.z+1);G.player.yaw=Math.atan2(g.x-G.player.p.x,-(g.z-G.player.p.z));run(.3);G.target[1]();run(1.2);draw()});await p.waitForTimeout(900);await shot(n+'-find');await p.tap('#card button');await p.waitForTimeout(300);await p.tap('[data-open=menu]');await p.waitForTimeout(400);await shot(n+'-menu');
};
