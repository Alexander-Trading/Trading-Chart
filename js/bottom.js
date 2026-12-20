/* BTC cycle indicators. Daily UTC closes, never chart-timeframe SMA.
   Coin Metrics Community PriceUSD (shared with P2V) and CapMVRVCur.
   No forward-filling of missing daily observations or use of future values. */
const BOT_TYPES=['MAYER','MAYERP','BPT','BPTP','MVRV','MVRVP','BOTTOM'];
const BOT_P2V=Object.freeze({m:1,n:365,hl:730});
const BOT={mvrv:null,at:0,pending:null,attempted:0,initialized:false,err:false,priceRef:null,mvrvRef:null,models:{}};
const botRankDays=365;
function botNormalizeMvrv(rows,now=Date.now()){
  const m=new Map();
  for(const r of rows||[]){
    const t=Number(r.t),v=Number(r.v);
    if(Number.isSafeInteger(t)&&t%P2V_DAY===0&&t>=Date.UTC(2010,6,1)&&t<=now&&Number.isFinite(v)&&v>0) m.set(t,v);
  }
  return [...m].sort((a,b)=>a[0]-b[0]).map(([t,value])=>({t,value}));
}
function botValidMvrv(rows){
  return rows.length>=1000&&rows[0].t<=Date.UTC(2015,0,1)&&rows.length>=.9*((rows.at(-1).t-rows[0].t)/P2V_DAY+1);
}
// Historical midrank against earlier valid observations only. Ties share rank.
function botPercentile(rows,min=botRankDays){
  const rank=[];
  return rows.map(({t,value})=>{
    if(value==null||!Number.isFinite(value)) return {t,value:null};
    const lo=p2vLower(rank,value);
    let hi=lo,r=rank.length;
    while(hi<r){const m=(hi+r)>>>1;if(rank[m]<=value)hi=m+1;else r=m;}
    const v=rank.length>=min?100*(lo+(hi-lo)/2)/rank.length:null;
    rank.splice(lo,0,value);
    return {t,value:v};
  });
}
function botPriceModels(rows){
  const mayer=[],bpt=[];
  let run=0,sum200=0,sum1460=0,sq1460=0;
  for(let i=0;i<rows.length;i++){
    const {t,p}=rows[i];
    if(!i||t-rows[i-1].t!==P2V_DAY){run=0;sum200=0;sum1460=0;sq1460=0;}
    run++;sum200+=p;sum1460+=p;sq1460+=p*p;
    if(run>200)sum200-=rows[i-200].p;
    if(run>1460){const old=rows[i-1460].p;sum1460-=old;sq1460-=old*old;}
    const mean=sum1460/1460;
    let variance=sq1460/1460-mean*mean;
    // Recompute near zero to avoid cancellation; constant prices have no BPT.
    if(run>=1460&&variance<=mean*mean*1e-10){
      variance=0;
      for(let j=i-1459;j<=i;j++)variance+=(rows[j].p-mean)**2/1460;
    }
    mayer.push({t,value:run>=200&&sum200>0?p/(sum200/200):null});
    bpt.push({t,value:run>=1460&&variance>mean*mean*1e-24?(p-mean)/Math.sqrt(variance):null});
  }
  return {MAYER:mayer,MAYERP:botPercentile(mayer),BPT:bpt,BPTP:botPercentile(bpt)};
}
// All four ranks must be present on the same UTC day; no partial score.
function botScore(mayer,bpt,mvrv,p2v){
  const others=[bpt,mvrv,p2v].map(rows=>new Map(rows.map(r=>[r.t,r.value])));
  return mayer.map(({t,value})=>{
    const v=[value,...others.map(m=>m.get(t))];
    return {t,value:v.every(n=>n!=null&&Number.isFinite(n)&&n>=0&&n<=100)?100-v.reduce((a,b)=>a+b,0)/4:null};
  });
}
async function botFetchMvrv(){
  const origin='https://community-api.coinmetrics.io';
  let url=origin+'/v4/timeseries/asset-metrics?assets=btc&metrics=CapMVRVCur&frequency=1d&start_time=2010-07-01&page_size=10000';
  const rows=[];
  for(let i=0;url&&i<12;i++){
    const u=new URL(url,origin);
    if(![origin,'https://api.coinmetrics.io'].includes(u.origin)||u.pathname!=='/v4/timeseries/asset-metrics')throw Error('Datenquelle');
    const page=await getJSON(u.href,20000);
    if(!Array.isArray(page.data))throw Error('Format');
    for(const r of page.data)if(r.asset==='btc'&&r.CapMVRVCur!=null)rows.push({t:Date.parse(r.time)+P2V_DAY,v:r.CapMVRVCur});
    url=page.next_page_url||null;
  }
  if(url)throw Error('Unvollständige Historie');
  const clean=botNormalizeMvrv(rows);
  if(!botValidMvrv(clean))throw Error('Historie zu kurz oder lückenhaft');
  return clean;
}
function botEnsureMvrv(){
  if(!BOT.initialized){
    BOT.initialized=true;
    const c=store.get('bottom.mvrv.v1',null);
    if(Array.isArray(c?.rows)){
      const rows=botNormalizeMvrv(c.rows.map(r=>({t:r.t,v:r.value})));
      if(botValidMvrv(rows)){BOT.mvrv=rows;BOT.at=Math.min(Date.now(),Number(c.at)||0);}
    }
  }
  const now=Date.now();
  if(BOT.pending||(BOT.mvrv&&now-BOT.at<6*3600e3)||(BOT.attempted&&now-BOT.attempted<120e3))return;
  BOT.attempted=now;BOT.err=false;
  BOT.pending=botFetchMvrv().then(rows=>{
    BOT.mvrv=rows;BOT.at=Date.now();store.set('bottom.mvrv.v1',{at:BOT.at,rows});
  }).catch(()=>{BOT.err=true;}).finally(()=>{
    BOT.pending=null;
    if(typeof chart!=='undefined'&&chart&&p2vBtc()&&S.inds.some(x=>['MVRV','MVRVP','BOTTOM'].includes(x.t)))setAll();
  });
}
function botModel(type){
  if(BOT.priceRef!==P2V.rows){
    BOT.priceRef=P2V.rows;
    Object.assign(BOT.models,botPriceModels(P2V.rows||[]));delete BOT.models.BOTTOM;
  }
  if(BOT.mvrvRef!==BOT.mvrv){
    BOT.mvrvRef=BOT.mvrv;BOT.models.MVRV=BOT.mvrv||[];
    BOT.models.MVRVP=botPercentile(BOT.models.MVRV);delete BOT.models.BOTTOM;
  }
  if(type==='BOTTOM'&&!BOT.models.BOTTOM&&P2V.rows&&BOT.mvrv){
    BOT.models.BOTTOM=botScore(BOT.models.MAYERP,BOT.models.BPTP,BOT.models.MVRVP,p2vCompute(P2V.rows,BOT_P2V));
  }
  return BOT.models[type]||[];
}
function botCalc(bars,p,type){
  const l=Array(bars.length).fill(null),stamps=Array(bars.length).fill(null);
  if(!p2vBtc()||!bars.length)return {l,stamps};
  if(!['MVRV','MVRVP'].includes(type))p2vEnsure();
  if(['MVRV','MVRVP','BOTTOM'].includes(type))botEnsureMvrv();
  const model=botModel(type),now=Date.now();
  for(let i=0;i<bars.length;i++){
    const t=p2vBarEnd(bars[i],S.tf,now);
    let lo=0,hi=model.length;
    while(lo<hi){const m=(lo+hi)>>>1;if(model[m].t<=t)lo=m+1;else hi=m;}
    const r=model[lo-1];
    // Hold a completed daily value only within the next UTC day.
    // Missing days, insufficient warm-up or stale API data are blank.
    if(r&&t-r.t<P2V_DAY&&r.value!=null){l[i]=r.value;stamps[i]=r.t;}
  }
  return {l,stamps};
}
function botColor(x,v){
  const {bottomLevels:[low,high],bottomReverse:reverse}=CAT[x.t];
  return v<=low?(reverse?x.c.upper:x.c.lower):v>=high?(reverse?x.c.lower:x.c.upper):x.c.l;
}
function botVals(x,i){
  if(!p2vBtc())return '<span>nur für BTC</span>';
  const type=x.t,price=!['MVRV','MVRVP'].includes(type),chain=['MVRV','MVRVP','BOTTOM'].includes(type);
  if(price&&!P2V.rows||chain&&!BOT.mvrv){
    const err=(price&&!P2V.rows&&P2V.err)||(chain&&!BOT.mvrv&&BOT.err);
    return '<span>'+(err?'Tagesdaten nicht erreichbar':'lädt Tagesdaten …')+'</span>';
  }
  const v=x.R?.l?.[i],t=x.R?.stamps?.[i];
  if(v==null)return '<span>keine gültigen Tagesdaten</span>';
  const date=new Date(t-P2V_DAY).toISOString().slice(0,10);
  const suffix=type==='BOTTOM'?' / 100':type.endsWith('P')&&type!=='BPT'?' %':'';
  return '<span style="color:'+esc(botColor(x,v))+'" title="Coin Metrics · UTC-Tagesabschluss '+date+'">'+fmt(v,2)+suffix+'</span>';
}
