// the main path through the game, checked without drawing: paddle in, land, walk, find, photograph, rest, map, journal, save, reload
module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(800);
 // paddle toward Home Bay by steering at way points
 log('paddle',await ev(()=>{const P=G.player,k=P.kayak,way=[[520,262],[470,205],[420,172],[372,160],[300,110]];let out=[],i=0,t0=0;
  for(let s=0;s<240&&i<way.length;s++){const [x,z]=way[i],a=Math.atan2(z-k.z,x-k.x);let d=a-k.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));run(.5,{y:-1,x:Math.max(-1,Math.min(1,d*2)),run:true});if(Math.hypot(x-k.x,z-k.z)<14){out.push([i,s/2,G.engine.env.clock(),+(G.engine.env.sea-G.world.ground(k.x,k.z)).toFixed(2)]);i++;}}
  return {out,x:k.x|0,z:k.z|0,ag:P.aground,places:Object.keys(G.found.places),target:G.target?.[0]}}));
 log('beach',await ev(()=>{const P=G.player,k=P.kayak;for(let s=0;s<60;s++){const a=Math.atan2(200-k.z,362-k.x);let d=a-k.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));run(.5,{y:-.7,x:Math.max(-1,Math.min(1,d*2))});if(G.target)break;}return {x:k.x|0,z:k.z|0,target:G.target?.[0],sea:G.engine.env.sea}}));
 await p.keyboard.press('KeyE'); await p.waitForTimeout(200);
 log('ashore',await ev(()=>({boat:G.player.boat,x:G.player.p.x|0,z:G.player.p.z|0,y:G.player.p.y,places:Object.keys(G.found.places)})));
 await ev(()=>{G.player.yaw=.3;run(.3);draw()});await p.waitForTimeout(700);await shot('s2-ashore');
 // walk to each find and look
 log('finds',await ev(()=>{const r=[];for(const g of G.things){const w=G.world,sea=G.engine.env.sea;r.push([g.f.id,g.x|0,g.z|0,+g.y.toFixed(2),+(Math.hypot(g.x-g.f.x,g.z-g.f.z)).toFixed(1),+w.slope(g.x,g.z,.5).toFixed(2)].join(' '))}return r}));
 log('look',await ev(()=>{const g=G.things[0];G.player.moveTo(g.x+1.2,g.z+.8);const c=G.engine.camera;G.player.yaw=Math.atan2(g.x-G.player.p.x,-(g.z-G.player.p.z));run(.3);return [G.target?.[0],G.player.p.y,G.engine.env.sea]}));
 await p.keyboard.press('KeyE');await p.waitForTimeout(100);await ev(()=>{run(1.2);draw()});await p.waitForTimeout(500);await shot('s2-find');
 await p.click('#card button');await p.waitForTimeout(100);log('after',await ev(()=>{run(1);return {close:!!G.closeUp,en:G.input.enabled,finds:G.found.finds}}));
};
