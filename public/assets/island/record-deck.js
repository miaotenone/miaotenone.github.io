// Short physical sounds share the island's environment switch. Build each
// sample only on first use, and cut its tail when the listener leaves the room.
function islandEffects(ctx,output){
  const rate=24000,samples=new Map(),active=new Map(),tau=Math.PI*2;
  const durations={bells:2.45,pour:1.29,paper:.64,stamp:.21,morningBell:4.8,bronzeGong:3.74,warDrum:1.65,
    millstone:3.14,sluice:2.72,winnow:3.5,shuttle:3.12,spools:1.16,brocade:1.46,proscenium:1.56,redBanner:1.51,lionDance:2.16};
  function render(kind){
    const length=durations[kind];
    const buffer=ctx.createBuffer(1,Math.round(rate*length),rate),data=buffer.getChannelData(0);
    const noise=()=>Math.random()*2-1;
    // Hold the mallet back until the moving head reaches the bronze. Slightly
    // split modes beat against one another as the metal stops vibrating.
    if(kind==='morningBell'||kind==='bronzeGong'){
      const bell=kind==='morningBell',delay=bell?.299:.341;
      const modes=bell?[[131,.19,.96],[132.1,.08,1.2],[313,.108,1.43],[458,.066,1.95],[821,.044,3.1],[1581,.028,5]]:
        [[208,.13,1.4],[211.3,.079,1.82],[336,.105,1.6],[512,.075,1.9],[698,.067,2.4],[1151,.059,3.65],[2530,.038,4.25]];
      for(let i=Math.ceil(delay*rate);i<data.length;i++){
        const t=i/rate-delay,phase=tau*(bell?t:t-.016*(1-Math.exp(-4.6*t)));
        let y=.13*noise()*Math.exp(-96*t);
        for(const [hz,level,decay] of modes)y+=Math.sin(phase*hz)*level*Math.exp(-decay*t);
        data[i]=y*Math.min(1,t*280);
      }
    }else if(kind==='warDrum'||kind==='shuttle'||kind==='spools'||kind==='lionDance'){
      // Skin flexes after each impact. Wood has a much shorter, noisier tail.
      const drum=kind==='warDrum',loom=kind==='shuttle';
      const hits=drum?[.109,.334,.559,.784,1.009,1.234]:loom?[.49,.59,1.27,1.37,2.05,2.15,2.83,2.93]:
        kind==='spools'?[.12,.31,.48,.67,.91]:[.17,.28,.66,.88,1.27,1.48,1.97];
      hits.forEach((start,j)=>{
        const hz=drum?94:loom&&j%2?227:412,force=(j%2?.8:1)*(drum?.37:.155);
        for(let i=Math.ceil(start*rate);i<data.length&&i/rate<start+.41;i++){
          const t=i/rate-start,a=tau*hz*(t+(drum?.009:0)*(1-Math.exp(-50*t)));
          data[i]+=force*Math.min(1,t*1290)*((Math.sin(a)+.31*Math.sin(a*1.64))*Math.exp(-(drum?14:48)*t)+noise()*.63*Math.exp(-108*t));
        }
      });
    }else if(kind==='millstone'||kind==='winnow'||kind==='sluice'){
      const mill=kind==='millstone',grain=kind==='sluice';let low=0,mid=0;
      for(let i=0;i<data.length;i++){
        const t=i/rate,u=t/length,swirl=Math.sin(Math.PI*u);
        mid+=.38*(noise()-mid);low+=(mill?.093:.044)*(mid-low);
        const pulse=.68+.32*Math.cos((mill?2:17)*Math.PI*(1-Math.cos(Math.PI*u)));
        data[i]=grain?(t>.182&&t<2.53?(noise()>.97?.13*noise():0)+mid*.15:0):
          swirl*pulse*(low*.42+(mill?.085:0)*mid);
      }
    }else if(kind==='bells'){
      // The three small shells swing slightly out of step. Each impact excites
      // several inharmonic modes, with the brighter overtones fading first.
      for(const [delay,hz,force] of [[.08,1461,.068],[.147,1086,.082],[.212,1628,.053],[.61,1461,.029],[1.05,1086,.018]]){
        for(let i=Math.round(delay*rate);i<data.length;i++){
          const t=i/rate-delay,a=hz*t*tau;
          data[i]+=force*Math.min(1,t*420)*Math.exp(-2.8*t)*(Math.sin(a)+.32*Math.sin(a*2.71)*Math.exp(-6*t)+.1*Math.sin(a*4.16)*Math.exp(-21*t));
        }
      }
    }else if(kind==='pour'){
      let low=0;
      for(let i=0;i<data.length;i++){
        low+=.31*(noise()-low);data[i]=low*.135;
      }
      // Bubble resonances rise with the water level in the cup.
      for(let n=0;n<250;n++){
        const u=Math.random(),start=Math.floor(u*data.length),hz=530+u*460+Math.random()*1240;
        for(let i=0;i<880&&start+i<data.length;i++){
          const t=i/rate;
          data[start+i]+=.047*Math.sin(tau*hz*t*(1+4*t))*Math.exp(-138*t);
        }
      }
    }else{
      let fast=0,slow=0;
      for(let i=0;i<data.length;i++){
        const t=i/rate,u=t/length;
        fast+=.73*(noise()-fast);slow+=.23*(fast-slow);
        if(kind==='stamp')data[i]=.2*noise()*Math.exp(-275*t)+.28*Math.sin(tau*184*t)*Math.exp(-39*t)+.11*Math.sin(tau*463*t)*Math.exp(-66*t);
        else if(kind==='paper')data[i]=(fast-slow)*(.06+.12*Math.sin(13*u)**8)*Math.sin(Math.PI*u);
        else data[i]=(.11*slow+.046*fast)*(.72+.28*Math.sin(34*u))*Math.sin(Math.PI*u);
      }
    }
    const edge=kind==='pour'?.09:.003;
    for(let i=0;i<data.length;i++)data[i]*=Math.min(1,i/(edge*rate),(data.length-i)/(edge*rate));
    return buffer;
  }
  function play(kind){
    if(!Object.hasOwn(durations,kind))return;
    if(!samples.has(kind))samples.set(kind,render(kind));
    active.get(kind)?.stop();
    const source=ctx.createBufferSource();source.buffer=samples.get(kind);
    source.onended=()=>{source.disconnect();if(active.get(kind)===source)active.delete(kind)};
    active.set(kind,source);source.connect(output);source.start();
  }
  function stop(){for(const source of active.values())source.stop();active.clear()}
  return {play,stop};
}
