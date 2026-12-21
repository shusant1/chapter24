/* Coming Time · Toronto seasonal daylight (offline, no weather API). */
(() => {
  'use strict';
  const LAT = 43.6532, LONG = -79.3832, ZONE = 'America/Toronto';
  const DEG = Math.PI / 180;
  // Weather presets describe a chosen mood, not actual or forecast conditions.
  const MODES = [
    {id:'auto',name:'Auto',icon:'◒'},
    {id:'sunny',name:'Sunny',icon:'☀'},
    {id:'cloudy',name:'Cloudy',icon:'☁'},
    {id:'rainy',name:'Rainy',icon:'☂'},
    {id:'snowy',name:'Snowy',icon:'❄'},
    {id:'night',name:'Clear Night',icon:'☾'}
  ];
  // Cool-neutral reference light with a deliberately brief, understated
  // sunrise/sunset warmth. Colours are authored, not weather observations.
  const SEASONS = {
    winter:{night:'#27384a',predawn:'#637b91',morning:'#b2c6d2',day:'#d6e2e8',late:'#b9c8d0',dusk:'#647b91'},
    spring:{night:'#273b51',predawn:'#7c95ac',morning:'#bdd2dd',day:'#dfebed',late:'#c3d4d8',dusk:'#6b8298'},
    summer:{night:'#263b54',predawn:'#819bb1',morning:'#c2d7e3',day:'#e0ebf0',late:'#cbdce4',dusk:'#70879e'},
    autumn:{night:'#2b394b',predawn:'#768a9c',morning:'#b5c9d3',day:'#d6e1e7',late:'#b8c9d1',dusk:'#687d92'}
  };
  const parseDate = day => {const [y,m,d]=day.split('-').map(Number);return {y,m,d};};
  function seasonFor(day) {const {m}=parseDate(day);return m===12||m<=2?'winter':m<=5?'spring':m<=8?'summer':'autumn';}
  const formatToronto = date => {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date);
    const obj=Object.fromEntries(parts.filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
    return {date:`${obj.year}-${String(obj.month).padStart(2,'0')}-${String(obj.day).padStart(2,'0')}`,minute:(obj.hour%24)*60+obj.minute,second:obj.second};
  };
  /* NOAA approximation: solar declination/equation of time, then local Toronto clock time. */
  function solarTimes(day){
    const {y,m,d}=parseDate(day);
    const N=Math.round((Date.UTC(y,m-1,d)-Date.UTC(y,0,0))/86400000);
    const gamma=2*Math.PI/365*(N-1);
    const eq=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
    const dec=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
    const h=Math.acos(Math.max(-1,Math.min(1,(Math.cos(90.833*DEG)/(Math.cos(LAT*DEG)*Math.cos(dec)))-Math.tan(LAT*DEG)*Math.tan(dec))))/DEG;
    const noonUTC=720-4*LONG-eq;
    const base=Date.UTC(y,m-1,d);
    const rise=formatToronto(new Date(base+(noonUTC-4*h)*60000)).minute;
    const set=formatToronto(new Date(base+(noonUTC+4*h)*60000)).minute;
    return {rise,set,season:seasonFor(day)};
  }
  function mix(a,b,p){
    const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));const A=rgb(a),B=rgb(b);
    return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*p).toString(16).padStart(2,'0')).join('');
  }
  function atmospheric(base,mode){
    const p={...base};
    if(mode==='sunny'){
      p.morning=mix(p.morning,'#b6d5ea',.31);
      p.day=mix(p.day,'#eaf2f6',.38);
      p.late=mix(p.late,'#c9dbe4',.28);
      p.predawn=mix(p.predawn,'#6687a5',.18);
    } else if(mode==='cloudy'){
      p.predawn=mix(p.predawn,'#73818c',.32);
      p.morning=mix(p.morning,'#b3bcc2',.56);
      p.day=mix(p.day,'#c9d0d4',.62);
      p.late=mix(p.late,'#adb9c1',.60);
      p.dusk=mix(p.dusk,'#697582',.35);
    } else if(mode==='rainy'){
      p.night=mix(p.night,'#273340',.35);
      p.predawn=mix(p.predawn,'#687884',.58);
      p.morning=mix(p.morning,'#91a2ac',.64);
      p.day=mix(p.day,'#afbbc2',.75);
      p.late=mix(p.late,'#98a6b0',.72);
      p.dusk=mix(p.dusk,'#4c6072',.54);
    } else if(mode==='snowy'){
      p.night=mix(p.night,'#425466',.26);
      p.predawn=mix(p.predawn,'#91a4b5',.35);
      p.morning=mix(p.morning,'#d8e2e8',.65);
      p.day=mix(p.day,'#e8eff3',.60);
      p.late=mix(p.late,'#d2dfe6',.56);
      p.dusk=mix(p.dusk,'#8396a8',.45);
    } else if(mode==='night'){
      for(const k of ['predawn','morning','day','late','dusk'])p[k]=mix(p[k],'#293c51',.81);
      p.night=mix(p.night,'#1b2a3b',.53);
    }
    return p;
  }
  function gradient(day,mode='auto'){
    const solar=solarTimes(day),p=atmospheric(SEASONS[solar.season],mode);
    const rise=solar.rise,set=solar.set,noon=(rise+set)/2;
    // Clear days: a restrained orange tint only very close to the sun's horizon.
    // Heavy cloud and rain: hardly any warm edge. Night override: none.
    const glow=mode==='night'?0:mode==='rainy'?.025:mode==='cloudy'?.045:mode==='snowy'?.07:mode==='sunny'?.20:.12;
    const morningWarm=mix(p.morning,'#df9e65',glow);
    const eveningWarm=mix(p.late,'#d58d57',glow*1.25);
    const early=mix(p.night,p.predawn,.42);
    const stops=[
      {t:0,c:p.night},
      {t:rise-95,c:p.night},
      {t:rise-43,c:early},
      {t:rise-12,c:p.predawn},
      {t:rise+8,c:morningWarm},
      {t:rise+44,c:p.morning},
      {t:noon,c:p.day},
      {t:set-88,c:p.late},
      {t:set-14,c:p.late},
      {t:set+6,c:eveningWarm},
      {t:set+32,c:p.dusk},
      {t:set+82,c:p.night},
      {t:1440,c:p.night}
    ].sort((a,b)=>a.t-b.t);
    function sample(t){
      if(t<=stops[0].t)return stops[0].c;
      for(let i=1;i<stops.length;i++)if(t<=stops[i].t){
        const a=stops[i-1],b=stops[i];
        return mix(a.c,b.c,Math.max(0,Math.min(1,(t-a.t)/Math.max(1,b.t-a.t))));
      }
      return stops[stops.length-1].c;
    }
    const visible=[{t:360,c:sample(360)},...stops.filter(s=>s.t>360&&s.t<1440),{t:1440,c:sample(1440)}];
    const css=visible.map(s=>`${s.c} ${((s.t-360)/1080*100).toFixed(2)}%`).join(',');
    return {gradient:`linear-gradient(to bottom,${css})`,...solar,
      sunrisePct:Math.min(100,Math.max(0,(rise-360)/1080*100)),
      sunsetPct:Math.min(100,Math.max(0,(set-360)/1080*100))};
  }
  function midnightRemaining(date){
    const t=formatToronto(date);let remaining=86400-t.minute*60-t.second;
    // March/November DST changes only matter when the clock is before the 02:00 switch.
    // Current offset and next Toronto midnight offset give the actual elapsed seconds.
    const {y,m,d}=parseDate(t.date),start=Date.UTC(y,m-1,d),end=start+86400000;
    const offset=instant=>{
      const local=formatToronto(instant),u=new Date(instant);
      const actual=Date.UTC(u.getUTCFullYear(),u.getUTCMonth(),u.getUTCDate(),u.getUTCHours(),u.getUTCMinutes());
      const p=parseDate(local.date);const apparent=Date.UTC(p.y,p.m-1,p.d,Math.floor(local.minute/60),local.minute%60);
      return Math.round((apparent-actual)/60000);
    };
    const todayOffset=offset(date),tomorrowOffset=offset(new Date(end+12*3600000));
    // For days with a DST jump after the present moment, the clock-time gap differs.
    remaining+=(todayOffset-tomorrowOffset)*60;
    return Math.max(0,remaining);
  }
  window.P30Sky={MODES,ZONE,seasonFor,solarTimes,gradient,formatToronto,midnightRemaining};
})();
