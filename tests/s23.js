module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await ev(()=>G.engine.frame(0));await p.waitForTimeout(1300);await shot('s23-title');await p.click('[data-open=about]');await p.waitForTimeout(400);await shot('s23-about');await ev(()=>{document.querySelector('#about .scroll').scrollTop=9999});await p.waitForTimeout(200);await shot('s23-about2');await p.keyboard.press('Escape');await p.waitForTimeout(300);
};
