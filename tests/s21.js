// the real loop with real key presses and mouse movement
module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.waitForTimeout(500);await p.keyboard.press('Enter');await p.waitForTimeout(1200);
 const st=()=>ev(()=>[G.mode,G.player.boat,G.player.kayak.x.toFixed(1),G.player.kayak.z.toFixed(1),G.player.p.x.toFixed(1),G.player.p.z.toFixed(1),+G.player.yaw.toFixed(2),+G.player.pitch.toFixed(2),(1000/(G.ft||1)).toFixed(1)+'fps',G.input.locked]);
 log('start',await st());await p.keyboard.down('KeyW');await p.waitForTimeout(4000);await p.keyboard.up('KeyW');log('W 4 s',await st());
 await p.mouse.move(240,150);await p.mouse.move(300,160,{steps:5});await p.waitForTimeout(400);log('mouse right 60',await st());
 await p.keyboard.down('KeyD');await p.waitForTimeout(1500);await p.keyboard.up('KeyD');log('D 1.5 s',await st());
 await ev(()=>{G.player.kayak.x=404;G.player.kayak.z=176;G.engine.env.setTime(8)});await p.waitForTimeout(1200);log('button',await ev(()=>document.getElementById('use').innerText));await p.keyboard.press('KeyE');await p.waitForTimeout(500);log('E',await st());
 await p.keyboard.down('KeyW');await p.keyboard.down('ShiftLeft');await p.waitForTimeout(2500);await p.keyboard.press('Space');await p.waitForTimeout(400);await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');log('run',await st());
 await p.keyboard.press('KeyC');await p.waitForTimeout(500);await p.mouse.wheel(0,-300);await p.waitForTimeout(600);log('zoomed',await ev(()=>[G.shooting,G.engine.fov.toFixed(0),document.getElementById('finder').hidden]));await p.mouse.down();await p.mouse.up();await p.waitForTimeout(700);log('photo',await ev(()=>[G.album.length,G.shots]));await p.keyboard.press('KeyC');await p.waitForTimeout(300);
 await p.keyboard.press('KeyJ');await p.waitForTimeout(400);log('journal',await ev(()=>[G.ui.open,G.paused,G.input.locked,document.activeElement.className]));await p.keyboard.press('Escape');await p.waitForTimeout(400);log('escape closes',await ev(()=>[G.ui.open,G.paused,G.input.enabled]));
 await p.keyboard.press('KeyF');await p.waitForTimeout(300);log('lamp',await ev(()=>G.lampOn));await p.keyboard.press('Escape');await p.waitForTimeout(400);log('escape pauses',await ev(()=>[G.ui.open,G.paused]));
};
