// camps from the spot the map walks you to, and proof that tent and fire are solid
module.exports=async({p,shot,ready,log,ev})=>{
 await ready();await p.click('#play');await p.waitForTimeout(700);
 log('solid',await ev(()=>{const P=G.player,out=[];for(const c of G.engine.built.campAt){for(const [n,tx,tz] of [['tent',c.x,c.z],['fire',c.fire.x,c.fire.z]]){let min=9;for(let a=0;a<12;a++){const x=tx+Math.cos(a*.5236)*3.2,z=tz+Math.sin(a*.5236)*3.2;P.moveTo(x,z,Math.atan2(tx-x,-(tz-z)));run(1.6,{y:-1},1/30,()=>{min=Math.min(min,Math.hypot(P.p.x-tx,P.p.z-tz));});}out.push(c.id+' '+n+' closest '+min.toFixed(2));}}return out;}));
 for(const [id,h,n] of [['sunset',20.7,'a'],['sand',22.6,'b'],['home',21.3,'c']]){await ev(([id,h])=>{const c=G.engine.built.campAt.find(q=>q.id===id),dx=c.fire.x-c.x,dz=c.fire.z-c.z;G.camps[id]=1;G.engine.env.setTime(h);G.player.moveTo(c.fire.x+dx*.6,c.fire.z+dz*.6,Math.atan2(-dx,dz));G.player.pitch=-.15;run(3);draw();for(let i=0;i<8;i++)G.engine.frame(0)},[id,h]);await p.waitForTimeout(250);await shot('s28-'+n);}
};
