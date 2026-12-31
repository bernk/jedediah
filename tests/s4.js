module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(800);
 log('camp',await ev(()=>{const c=G.engine.built.campAt.find(q=>q.id==='sunset');G.player.moveTo(c.fire.x+1.5,c.fire.z);G.engine.env.setTime(19);run(1.2);return [G.target?.[0],G.camps]}));
 await p.keyboard.press('KeyE');await p.waitForTimeout(300);await shot('s4-rest');
 await p.click('#rest-until button:has-text("Dusk")');await p.waitForTimeout(150);log('lapse',await ev(()=>{const a=!!G.lapse;run(5);const o=[a,!!G.lapse,G.engine.env.clock(),G.engine.env.day,G.player.p.x|0,G.player.p.z|0,G.engine.built.fire.visible];draw();return o}));await p.waitForTimeout(700);await shot('s4-dusk');
 log('night',await ev(()=>{G.engine.env.setTime(23.4);G.player.sitting=0;run(.2);const s=G.engine.sky,d=s.figureDir('UMa',G.v.clone());G.player.yaw=Math.atan2(d.x,-d.z);G.player.pitch=Math.asin(d.y);const alt={};for(const k of ['UMa','UMi','Boo','CrB','Leo','Lyr','Cyg','Cas'])alt[k]=+(Math.asin(s.figureDir(k,G.v.clone()).y)*57.3).toFixed(0);run(2.6);draw();return [alt,G.found.sky,G.engine.env.cloud.toFixed(2),G.engine.env.sunAlt.toFixed(1)]}));await p.waitForTimeout(900);await shot('s4-stars');
 log('lamp',await ev(()=>{G.lampOn=true;const P=G.player;P.moveTo(-600,60,1.2);P.pitch=-.08;run(1.5);draw();return [G.target?.[0],P.p.y]}));await p.waitForTimeout(6200);await shot('s4-lamp');
};
