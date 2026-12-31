// flood the whole tile with the walker's own rules: what can be reached from Sand Beach, and are there traps with no way out?
module.exports=async({p,ready,log,ev})=>{
 await ready();
 log('white',await ev(()=>{const w=G.world;let best=[];for(let r=60;r<200;r+=6)for(let i=0;i<60;i++){const a=i/60*6.283,x=-960+Math.cos(a)*r,z=-450+Math.sin(a)*r;if(w.ground(x,z)>1.4&&w.slope(x,z,1)<.6)best.push([x|0,z|0,r]);}return best.slice(0,14).map(b=>b.join(',')).join(' | ')}));
 log('flood',await ev(()=>{const w=G.world,N=1024,S=4,T0=performance.now(),h=new Float32Array(N*N),st=new Uint8Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*S-2048+2,z=j*S-2048+2,k=j*N+i;h[k]=w.ground(x,z);if(h[k]>-1){const n=w.normal(x,z,.7),s=Math.sqrt(1-n.y*n.y)/n.y*(1-.55*w.cover(x,z).trail);st[k]=s>1.25?2:s>1?1:0;}}
  const at=(x,z)=>Math.floor((z+2048)/S)*N+Math.floor((x+2048)/S),D=[1,-1,N,-N,N+1,N-1,-N+1,-N-1];
  const go=(rev)=>{const seen=new Uint8Array(N*N),q=[at(372,204)];seen[q[0]]=1;for(let c=0;c<q.length;c++){const k=q[c];for(const d of D){const m=k+d;if(m<0||m>=N*N||seen[m])continue;const xi=m%N;if(xi<50||xi>N-50||m<50*N||m>N*N-50*N)continue;const a=rev?m:k,b=rev?k:m,ln=(Math.abs(d)===1||Math.abs(d)===N?1:1.414)*S,up=(Math.max(h[b],-1)-Math.max(h[a],-1))/ln;if(up>1.0||(up>.05&&(st[a]===2||st[b]===2)))continue;seen[m]=1;q.push(m);}}return seen;};
  const f=go(false),b=go(true);let land=0,reach=0,trap=0,traps=[];for(let k=0;k<N*N;k++)if(h[k]>1.5){const x=(k%N)*S-2048+2,z=Math.floor(k/N)*S-2048+2;if(x<-1200||x>1160||z<-1360||z>1330)continue;land++;if(f[k])reach++;if(f[k]&&!b[k]){trap++;if(traps.length<14)traps.push([x,z,h[k]|0].join(','));}}
  const chk=(n,x,z)=>{for(let r=0;r<4;r++)for(let i=0;i<8;i++){const k=at(x+Math.cos(i*.785)*r*4,z+Math.sin(i*.785)*r*4);if(f[k]&&b[k])return null;}return n;};
  return {ms:performance.now()-T0|0,land,reach:(reach/land*100).toFixed(1)+'%',trap,traps:traps.join(' '),places:PL.map(q=>chk(q.id,q.x,q.z)).filter(Boolean),finds:G.things.map(t=>chk(t.f.id,t.x,t.z)).filter(Boolean),camps:G.engine.built.campAt.map(c=>chk(c.id,c.x,c.z)).filter(Boolean)}}));
};
