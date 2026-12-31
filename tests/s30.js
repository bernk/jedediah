// rest at a camp for real (time-lapse and fire), then look at it from two sides
module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.click('#play');await p.waitForTimeout(700);await ev(()=>{document.getElementById('banner').style.display='none';document.getElementById('tip').style.display='none';document.getElementById('notes').style.display='none'});
 const id=process.env.ID,h=+process.env.H,to=process.env.TO;
 log(id,await ev(([id,h])=>{const c=G.engine.built.campAt.find(q=>q.id===id),dx=c.fire.x-c.x,dz=c.fire.z-c.z;G.camps[id]=1;G.engine.env.setTime(h);G.player.moveTo(c.fire.x+dx*.6,c.fire.z+dz*.6,Math.atan2(-dx,dz));run(1);G.rest(c);return [...document.querySelectorAll('#rest button, .panel button')].filter(b=>b.offsetParent).map(b=>b.textContent.trim()).slice(0,8)},[id,h]));
 await ev(to=>{const b=[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&b.textContent.includes(to))[0];b&&b.click();},to);await p.waitForTimeout(200);
 log('after',await ev(()=>{run(14);return [G.engine.env.clock(),G.lapse?1:0]}));
 for(const [n,a,d,pt] of [['front',0,3.6,-.16],['side',1.25,3.4,-.2]]){await ev(([id,a,d,pt])=>{const c=G.engine.built.campAt.find(q=>q.id===id),t=Math.atan2(c.fire.z-c.z,c.fire.x-c.x)+a,x=c.fire.x+Math.cos(t)*d,z=c.fire.z+Math.sin(t)*d;G.player.moveTo(x,z,Math.atan2(-Math.cos(t),Math.sin(t)));G.player.pitch=pt;run(2);draw();for(let i=0;i<6;i++)G.engine.frame(1/30)},[id,a,d,pt]);await p.waitForTimeout(150);await shot('s30-'+id+'-'+n);}
};
