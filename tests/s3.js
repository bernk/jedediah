module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(800);
 // go to the meadow and photograph a sheep
 log('sheep',await ev(()=>{const P=G.player,e=G.engine;e.env.setTime(10);const a=e.fauna.list.find(q=>q.sp==='sheep');P.moveTo(a.x+17,a.z+6);run(.2);const q=e.fauna.list.filter(q=>q.sp==='sheep').sort((m,n)=>m.d-n.d)[0];P.yaw=Math.atan2(q.x-P.p.x,-(q.z-P.p.z));P.pitch=-.05;run(.1);return [q.d,G.target?.[0]]}));
 await p.keyboard.press('KeyC');await ev(()=>{G.zoomTo=22;run(.9);draw();run(.2)});await p.waitForTimeout(500);await shot('s3-camera');log('subject',await ev(()=>[G.subject?.name,G.subject?.size,G.shooting]));
 await ev(()=>G.shoot());await p.waitForTimeout(150);log('photo',await ev(()=>({w:G.found.wildlife,n:G.album.length,kb:G.album[0]?.img.length/1024|0})));await p.keyboard.press('KeyC');await ev(()=>{run(.8);draw()});await p.waitForTimeout(400);await shot('s3-note');
 await ev(()=>{for(const id of ['homebay','homestead','barn','orchard','sand','goose','gibraltar'])G.found.places[id]=3.2+Object.keys(G.found.places).length*.7;G.found.wildlife.goat=5;G.found.finds.daffodil=4;G.camps={sand:1,home:1};for(const id in G.found.places)G.unveil({...{x:300,z:90,r:95},...window.PL.find(q=>q.id===id)})}).catch(e=>log(String(e).slice(0,200)));
 await p.keyboard.press('KeyJ');await p.waitForTimeout(400);await shot('s3-journal');await p.click('#tab-wildlife');await p.waitForTimeout(300);await shot('s3-wild');await p.keyboard.press('KeyM');await p.waitForTimeout(500);await shot('s3-map');
 log('open',await ev(()=>[G.ui.open,G.paused]));await p.keyboard.press('KeyM');await p.waitForTimeout(200);log('closed',await ev(()=>[G.ui.open,G.paused,G.input.enabled]));
 await p.keyboard.press('KeyP');await p.waitForTimeout(300);await shot('s3-menu');
};
