// the evening and the dawn from one beach, step by step
module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.click('#play');await p.waitForTimeout(600);await ev(()=>{document.getElementById('hud').style.display='none'});
 for(const h of (process.env.H).split(',')){log(h,await ev(([h])=>{G.engine.env.setTime(+h);const P=G.player;P.moveTo(-782,236,-1.35);P.pitch=.05;run(2.5);draw();for(let i=0;i<5;i++)G.engine.frame(0);return [G.engine.env.clock(),G.engine.env.sunAlt.toFixed(1)]},[h]));await p.waitForTimeout(150);await shot('s29-'+h);}
};
