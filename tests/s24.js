// what a new player sees walking up from the beach to the house
module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.click('#play');await p.waitForTimeout(700);await ev(()=>{document.getElementById('banner').style.display='none';document.getElementById('tip').style.display='none'});
 const at=[[402,170,-1.9,7.3,'a'],[330,150,-1.0,8.2,'b'],[285,60,-.55,8.6,'c'],[262,30,-.1,8.9,'d']];for(const [x,z,yaw,h,n] of at.slice(+(process.env.A||0),+(process.env.A||0)+2)){await ev(([x,z,yaw,h])=>{G.engine.env.setTime(h);G.player.moveTo(x,z,yaw);run(1.4);draw();for(let i=0;i<4;i++)G.engine.frame(0)},[x,z,yaw,h]);await p.waitForTimeout(200);await shot('s24-'+n);}
};
