// Live weather and tide reference for the island.
// Weather and solar reference: Changsha (28.23 N, 112.94 E, UTC+8).
// Sea tide reference: Sanya (18.25 N, 109.51 E, UTC+8).
// Open-Meteo needs no key. If either request fails, a deterministic local
// solar and harmonic tide model keeps the island working offline.
function islandEnvironment(options={}){
  const {
    signal,
    fetchImpl = typeof fetch==='function'?fetch.bind(globalThis):null,
    now = ()=>new Date(),
    autoRefresh = true,
  } = options;
  let storage=options.storage;
  // In privacy mode even reading the sessionStorage property can throw.
  if(storage===undefined)try{storage=globalThis.sessionStorage}catch{}
  const WEATHER='https://api.open-meteo.com/v1/forecast?latitude=28.23&longitude=112.94&current=weather_code,temperature_2m,cloud_cover,wind_speed_10m,wind_direction_10m,relative_humidity_2m,rain,showers,snowfall,visibility&daily=sunrise,sunset&timezone=Asia%2FShanghai&forecast_days=1';
  const MARINE='https://marine-api.open-meteo.com/v1/marine?latitude=18.25&longitude=109.51&hourly=sea_level_height_msl&timezone=Asia%2FShanghai&forecast_days=1';
  const CACHE='dirj-environment:v1',TTL=10*60*1000,TZ=8,LAT=28.23,LON=112.94;
  const {sin,cos,tan,atan2,acos,sqrt,PI,abs,min,max,round}=Math;
  const clamp=(v,lo,hi)=>min(hi,max(lo,v));
  const rad=deg=>deg*PI/180;
  // Both one-day forecasts roll over at midnight in Asia/Shanghai.
  const DAY=86400000,OFFSET=TZ*3600000;
  const beijingDay=ms=>Math.floor((ms+OFFSET)/DAY);
  const expiresAt=ms=>min(ms+TTL,(beijingDay(ms)+1)*DAY-OFFSET);
  let weather=null,marine=null,fetchedAt=0,disposed=false,timer,pending,activeController=null,activeTimeout=null;
  let sampleRevision=0,sampleCache=null,marineCache=null;
  const listeners=new Set();

  function readCache(){
    if(!storage)return null;
    try{
      const saved=JSON.parse(storage.getItem(CACHE)||'null');
      if(!saved||typeof saved!=='object')return null;
      const ms=now().getTime();
      if(!Number.isFinite(saved.at)||ms<saved.at||ms>=expiresAt(saved.at))return null;
      if(saved.weather&&!validateWeather(saved.weather))return null;
      if(saved.marine&&!validateMarine(saved.marine))return null;
      if(!saved.weather&&!saved.marine)return null;
      return saved;
    }catch{return null}
  }
  function writeCache(){
    if(!storage)return;
    try{
      if(weather||marine)storage.setItem(CACHE,JSON.stringify({at:fetchedAt,weather,marine}));
      else storage.removeItem(CACHE);
    }catch{}
  }
  function finite(value){
    return value==null||value===''?null:Number.isFinite(Number(value))?Number(value):null;
  }
  function validateWeather(w){
    return w&&w.current&&typeof w.current==='object'&&finite(w.current.weather_code)!==null&&
      finite(w.current.cloud_cover)!==null&&
      (!w.daily||Array.isArray(w.daily.sunrise)&&Array.isArray(w.daily.sunset));
  }
  function validateMarine(m){
    return m&&m.hourly&&Array.isArray(m.hourly.time)&&Array.isArray(m.hourly.sea_level_height_msl)&&
      m.hourly.time.length===m.hourly.sea_level_height_msl.length&&m.hourly.time.length>1&&
      m.hourly.sea_level_height_msl.every(value=>finite(value)!==null);
  }
  function stamp(text){
    if(typeof text!=='string')return NaN;
    // Open-Meteo local timestamps are in Asia/Shanghai without an offset.
    return Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(text)?text:text+(text.length<=16?':00':'')+'+08:00');
  }
  function beijing(date){
    const d=new Date(date.getTime()+OFFSET);
    return {year:d.getUTCFullYear(),month:d.getUTCMonth(),day:d.getUTCDate(),
      hour:d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600};
  }
  // NOAA's compact solar position approximation. Works with no network and
  // is accurate enough to place the light, twilight and afterglow.
  function solar(date){
    const {year,month,day,hour:clock}=beijing(date);
    const start=Date.UTC(year,0,1),today=Date.UTC(year,month,day);
    const doy=round((today-start)/DAY)+1;
    const g=2*PI/365*(doy-1+(clock-12)/24);
    const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g));
    const decl=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g);
    const lat=rad(LAT),tst=clock*60+eq+4*LON-60*TZ,ha=rad(tst/4-180);
    const cosZ=sin(lat)*sin(decl)+cos(lat)*cos(decl)*cos(ha);
    const elevation=90-acos(clamp(cosZ,-1,1))*180/PI;
    let azimuth=atan2(sin(ha),cos(ha)*sin(lat)-tan(decl)*cos(lat))*180/PI+180;
    if(azimuth<0)azimuth+=360;if(azimuth>=360)azimuth-=360;
    const cosH=-tan(lat)*tan(decl);
    const noon=720-4*(LON-15*TZ)-eq;
    let sunrise=NaN,sunset=NaN;
    if(abs(cosH)<=1){
      const half=acos(cosH)*180/PI;
      const dayStart=today-OFFSET;
      sunrise=dayStart+(noon-4*half)*60000;
      sunset=dayStart+(noon+4*half)*60000;
    }
    return {elevation,azimuth,sunrise,sunset};
  }
  function liveSun(date){
    const sun=solar(date);
    if(weather?.daily){
      // A background tab may resume before the midnight refresh completes.
      const day=beijingDay(date.getTime());
      const rise=stamp(weather.daily.sunrise?.[0]),set=stamp(weather.daily.sunset?.[0]);
      if(beijingDay(rise)===day)sun.sunrise=rise;
      if(beijingDay(set)===day)sun.sunset=set;
    }
    return sun;
  }
  function weatherLabel(code,rain,snow,fog){
    // A sky-cover code can coexist with measured precipitation or low visibility.
    if(code<=3){
      if(rain&&snow)return '雨夹雪';
      if(snow)return '雪';
      if(rain)return '雨';
      if(fog>=.5)return '雾';
    }
    if(code===0)return '晴';
    if(code===1)return '晴间多云';
    if(code===2)return '多云';
    if(code===3)return '阴';
    if(code===45||code===48)return '雾';
    if(code>=51&&code<=57)return '毛毛雨';
    if(code===61)return '小雨';
    if(code===63)return '中雨';
    if(code===65)return '大雨';
    if(code===66||code===67)return '冻雨';
    if(code===71)return '小雪';
    if(code===73)return '中雪';
    if(code===75||code===77)return '大雪';
    if(code>=80&&code<=82)return '阵雨';
    if(code===85||code===86)return '阵雪';
    if(code>=95)return '雷雨';
    return '多云';
  }
  function precipitation(code,current){
    let rain=0,snow=0,fog=0;
    const showerCode=code>=80&&code<=82;
    if(code===45)fog=.82;else if(code===48)fog=.72;
    else if(code>=51&&code<=55)rain=.28;else if(code===56||code===57)rain=.4;
    else if(code===61)rain=.45;else if(code===63)rain=.64;else if(code===65)rain=.88;
    else if(code===66||code===67)rain=.55;
    else if(code>=71&&code<=77)snow=code===71?.55:code===73?.75:.9;
    else if(showerCode)rain=code===80?.48:code===81?.68:.9;
    else if(code>=85&&code<=86)snow=code===85?.65:.85;
    else if(code>=95)rain=code===95?.82:.95;
    // Open-Meteo gives amounts over the current interval, in mm of liquid
    // and cm of snow. Missing data uses the WMO estimate; an explicit zero
    // under a precipitation code only suggests a trace lost to rounding.
    const perHour=3600/max(1,finite(current?.interval)??900);
    function intensity(amount,cue,trace,scale){
      if(amount===null)return cue;
      if(amount<=0)return min(cue,trace);
      return clamp(trace+scale*sqrt(amount*perHour),.65*cue,1);
    }
    const steady=finite(current?.rain),showers=finite(current?.showers);
    const liquid=intensity((steady??0)+(showers??0),rain,.14,.28);
    // Zero showers says nothing about missing steady rain, and vice versa.
    rain=(showerCode?showers:steady)===null?max(rain,liquid):liquid;
    snow=intensity(finite(current?.snowfall),snow,.2,.48);
    const visibility=finite(current?.visibility);
    if(visibility!==null)fog=max(fog,clamp(1-visibility/3500,0,1));
    return {rain,snow,fog};
  }
  function sampleTide(ms){
    if(validateMarine(marine)){
      if(marineCache?.source!==marine){
        const times=marine.hourly.time.map(stamp),levels=marine.hourly.sea_level_height_msl.map(Number);
        marineCache={source:marine,times:times.every(Number.isFinite)?times:null,
          levels:levels.every(Number.isFinite)?levels:null};
      }
      const times=marineCache.times,levels=marineCache.levels;
      if(times&&levels){
        const first=times[0],last=times[times.length-1];
        if(ms>=first&&ms<last+3600000){
          const at=clamp(ms,first,last);
          let i=0;while(i<times.length-2&&times[i+1]<at)i++;
          const t0=times[i],t1=times[i+1],u=t1>t0?clamp((at-t0)/(t1-t0),0,1):0;
          const height=levels[i]+(levels[i+1]-levels[i])*u;
          const slope=(levels[i+1]-levels[i])/max(1,t1-t0);
          const lo=min(...levels),hi=max(...levels);
          const gauge=hi-lo<.02?-.425:-.73+clamp((height-lo)/(hi-lo),0,1)*.61;
          let nextHigh=null,nextLow=null;
          for(let j=Math.max(1,i);j<levels.length-1;j++){
            if(times[j]<ms)continue;
            if(nextHigh===null&&levels[j]>=levels[j-1]&&levels[j]>=levels[j+1])nextHigh=times[j];
            if(nextLow===null&&levels[j]<=levels[j-1]&&levels[j]<=levels[j+1])nextLow=times[j];
            if(nextHigh!==null&&nextLow!==null)break;
          }
          if(nextHigh===null){let best=-Infinity;for(let j=i+1;j<levels.length;j++)if(levels[j]>best){best=levels[j];nextHigh=times[j];}}
          if(nextLow===null){let best=Infinity;for(let j=i+1;j<levels.length;j++)if(levels[j]<best){best=levels[j];nextLow=times[j];}}
          return {height,gauge,trend:slope>=0?'rising':'falling',nextHigh,nextLow,source:'live'};
        }
      }
    }
    // Deterministic Sanya harmonic estimate (semidiurnal + diurnal tide).
    const hUTC=ms/3600000;
    const tide=0.35+.52*sin(2*PI*(hUTC-4.2)/12.42)+.18*sin(2*PI*(hUTC-8)/24);
    const slope=cos(2*PI*(hUTC-4.2)/12.42)*.52*2*PI/12.42+cos(2*PI*(hUTC-8)/24)*.18*2*PI/24;
    let nextHigh=null,nextLow=null,prev=tide,rising=slope>=0;
    for(let step=1;step<=144;step++){
      const t=hUTC+step/6;
      const value=0.35+.52*sin(2*PI*(t-4.2)/12.42)+.18*sin(2*PI*(t-8)/24);
      const up=value>=prev;
      if(rising&&!up&&nextHigh===null)nextHigh=ms+step*10*60000;
      if(!rising&&up&&nextLow===null)nextLow=ms+step*10*60000;
      rising=up;prev=value;
      if(nextHigh!==null&&nextLow!==null)break;
    }
    return {height:tide,gauge:-.73+clamp((tide+.35)/1.4,0,1)*.61,trend:slope>=0?'rising':'falling',nextHigh,nextLow,source:'offline'};
  }
  function build(at){
    const date=at instanceof Date?at:new Date(at),ms=date.getTime();
    const {hour:clock}=beijing(date),sun=liveSun(date);
    const current=weather?.current;
    const code=finite(current?.weather_code)??0;
    const cloud=current?clamp((finite(current.cloud_cover)??0)/100,0,1):0;
    const {rain,snow,fog}=precipitation(code,current);
    const wind=max(0,finite(current?.wind_speed_10m)??0),windDirection=finite(current?.wind_direction_10m);
    const temperature=finite(current?.temperature_2m);
    const humidity=finite(current?.relative_humidity_2m);
    const sunrise=sun.sunrise,sunset=sun.sunset;
    const e=sun.elevation;
    const morning=Number.isFinite(sunrise)?ms<sunrise+(Number.isFinite(sunset)?(sunset-sunrise)/2:0):clock<12;
    const phase=e>6?'day':e>-8?(morning?'dawn':'dusk'):'night';
    const night=clamp((2-e)/14,0,1);
    const twilight=clamp(1-abs(e+2)/14,0,1);
    const dusk=morning?0:twilight,dawn=morning?twilight:0;
    const afterglow=Number.isFinite(sunset)&&ms>=sunset?Math.pow(clamp(1-(ms-sunset)/2880000,0,1),1.35):0;
    const starVisibility=clamp(1-cloud*.92-rain*.5-snow*.4-fog*.7,0,1);
    return {
      source:weather?'live':'offline',updatedAt:fetchedAt,
      weather:{code,label:weatherLabel(code,rain,snow,fog),temperature,humidity,wind,windDirection,cloud,rain,snow,fog},
      sun:{elevation:e,azimuth:sun.azimuth,sunrise,sunset,hour:clock},
      phase,night,dusk,dawn,afterglow,starVisibility,
      cloud,rain,snow,fog,wind,windDirection,
      tide:sampleTide(ms),
    };
  }
  function notify(){
    for(const fn of [...listeners]){try{fn()}catch{}}
  }
  async function fetchJson(url,controller){
    if(typeof fetchImpl!=='function')throw new Error('fetch unavailable');
    const response=await fetchImpl(url,{signal:controller.signal,cache:'no-store',headers:{Accept:'application/json'}});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
  function schedule(){
    if(!autoRefresh||disposed)return;
    clearTimeout(timer);
    timer=setTimeout(refresh,max(0,expiresAt(fetchedAt)-now().getTime()));
    timer.unref?.();
  }
  async function fetchAll(fresh){
    // A request started before midnight can finish on the next forecast day.
    // Recovering a missing half must also preserve the original expiry.
    const requestedAt=fresh?.at??now().getTime();
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
    activeController=controller;
    activeTimeout=timeout;
    timeout.unref?.();
    const abort=()=>controller.abort();
    signal?.addEventListener?.('abort',abort,{once:true});
    try{
      const [w,m]=await Promise.allSettled([fresh?.weather||fetchJson(WEATHER,controller),fresh?.marine||fetchJson(MARINE,controller)]);
      if(disposed)return;
      weather=w.status==='fulfilled'&&validateWeather(w.value)?w.value:null;
      marine=m.status==='fulfilled'&&validateMarine(m.value)?m.value:null;
      fetchedAt=requestedAt;
      sampleRevision++;sampleCache=null;marineCache=null;
      writeCache();
    }finally{
      clearTimeout(timeout);signal?.removeEventListener?.('abort',abort);
      if(activeController===controller)activeController=null;
      if(activeTimeout===timeout)activeTimeout=null;
      if(!disposed){
        notify();
        schedule();
      }
    }
  }
  const cached=readCache();
  if(cached){weather=cached.weather||null;marine=cached.marine||null;fetchedAt=cached.at;sampleRevision++}
  function refresh(){
    if(disposed)return Promise.resolve(build(now()));
    if(pending)return pending;
    const fresh=readCache();
    if(fresh?.weather&&fresh.marine){
      weather=fresh.weather;marine=fresh.marine;fetchedAt=fresh.at;
      sampleRevision++;sampleCache=null;marineCache=null;
      schedule();
      const summary=build(now());
      notify();return Promise.resolve(summary);
    }
    pending=fetchAll(fresh).then(()=>build(now())).finally(()=>{pending=null});
    return pending;
  }
  function subscribe(fn){
    listeners.add(fn);return ()=>listeners.delete(fn);
  }
  function dispose(){
    disposed=true;clearTimeout(timer);listeners.clear();
    activeController?.abort();activeController=null;
    if(activeTimeout){clearTimeout(activeTimeout);activeTimeout=null}
    signal?.removeEventListener?.('abort',dispose);
  }
  signal?.addEventListener?.('abort',dispose,{once:true});
  function sample(at=now()){
    const date=at instanceof Date?at:new Date(at),bucket=Math.floor(date.getTime()/1000);
    if(sampleCache&&sampleCache.revision===sampleRevision&&sampleCache.bucket===bucket)return sampleCache.value;
    const value=build(date);
    sampleCache={revision:sampleRevision,bucket,value};
    return value;
  }
  return {
    get source(){return weather?'live':'offline'},
    get updatedAt(){return fetchedAt},
    refresh,subscribe,dispose,sample,
  };
}
