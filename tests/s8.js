// kayak close to, and the map at desktop size
module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(700);await ev(()=>{G.player.pitch=-.16;run(1.7,{y:-1});draw()});await p.waitForTimeout(300);await shot('s8-kayak');
 await ev(()=>{for(const id of ['homebay','homestead','barn','orchard','sand','goose','gibraltar','longbay'])G.found.places[id]=8;G.camps={sand:1,home:1};for(const q of PL)if(G.found.places[q.id])G.unveil(q)});await p.keyboard.press('KeyM');await p.waitForTimeout(400);await shot('s8-map');
 log('spots',await ev(()=>G.map.spots.map(s=>s.name+' '+(s.x|0)+' '+(s.y|0))));
 const at=await ev(()=>{const s=G.map.spots.find(s=>s.kind==='camp'),r=document.getElementById('chart').getBoundingClientRect();return [s.x+r.left,s.y+r.top]});await p.mouse.click(...at);await p.waitForTimeout(200);await shot('s8-spot');
};
