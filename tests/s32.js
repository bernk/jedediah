module.exports=async({p,shot,ready,log,ev})=>{
 const st=()=>ev(()=>{const v=q=>{const e=document.querySelector(q);return !!e&&e.offsetParent!==null};return [document.getElementById('menu-h').textContent,'resume '+v('#resume'),'start over '+v('#reset'),'hud hidden '+document.getElementById('hud').hidden,'open '+G.ui.open]});
 await ready();await p.waitForTimeout(300);await p.click('#choices [data-open=menu]');await p.waitForTimeout(300);log('from the title',await st());await shot('s32-title-menu');await p.click('#menu [data-open=about]');await p.waitForTimeout(200);log('about on top',await st());await p.keyboard.press('Escape');await p.waitForTimeout(400);await p.keyboard.press('Escape');await p.waitForTimeout(400);log('closed',await st());
 await p.click('#play');await p.waitForTimeout(700);await p.keyboard.press('KeyP');await p.waitForTimeout(400);log('while playing',await st());await p.click('#resume');await p.waitForTimeout(300);log('resumed',await st());
};
