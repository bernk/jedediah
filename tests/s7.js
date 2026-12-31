// camera on the phone, the note after a photo, notes against the banner, close-up card
module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await ev(()=>G.engine.frame(0));await p.waitForTimeout(1300);await shot('s7-title');await p.tap('#play');await p.waitForTimeout(800);
 log('sheep',await ev(()=>{const P=G.player,e=G.engine;e.env.setTime(10);const a=e.fauna.list.find(q=>q.sp==='sheep');P.moveTo(a.x+12,a.z+4);run(.2);const q=e.fauna.list.filter(q=>q.sp==='sheep').sort((m,n)=>m.d-n.d)[0];P.yaw=Math.atan2(q.x-P.p.x,-(q.z-P.p.z));P.pitch=-.06;run(.1);return q.d}));
 await p.tap('#raise');await ev(()=>{run(.6);draw()});await p.tap('#shoot');await p.waitForTimeout(600);await ev(()=>{run(.3);draw()});await p.waitForTimeout(300);await shot('s7-photo');await p.tap('#lower');await p.waitForTimeout(500);
 await ev(()=>{const c=G.engine.built.campAt[0];G.player.moveTo(c.fire.x+1.4,c.fire.z,-.6);G.quiet=-1;G.timers={};run(.8);draw()});await p.waitForTimeout(700);await shot('s7-camp');
 await ev(()=>{const g=G.things.find(t=>t.f.id==='daffodil');G.player.moveTo(g.x-2.4,g.z+1);G.player.yaw=Math.atan2(g.x-G.player.p.x,-(g.z-G.player.p.z));run(.3);G.target[1]();run(1.2);draw()});await p.waitForTimeout(6000);await shot('s7-find');
};
