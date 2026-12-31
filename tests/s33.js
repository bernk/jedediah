module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.waitForTimeout(300);
 for(const id of ['menu','about']){await p.click('#choices [data-open='+id+']');await p.waitForTimeout(350);log(id+' open',await ev(()=>G.ui.open));if(id==='menu'){await p.keyboard.press('Escape');await p.waitForTimeout(350);log('Esc closes it',await ev(()=>G.ui.open));}}
 await ev(()=>document.getElementById('play').click());await p.waitForTimeout(900);log('started from behind a panel',await ev(()=>[G.mode,G.ui.open,G.paused,G.input.enabled,document.body.className,document.getElementById('about').hidden]));
 await p.keyboard.press('KeyP');await p.waitForTimeout(350);log('pause works',await ev(()=>[G.ui.open,G.paused]));await p.keyboard.press('Escape');await p.waitForTimeout(350);log('and closes',await ev(()=>[G.ui.open,G.paused,G.input.enabled]));
};
