// Build ambient noise off the animation thread. Web Audio resamples to the device rate.
const rate=44100;
const sea=new Float32Array(rate*5);
for(let j=0;j<sea.length;j++)sea[j]=(Math.random()-.5)*(.17+.105*Math.sin(j/sea.length*Math.PI*2));
const rain=Array.from({length:2},()=>{
  const data=new Float32Array(rate*9);let low=0;
  for(let i=0;i<data.length;i++)data[i]=(low=low*.928+.047*(Math.random()-.5))+.023*(Math.random()-.5);
  for(let n=0;n<236;n++){
    const start=Math.floor(Math.random()*data.length),tone=(600+Math.random()*1530)*Math.PI*2/rate;
    for(let i=0;i<rate*.054;i++)data[(start+i)%data.length]+=.038*Math.sin(i*tone)*Math.exp(-i*120/rate)*(Math.random()+.12);
  }
  return data;
});
postMessage({rate,sea,rain},[sea.buffer,...rain.map(channel=>channel.buffer)]);
close();
