module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.click('#play');await p.waitForTimeout(700);await ev(()=>{document.getElementById('banner').style.display='none';document.getElementById('tip').style.display='none'});
 const at=[[402,170,-1.9,7.3,'a'],[262,30,-.1,8.9,'b'],[-540,215,-2.4,17,'c'],[-112,-440,.2,13,'d'],[340,190,.2,10.7,'e'],[-60,205,1.7,9.5,'f']];for(const [x,z,yaw,h,n] of at.slice(+process.env.A,+process.env.A+2)){await ev(([x,z,yaw,h])=>{G.engine.env.setTime(h);G.player.moveTo(x,z,yaw);run(5);draw();for(let i=0;i<5;i++)G.engine.frame(0)},[x,z,yaw,h]);await p.waitForTimeout(200);await shot('s25-'+n);}
};
