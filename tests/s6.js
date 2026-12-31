// open-sky night: constellations by gazing, from the meadow; then the camera note
module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(700);
 log('stars',await ev(()=>{const P=G.player,s=G.engine.sky;P.moveTo(-60,-60,0);G.engine.env.setTime(23.3);run(.2);const r={};for(const k of ['UMa','UMi','Boo','CrB','Leo','Lyr','Cyg','Cas']){const d=s.figureDir(k,G.v.clone());P.yaw=Math.atan2(d.x,-d.z);P.pitch=Math.asin(d.y);run(2.6);r[k]=[G.found.sky[k]!==undefined,Math.round(Math.asin(d.y)*57.3)];}
  const d=s.figureDir('UMa',G.v.clone());P.yaw=Math.atan2(d.x,-d.z);P.pitch=Math.asin(d.y)-.12;run(1.4);draw();return r}));await p.waitForTimeout(300);await shot('s6-uma');
 await ev(()=>{G.ui.banner('','',.01);const d=G.engine.sky.figureDir('Cyg',G.v.clone());G.player.yaw=Math.atan2(d.x,-d.z);G.player.pitch=.30;run(1.2);draw()});await p.waitForTimeout(900);await shot('s6-cyg');
};
