// The same distance field drives the paving, planted verges and vehicle grip.
const islandGround=(()=>{
  const {sin,cos,abs,min,max,hypot,exp}=Math;
  const clamp=a=>min(1,max(0,a)),smooth=a=>clamp(a)**2*(3-2*clamp(a)),sq=a=>a*a;
  const front=x=>4.05-2.95*smooth((x+1)/9)+1.85*sin(.32*x+.55)*smooth((-x+1)/6);
  const lane=z=>1.4+.26*z+1.25*sin(z*.43-1.1);
  function path(x,z){
    const apron=(hypot((x+.65)*.72,z-3)-3.32),yard=hypot((x+4.3)*.7,z+.6)-2.33;
    return min(apron,yard,abs(z-front(x))-1.74-.22*cos(x*.68),abs(x-lane(z))-1.87,abs(z-1.1-3*sin(.32*(x-18))*smooth((x-18)/3))-1.8+max(0,16-x),
      max(abs(x-24)-2.32,3-z),max(abs(x-2.8)-2.3,10-z),max(abs(z-3.4)-2.37,x+16),max(abs(z-5.1)-1.66,abs(x+4)-3));
  }
  const size=2048,L=64,ppm=size/L;
  function bake(){
    // Return the advanced seed so moving the raster off-thread doesn't move
    // any of the rocks, trees or grass generated afterwards.
    let seed=708953,k=0;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const data=new Uint8ClampedArray(size*size*4),paving=new Uint8Array(size*size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=i/ppm-28,z=j/ppm-32;
      const patches=sin(x*3.25+cos(2.8*z))*sin(z*2.5+x*1.6)+.5*sin(z*8.3+x*6)+.56*cos(z*4.1-x*8.05);
      const b=path(x,z)+.14*patches+.085*sin(13.1*x+19.1*z)+.1*rand();
      const w=smooth((b+.3)/.88),n=sin(x*.46+cos(z*.29))*cos(z*.61+x*.28)*.45+.55,grain=patches*3.2+(-5+10*rand());
      const edge=exp(-sq((b-.06)*1.4));
      data[k++]=164+grain-13*edge+w*(-102+43*n);
      data[k++]=172+grain-11*edge+w*(-74+38*n);
      data[k++]=170+grain-9*edge+w*(-92+12*n);
      data[k++]=255;paving[j*size+i]=255*(1-w);
    }
    return {data,paving,seed};
  }
  return {path,bake,size,L,ppm};
})();

if(typeof document==='undefined'){
  const ground=islandGround.bake();
  postMessage(ground,[ground.data.buffer,ground.paving.buffer]);
}
