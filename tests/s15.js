// the ending, and switching graphics quality while playing
module.exports=async({p,shot,ready,log,ev})=>{
 await ready(); await p.click('#play'); await p.waitForTimeout(600);
 log('all but one',await ev(async()=>{const C=await import('/js/content.js');for(const [k,l] of [['places',C.PLACES],['wildlife',C.WILDLIFE],['finds',C.FINDS],['sky',C.SKY]])for(const q of l)G.found[k][q.id]=20;delete G.found.places.gibraltar;G.player.moveTo(393,778,.4);G.shots=31;G.player.travelled=18250;G.engine.env.day=3;G.quiet=-1;run(1);const c=G.count;run(12);return [c,G.finished,G.ui.open,document.getElementById('end-text').textContent]}));await ev(()=>draw());await p.waitForTimeout(400);await shot('s15-end');
 await p.keyboard.press('Escape');await p.waitForTimeout(400);log('after end',await ev(()=>[G.ui.open,G.paused,G.input.enabled]));
 log('rebuild',await ev(async()=>{const before=[G.player.p.x|0,G.player.p.z|0,G.count,G.engine.name];G.album=[{img:'data:,',what:'x',where:'y',when:'z'}];const t=performance.now();await G.rebuild('low');return [before,[G.player.p.x|0,G.player.p.z|0,G.count,G.engine.name,G.album.length,G.engine.env.day],performance.now()-t|0,document.querySelectorAll('#stage canvas').length]}));await ev(()=>{run(.3);draw()});await p.waitForTimeout(700);await shot('s15-low');
};
