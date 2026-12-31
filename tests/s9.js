// save, reload, carry on, start over
module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(700);
 log('played',await ev(()=>{const P=G.player;P.moveTo(262,10,2);run(3);G.lampOn=true;P.moveTo(-300,-120,1.3);G.quiet=-1;run(8,{y:-1});const g=G.things.find(t=>t.f.id==='cone');G.discover('finds','cone');G.found.wildlife.sheep=9;G.map.pin={x:100,z:900};G.engine.env.setTime(15.4);G.save();return [P.p.x|0,P.p.z|0,G.count,Object.keys(G.found.places),G.camps,localStorage.length,JSON.stringify(G.snapshot()).length]}));
 await p.reload();await ready();await p.waitForTimeout(300);
 log('title',await ev(()=>[document.getElementById('play').textContent,document.getElementById('again').hidden,document.activeElement.id||document.activeElement.tagName]));
 await p.keyboard.press('Enter');await p.waitForTimeout(800);
 log('restored',await ev(()=>{run(.2);return [G.mode,G.player.p.x|0,G.player.p.z|0,G.player.boat,G.count,Object.keys(G.found.places),G.camps,G.map.pin,G.engine.env.clock(),G.engine.env.day,document.querySelector('#banner h2').textContent,document.querySelector('#banner p').textContent]}));
 // start over from the title
 await p.reload();await ready();await p.waitForTimeout(300);await p.click('#again');await p.waitForTimeout(300);await shot('s9-again');await p.click('#reset-yes');await p.waitForTimeout(900);
 log('fresh',await ev(()=>{run(.2);return [G.mode,G.ui.open,G.player.boat,G.player.p.x|0,G.count,G.camps,G.map.pin,G.engine.env.clock(),G.input.enabled]}));
 // and start over from the menu in play, then back out
 await p.keyboard.press('KeyP');await p.waitForTimeout(400);await p.click('#reset');await p.waitForTimeout(200);await p.click('#reset-no');await p.click('#resume');await p.waitForTimeout(200);log('back',await ev(()=>[G.mode,G.ui.open,G.paused,G.input.enabled]));
};
