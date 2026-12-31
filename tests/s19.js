// render every sound offline and measure loudness and pitch, because nobody here can listen
module.exports=async({p,ready,log,ev})=>{
 const r=await ev(async()=>{const {Sound}=await import('/js/sound.js');const R=48000,out={},errs=[];
  const go=async(name,secs,fn)=>{let ctx;window.AudioContext=function(){ctx=new OfflineAudioContext(2,R*secs,R);return ctx;};const s=new Sound();try{s.start();if(!s.ready)throw new Error('not ready');fn(s);}catch(e){errs.push(name+': '+e.message);return;}const b=await ctx.startRendering(),d=b.getChannelData(0),e=b.getChannelData(1);let pk=0,sum=0,win=0,best=0,z=0,nan=0;const W=R*.1|0;for(let i=0;i<d.length;i++){const v=(d[i]+e[i])/2;if(v!==v)nan++;pk=Math.max(pk,Math.abs(d[i]),Math.abs(e[i]));sum+=v*v;win+=v*v;if((i+1)%W===0){best=Math.max(best,win/W);win=0;}if(i&&((d[i]>0)!==(d[i-1]>0)))z++;}const db=x=>(10*Math.log10(x+1e-12)).toFixed(0);out[name]=`peak ${db(pk*pk)} loudest ${db(best)} mean ${db(sum/d.length)} ~${(z/secs/2)|0}Hz${nan?' NaN!':''}`;};
  for(const sp of ['goat','sheep','deer','raccoon','otter','eagle','heron','oystercatcher','gull','raven','seal','splash','blow'])await go(sp,3,s=>s.call(sp,.3,20));
  for(const k of ['water','gravel','rock','wood','grass','duff','dirt'])await go('step '+k,1,s=>s.step(k,.6));
  await go('paddle',2,s=>s.paddle(1));await go('scrape',1,s=>s.scrape());await go('shutter',1,s=>s.shutter());await go('page',1,s=>s.page());await go('chime',3,s=>s.chime(false));await go('chime big',5,s=>s.chime(true));
  await go('birds dawn x20',4,s=>{for(let i=0;i<20;i++)s.songbird({hours:6,canopy:.8,wet:false});});await go('frogs x6',4,s=>{for(let i=0;i<6;i++)s.songbird({hours:23,canopy:.1,wet:true});});await go('owl x8',4,s=>{for(let i=0;i<8;i++)s.songbird({hours:23,canopy:.8,wet:false});});
  await go('bed beach',5,s=>s.ambience({shore:1,wind:.4,canopy:0,height:1,t:4,fire:0}));await go('bed forest',5,s=>s.ambience({shore:.1,wind:.4,canopy:1,height:20,t:4,fire:0}));await go('bed summit',5,s=>s.ambience({shore:.05,wind:.6,canopy:0,height:140,t:8,fire:0}));await go('bed fire',5,s=>s.ambience({shore:.3,wind:.3,canopy:.6,height:4,t:4,fire:1}));
  return [Object.entries(out).map(([k,v])=>k.padEnd(16)+v).join('\n'),errs.join('\n')||'no sound errors'];});
 log(r[0]);log(r[1]);
};
