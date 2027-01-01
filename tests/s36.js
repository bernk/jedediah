// teleporting to the pin and waypoints, and flying: real keys or taps, a pretend gamepad, landing, saving, and calm mode
module.exports=async({p,shot,ready,log,ev})=>{
 const touch=await ev(()=>matchMedia('(pointer: coarse)').matches),hit=q=>touch?p.tap(q):p.click(q),W=ms=>p.waitForTimeout(ms),tag=touch?'touch':'wide';let bad=0;const ok=(n,v,...a)=>{if(!v)bad++;log(v?'ok  ':'FAIL',n,...a.map(x=>JSON.stringify(x)));};
 const st=()=>ev(()=>{const q=G.player;return JSON.stringify({x:+q.p.x.toFixed(1),y:+q.p.y.toFixed(1),z:+q.p.z.toFixed(1),h:+q.height.toFixed(1),fly:q.flying,boat:q.boat,swim:!!q.swimming,ground:q.ground,speed:+q.speed.toFixed(1),lit:document.getElementById('wings').classList.contains('lit'),on:G.input.enabled,open:G.ui.open})}).then(JSON.parse);
 const near=(s,x,z,m=14)=>Math.hypot(s.x-x,s.z-z)<=m,double=async()=>{for(let i=0;i<2;i++){await p.keyboard.press('ShiftLeft',{delay:40});await W(60);}await ev(()=>run(.1));};let s;
 await ready();await hit('#play');await W(900);await ev(()=>{G.engine.env.setTime(10);G.map.pin={x:155.6,z:-55};G.map.points=[{name:'Meadow',x:60,z:60},{name:'Bay',x:520,z:262},{name:'Corner',x:1990,z:-1990}]});
 // teleport
 await ev(()=>G.ui.show('map'));await W(300);await shot('s36-pin-'+tag);await hit('#spot-go');await W(900);s=await st();ok('pin, from the kayak',near(s,155.6,-55)&&!s.boat&&s.on&&!s.open,s);
 await ev(()=>G.ui.show('points'));await W(300);await shot('s36-list-'+tag);await hit('#point-list [aria-label="Teleport to Meadow"]');await W(900);s=await st();ok('waypoint from the list',near(s,60,60)&&s.on&&!s.open,s);
 await ev(()=>{G.ui.show('map');G.ui.showPoint(G.map.points[1])});await hit('#spot-go');await W(900);s=await st();ok('waypoint on the water brings the kayak',near(s,520,262)&&s.boat,s);
 await ev(()=>G.teleport(G.map.points[2]));await W(900);s=await st();ok('off the edge stops short',Math.hypot(s.x,s.z)<1900,s);
 log('worst footing',await ev(()=>{const P=G.player,out=[];for(const q of PL){P.arrive(q.x,q.z,G.engine.env);run(1.5);out.push([+Math.hypot(P.p.x-q.x,P.p.z-q.z).toFixed(1),q.id,P.boat?'boat':P.swimming?'SWIM':'']);}return out.sort((a,b)=>b[0]-a[0]).slice(0,5).map(a=>a.join(' '))}));
 ok('good footing near 200 random spots',await ev(()=>{const P=G.player,w=G.world,e=G.engine.env;let n=0,bad=0,far=0;for(let i=0;n<200;i++){const x=Math.sin(i*12.9)*900,z=Math.sin(i*78.2)*1100;if(w.ground(x,z)<e.sea)continue;n++;P.arrive(x,z,e);const q=P.p.clone();run(.6);far=Math.max(far,Math.hypot(q.x-x,q.z-z));if(P.p.distanceTo(q)>.3)bad++;}window.foot=[bad,far];return bad<6}),await ev(()=>foot));
 // speeds
 const v=await ev(()=>{const P=G.player,go=i=>{const a=P.p.clone();run(1,i);return P.p.distanceTo(a)};P.moveTo(60,60,0);run(.5,{y:-1,run:true});const r=go({y:-1,run:true});P.takeOff();run(2,{jump:true});const f=go({y:-1}),d=(run(2),0);run(1,{y:-1});const c=go({y:-1});P.moveTo(60,60,0);run(.5);return {run:r,fly:c}});ok('flying is over 5 times running',v.fly>5*6.4,v);
 // toggles
 if(touch){await hit('#wings');await ev(()=>run(.1));}else{await p.keyboard.press('ShiftLeft',{delay:40});await W(500);await p.keyboard.press('ShiftLeft',{delay:40});await ev(()=>run(.1));ok('two slow presses do nothing',!(await st()).fly);await W(500);await p.keyboard.press('ShiftLeft',{delay:400});await p.keyboard.press('ShiftLeft',{delay:40});await ev(()=>run(.1));ok('a held run then a press does nothing',!(await st()).fly);await double();}
 s=await st();ok('takes off',s.fly&&s.lit,s);await W(500);await shot('s36-tip-'+tag);
 const found=await ev(()=>{const n=Object.keys(G.found.places).length;run(3,{jump:true});for(const q of PL){G.player.p.set(q.x,G.player.floor(q.x,q.z)+60,q.z);G.quiet=0;run(.8);}return [n,Object.keys(G.found.places).length]});ok('no places found from the air',found[0]===found[1],found);
 await ev(()=>{G.player.p.set(60,120,300);G.player.v.set(0,0,0);G.player.yaw=0;G.player.pitch=-.35;run(.2);draw()});await W(300);await shot('s36-air-'+tag);await ev(()=>{G.player.p.y=440;G.player.p.z=900;run(.2);draw()});await W(300);await shot('s36-high-'+tag);
 ok('ceiling',await ev(()=>{run(4,{jump:true});return G.player.p.y<=450}));ok('never under the ground',await ev(()=>{const P=G.player;P.p.set(-300,200,-300);P.pitch=-1.2;let low=9;run(25,{y:-1,run:true},1/30,()=>{low=Math.min(low,P.p.y-Math.max(P.floor(P.p.x,P.p.z),G.engine.env.sea));if(Math.hypot(P.p.x,P.p.z)>1500)return false});P.pitch=-.05;window.low=low;return low>-4}),await ev(()=>low));
 // saved while flying, and teleporting while flying
 await ev(()=>{G.player.p.set(60,150,60);G.player.v.set(0,0,0);run(.1);G.restore(JSON.parse(JSON.stringify(G.snapshot())));run(.1)});s=await st();ok('a save keeps you flying',s.fly&&Math.abs(s.y-150)<2,s);
 await ev(()=>G.teleport(G.map.pin));await W(900);s=await st();ok('teleport while flying',s.fly&&near(s,155.6,-55,2)&&s.h>50,s);
 // landing
 if(touch)await hit('#wings');else await double();await ev(()=>run(9));s=await st();ok('lands',!s.fly&&s.ground&&s.h<1&&!s.lit,s);
 await ev(()=>{const P=G.player;P.takeOff();P.p.set(700,60,262);run(.1);G.fly();run(8)});s=await st();ok('lands in the sea and swims',s.swim,s);
 await ev(()=>{G.settings.calm=true;const P=G.player;P.takeOff();P.p.set(60,200,60);run(.1);G.fly()});await W(900);s=await st();ok('calm: lands without the fall',!s.fly&&s.h<1&&s.on,s);await ev(()=>{G.settings.calm=false});
 await ev(()=>{const s=G.snapshot();delete s.fly;G.restore(s)});ok('an older save',!(await st()).fly);
 // flying off in the kayak leaves it behind, and it can be boarded again from low flight
 s=await ev(()=>{const P=G.player;P.arrive(520,262,G.engine.env);run(.5);G.fly();run(1);const a=[P.boat,P.flying,Math.hypot(P.kayak.x-520,P.kayak.z-262)<5];run(.3);const t=G.target?.[0];G.target?.[1]();run(.2);return [a,t,P.boat,P.flying]});ok('out of the kayak and back in',!s[0][0]&&s[0][1]&&s[0][2]&&s[2]&&!s[3],s);
 // gamepad: LB, A, B
 s=await ev(()=>{const b=()=>({pressed:false,value:0}),pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},b)};navigator.getGamepads=()=>[pad];const go=t=>{for(let i=0;i<t*30;i++){G.input.pads();G.tick(1/30);}},P=G.player,hold=(i,t)=>{pad.buttons[i].pressed=true;go(t);pad.buttons[i].pressed=false;go(.1);};P.moveTo(60,60,0);go(.2);hold(4,.1);const o=[P.flying];const a=P.p.y;hold(0,2);o.push(P.p.y>a+40);const c=P.p.y;hold(1,1);o.push(P.p.y<c-15);hold(4,.1);o.push(!P.flying);return o});ok('gamepad',s.every(Boolean),s);
 log(bad?bad+' FAILED':'all passed');
};
