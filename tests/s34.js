// real-world coordinates and waypoints: shown, typed, refused, saved, removed, and entered with a gamepad
module.exports=async({p,shot,ready,log,ev})=>{
 const touch=await ev(()=>matchMedia('(pointer: coarse)').matches),hit=q=>touch?p.tap(q):p.click(q),W=ms=>p.waitForTimeout(ms),T=q=>ev(q=>document.querySelector(q).textContent,q),pts=()=>ev(()=>G.map.points),tag=touch?'touch':'wide';
 await ready();await hit('#play');await W(900);await ev(()=>{G.player.moveTo(155.6,-55,0);run(1);draw()});log('beside the barn (OpenStreetMap: 49.49950, -124.19752)',await T('#coords'));await W(500);await shot('s34-play-'+tag);
 await ev(()=>G.ui.show('map'));await W(300);log('map',await T('#here'));if(!touch){await p.mouse.move(600,320);log('hover',await T('#here'));}
 await hit('#map [data-open=points]');await W(300);log('panel',await ev(()=>[G.ui.open,document.activeElement.className||document.activeElement.id]));
 for(const t of ['hello','48.4284, -123.3656']){await p.fill('#point-at',t);await hit('#point-add');log('refused',t,'|',await T('#point-error'));}await shot('s34-refused-'+tag);
 await p.fill('#point-at','49.49950, -124.19752');await p.fill('#point-name','Barn');if(touch)await hit('#point-add');else{await p.focus('#point-at');await p.keyboard.press('Enter');}await W(300);
 log('added',await ev(()=>G.ui.open),await pts(),'spot:',await T('#spot'));await shot('s34-map-'+tag);
 await hit('#map [data-open=points]');await W(200);await p.fill('#point-at','49.4973 N 124.2077 W');await hit('#point-add');await W(200);await hit('#map [data-open=points]');await W(300);await shot('s34-list-'+tag);log('list',await T('#point-list'));
 await p.keyboard.press('Escape');await W(350);await p.keyboard.press('Escape');await W(350);log('closed',await ev(()=>[G.ui.open,G.paused,G.input.enabled]));await ev(()=>{G.player.moveTo(155.6,-45,0);run(.5);draw()});await W(200);await shot('s34-compass-'+tag);
 await p.reload();await ready();await W(300);await hit('#play');await W(900);log('after a reload',await pts());
 await ev(()=>{const s=G.snapshot();delete s.points;G.restore(s)});log('an older save',await pts());await ev(()=>{G.map.points=[{name:'Kept',x:10,z:20}];G.player.moveTo(262,14,0)});
 // T opens and closes the list, without typing itself, except in a name
 if(!touch){const T=async()=>{await p.keyboard.press('KeyT');await W(150);return ev(()=>[G.ui.open,G.paused,G.input.enabled,document.getElementById('point-at').value,document.getElementById('point-name').value].join(' | '))};log('T opens',await T());await shot('s34-t');log('T closes',await T());await p.keyboard.down('KeyT');await p.keyboard.down('KeyT');await p.keyboard.up('KeyT');await W(100);log('held T stays open',await ev(()=>[G.ui.open,document.getElementById('point-at').value]));await p.focus('#point-name');log('T in a name',await T());await p.fill('#point-at','49.4973, -124.2077');await p.keyboard.press('Enter');await W(200);log('added from there',await ev(()=>G.ui.open),await pts());log('T on the map',await T());log('T goes back',await T());await W(300);await p.keyboard.press('Escape');await W(300);log('closed',await ev(()=>[G.ui.open,G.paused]));}
 await ev(()=>{G.map.points=[{name:'Kept',x:10,z:20}]});
 // gamepad only
 await ev(()=>{const b=()=>({pressed:false,value:0});window.pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},b)};navigator.getGamepads=()=>[pad];window.press=i=>{const q=pad.buttons[i];G.input.pads();q.pressed=true;G.input.pads();q.pressed=false;G.input.pads();};window.at=()=>G.ui.open+' | '+(document.activeElement.id||document.activeElement.textContent.trim())});
 const P=async(...b)=>{for(const i of b){await ev(i=>press(i),i);await W(60);}await W(300);return ev(()=>[at(),document.getElementById('point-at').value,document.getElementById('point-at').selectionStart])};
 log('pad: map',await P(8));for(let i=0;i<4&&!/Waypoints/.test(await ev(()=>at()));i++)await P(13);log('pad: open',await P(0));if(touch)for(let i=0;i<12&&!/point-at/.test(await ev(()=>at()));i++)await P(13);
 log('pad: edit',await P(0));log('pad: third decimal up',await P(15,15,12));await shot('s34-pad-'+tag);log('pad: B ends editing',await P(1));for(let i=0;i<8&&!/point-add/.test(await ev(()=>at()));i++)await P(13);log('pad: add',await P(0),await pts());
 await ev(()=>G.ui.showPoint(G.map.points[0]));await hit('#spot-do');log('removed',await pts());
 await ev(()=>{G.ui.close();G.ui.show('menu')});await W(200);await ev(()=>document.getElementById('set-coords').click());log('switched off',JSON.stringify(await T('#coords')),await ev(()=>{G.ui.close();run(1);return document.getElementById('coords').textContent}));
};
