// phone portrait, phone sideways and tablet: compass, camera view, map label
module.exports=async({p,shot,ready,log,ev})=>{
 const n=process.env.N;await ready();await p.tap('#play');await p.waitForTimeout(700);
 await ev(()=>{G.engine.env.setTime(9);G.player.moveTo(340,190,.2);run(2);draw();for(let i=0;i<8;i++)G.engine.frame(0)});await p.waitForTimeout(300);await shot('s26-'+n+'-walk');
 log('compass',await ev(()=>{const c=document.querySelector('#compass canvas')||document.getElementById('compass'),r=c.getBoundingClientRect();return [c.width,c.height,r.width.toFixed(0),r.height.toFixed(0),(c.width/c.height/(r.width/r.height)).toFixed(2)]}));
 await p.tap('#raise');await p.waitForTimeout(500);await ev(()=>{run(.6);draw()});await p.waitForTimeout(200);await shot('s26-'+n+'-camera');
 log('hidden while camera is up',await ev(()=>['when','compass','keys','use','tip','pads','banner'].map(k=>{const e=document.getElementById(k);return k+':'+(e?getComputedStyle(e).visibility+'/'+getComputedStyle(e).display+'/'+getComputedStyle(e).opacity:'none')}).join(' ')));
 await p.tap('#lower');await p.waitForTimeout(300);await p.tap('[data-open=map]');await p.waitForTimeout(700);await shot('s26-'+n+'-map');
 log('overflow',await ev(()=>[document.documentElement.scrollWidth,innerWidth]));
};
