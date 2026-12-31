module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.click('#play');await p.waitForTimeout(600);await ev(()=>{G.engine.env.setTime(9);G.player.moveTo(340,190,.2);run(1)});await p.keyboard.press('KeyM');await p.waitForTimeout(700);
 log('label',await ev(()=>{const cv=document.querySelector('#map canvas')||[...document.querySelectorAll('canvas')].pop();return [cv.id,cv.clientWidth,cv.clientHeight,G.map.k,G.map.toScreen(1530,-1400,cv.clientWidth,cv.clientHeight)]}));await shot('s27-map');
};
