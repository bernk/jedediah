module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(600);
 await p.keyboard.press('KeyM');await p.waitForTimeout(300);log('map at start',await ev(()=>[G.ui.open,!!G.map.spots]));await p.keyboard.press('KeyM');await p.waitForTimeout(400);
 log('look',await ev(()=>{const g=G.things.find(t=>t.f.id==='shoe');G.player.moveTo(g.x+1.2,g.z+.8);G.player.yaw=Math.atan2(g.x-G.player.p.x,-(g.z-G.player.p.z));run(.3);G.target[1]();run(.1);G.leave();run(.1);return [!!G.closeUp,G.input.enabled,G.paused,G.mode,document.activeElement.outerHTML.slice(0,80)]}));
 await p.keyboard.press('KeyM');await p.waitForTimeout(400);log('map after look',await ev(()=>[G.ui.open,!!G.map.spots,G.input.enabled,G.paused,!!G.closeUp,!!G.lapse,document.pointerLockElement?.id]));
 log('swim',await ev(()=>{G.ui.close();const P=G.player,env=G.engine.env;P.moveTo(700,300,0);P.p.y=env.sea-1.3;let sw=0;run(6,{y:-1},1/30,()=>{if(P.swimming)sw++;});run(1);return {moved:Math.hypot(P.p.x-700,P.p.z-300).toFixed(1),swimSecs:(sw/30).toFixed(1),y:(P.p.y-env.sea).toFixed(2),cam:(G.engine.camera.position.y-env.sea).toFixed(2),tip:document.getElementById('tip').textContent}}));
};
