// Historic model replay: deterministic mathematical cases plus optional real Coin Metrics data.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({console,Date,Map,Math,Number,Array,Object,URL,fetch,AbortController,setTimeout,clearTimeout});
for(const f of ['p2v.js','bottom.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',f),'utf8'),ctx);
const run=code=>vm.runInContext(code,ctx);
const D=86400000, start=Date.UTC(2010,6,18);
const fixture=Array.from({length:6000},(_,i)=>({t:start+i*D,p:Math.exp(-1.5+.002*i+1.6*Math.sin(i/220)+.08*Math.sin(i/7))}));
const chain=fixture.map((r,i)=>({t:r.t,value:1.55+.9*Math.sin(i/220)+.1*Math.sin(i/7)}));
function compare(rows,mvrv,real=false){
  ctx.rows=rows;ctx.chain=mvrv;
  run(`globalThis.models=botPriceModels(rows);globalThis.mRanks=botPercentile(chain);
  globalThis.pRanks=p2vCompute(rows,BOT_P2V);globalThis.score=botScore(models.MAYERP,models.BPTP,mRanks,pRanks)`);
  const n=rows.length-100;
  const m=ctx.models, score=ctx.score;
  assert.ok(m.MAYER.some(r=>r.value!==null));assert.ok(m.BPT.some(r=>r.value!==null));
  assert.ok(m.MAYERP.every(r=>r.value===null||r.value>=0&&r.value<=100));
  assert.ok(m.BPTP.every(r=>r.value===null||r.value>=0&&r.value<=100));
  assert.ok(score.some(r=>r.value!==null));assert.ok(score.every(r=>r.value===null||r.value>=0&&r.value<=100));
  assert.ok(m.MAYER.slice(0,199).every(r=>r.value===null));assert.ok(m.BPT.slice(0,1459).every(r=>r.value===null));
  // Complete replay on truncated history must reproduce all past outputs exactly.
  ctx.cut=n;
  run(`globalThis.truncated=botPriceModels(rows.slice(0,cut));globalThis.truncatedScore=botScore(truncated.MAYERP,truncated.BPTP,botPercentile(chain.filter(r=>r.t<=rows[cut-1].t)),p2vCompute(rows.slice(0,cut),BOT_P2V))`);
  for(const key of Object.keys(m))assert.deepEqual(ctx.truncated[key],m[key].slice(0,n));
  assert.deepEqual(ctx.truncatedScore,score.slice(0,n));
  // Compare rolling formulas to independent brute force calculation.
  for(const i of [1459,2000,n-1]){
    for(const [key,w] of [['BPT',1460],['MAYER',200]]){
      const arr=rows.slice(i-w+1,i+1);
      if(arr.at(-1).t-arr[0].t!==(w-1)*D)continue;
      const avg=arr.reduce((s,r)=>s+r.p,0)/w;
      const variance=arr.reduce((s,r)=>s+(r.p-avg)**2,0)/w;
      const v=key==='BPT'?(rows[i].p-avg)/Math.sqrt(variance):rows[i].p/avg;
      assert.ok(Math.abs(m[key][i].value-v)<1e-8,key);
    }
  }
  // Independent historical ranks using direct counts, not the sorted insertion algorithm.
  for(const [raw,ranks] of [[m.MAYER,m.MAYERP],[m.BPT,m.BPTP],[mvrv,ctx.mRanks]]){
    for(let i=0;i<raw.length;i+=Math.max(1,Math.floor(raw.length/50))){
      const v=raw[i].value,prev=raw.slice(0,i).map(r=>r.value).filter(x=>x!=null&&Number.isFinite(x));
      const expected=v==null||prev.length<365?null:100*(prev.filter(x=>x<v).length+prev.filter(x=>x===v).length/2)/prev.length;
      assert.equal(ranks[i].value,expected,'independent historical rank');
    }
  }
  if(real){
    // Report fixed historical dates, not selected to optimize a threshold.
    const ds=['2015-01-14','2017-12-17','2018-12-15','2020-03-12','2021-11-10','2022-11-21'];
    const map=a=>new Map(a.map(r=>[r.t,r.value]));
    const all=[m.MAYER,m.MAYERP,m.BPT,m.BPTP,chain,ctx.mRanks,ctx.pRanks,score].map(map);
    const output=ds.map(date=>{
      const t=Date.parse(date)+D;
      const vals=all.map(a=>a.get(t));
      return {date,...Object.fromEntries(['mayer','mayerRank','bpt','bptRank','mvrv','mvrvRank','p2vRank','bottomScore'].map((k,i)=>[k,vals[i]==null?null:+vals[i].toFixed(3)]))};
    });
    console.log('Fixed-date historical replay (daily observation; no predictive performance claim):');
    console.table(output);
    assert.ok(output.slice(1).every(r=>r.bottomScore!==null),'historical coverage');
  }
}
compare(fixture,chain);
assert.deepEqual(Array.from(run('botPercentile([{t:1,value:2},{t:2,value:2},{t:3,value:1},{t:4,value:3}],1).map(r=>r.value)')),[null,50,0,100]);
assert.equal(run('botScore([{t:1,value:10}],[{t:1,value:20}],[{t:1,value:30}],[{t:1,value:40}])[0].value'),75);
assert.equal(run('botScore([{t:1,value:10}],[{t:1,value:20}],[{t:2,value:30}],[{t:1,value:40}])[0].value'),null);
ctx.constant=fixture.slice(0,1600).map(r=>({...r,p:10}));
assert.ok(run('botPriceModels(constant).BPT.every(r=>r.value===null)'));
ctx.gapped=fixture.filter((_,i)=>i!==2000);
assert.ok(run('botPriceModels(gapped).BPT.slice(2000,3459).every(r=>r.value===null)'));
console.log('PASS: formula warm-up, four-year/200-day windows, exact prefix invariance, ranks/ties, strict same-date score, zero variance and gaps.');
async function apiRows(metrics='PriceUSD,CapMVRVCur'){
  const url=new URL('https://community-api.coinmetrics.io/v4/timeseries/asset-metrics');
  url.search=new URLSearchParams({assets:'btc',metrics,frequency:'1d',start_time:'2010-07-01',end_time:'2025-12-31',page_size:'10000'});
  let next=url.href,raw=[];
  for(let i=0;next&&i<12;i++){
    const u=new URL(next,url.origin);
    if(!['https://community-api.coinmetrics.io','https://api.coinmetrics.io'].includes(u.origin)||u.pathname!==url.pathname)throw Error('Unexpected data URL');
    const r=await fetch(u,{signal:AbortSignal.timeout(25000)});
    if(!r.ok)throw Error('Coin Metrics HTTP '+r.status);
    const j=await r.json();raw.push(...j.data);next=j.next_page_url;
  }
  assert.ok(!next);
  return raw;
}
async function live(){
  let raw,source='Coin Metrics Community API';
  try{raw=await apiRows();if(raw.filter(r=>r.PriceUSD!=null&&r.CapMVRVCur!=null).length<5000)throw Error('Insufficient API history');}
  catch(e){
    console.log('API unavailable, attempting official Coin Metrics CSV:',e.message);
    const r=await fetch('https://raw.githubusercontent.com/coinmetrics/data/master/csv/btc.csv',{signal:AbortSignal.timeout(25000)});
    if(!r.ok)throw Error('Official CSV HTTP '+r.status);
    const [header,...lines]=(await r.text()).trim().split(/\r?\n/);
    const cols=header.split(',');for(const k of ['time','PriceUSD','CapMVRVCur'])assert.ok(cols.includes(k),'CSV column '+k);
    raw=lines.map(line=>{const values=line.split(',');return Object.fromEntries(['time','PriceUSD','CapMVRVCur'].map(k=>[k,values[cols.indexOf(k)]||null]));}).filter(r=>r.time>='2010-07-01'&&r.time<'2026-01-01');
    source='Coin Metrics official community CSV';
  }
  console.log('Historical source: '+source);
  // Raw ratio check is separate because individual cap metrics may require
  // a different data entitlement. A denied endpoint must not hide the replay.
  let components=null;
  try{components=await apiRows('CapMrktCurUSD,CapRealUSD');}
  catch(e){console.log('Independent raw MVRV component check unavailable: '+e.message);}
  if(components){
    const ratios=new Map(raw.map(r=>[r.time,Number(r.CapMVRVCur)]));
    const checked=components.filter(r=>ratios.get(r.time)>0&&Number(r.CapMrktCurUSD)>0&&Number(r.CapRealUSD)>0);
    if(checked.length<5000)console.log('Independent raw MVRV component check incomplete: '+checked.length+' dates.');
    else{
      for(const r of checked)assert.ok(Math.abs((Number(r.CapMrktCurUSD)/Number(r.CapRealUSD))/ratios.get(r.time)-1)<1e-4,'MVRV source consistency '+r.time);
      console.log('PASS: MVRV ratio verified against source market cap / realized cap on '+checked.length+' dates.');
    }
  }
  ctx.raw=raw;
  const prices=run('p2vNormalize(raw.filter(r=>r.PriceUSD!=null).map(r=>({t:Date.parse(r.time)+P2V_DAY,p:r.PriceUSD})))');
  const mv=run('botNormalizeMvrv(raw.filter(r=>r.CapMVRVCur!=null).map(r=>({t:Date.parse(r.time)+P2V_DAY,v:r.CapMVRVCur})))');
  assert.ok(prices.length>5000&&mv.length>5000,'real data coverage');
  compare(prices,mv,true);
  console.log('PASS: real historical replay, '+prices.length+' daily prices, '+mv.length+' MVRV observations.');
}
if(process.argv.includes('--live'))live().catch(e=>{console.error(e);process.exitCode=1;});
