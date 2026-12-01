// Node 20+. node erken-firsat.cjs bist | kripto | test
// KRIPTO_TR_DOSYA: botun tarihli Binance TR evreni {t: epochMs, L:["BTC",...]}.
// TARAYICI_DEFTER: iki piyasanın paylaştığı kalıcı JSON dosyasının yolu.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const DAY = 86400000, BAR = 900000;
const dateTR = t => new Date(t + 3*3600000).toISOString().slice(0,10);
const mean = a => a.reduce((s,x) => s+x,0)/a.length;
const median = a => { const v = [...a].sort((x,y)=>x-y); return (v[(v.length-1)>>1]+v[v.length>>1])/2; };
const maxH = a => Math.max(...a.map(x=>x.h));
const minL = a => Math.min(...a.map(x=>x.l));
async function json(url, opts = {}) {
  const response = await fetch(url,{...opts,headers:{'User-Agent':'Mozilla/5.0','Content-Type':'application/json'},signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error('HTTP '+response.status+' '+new URL(url).hostname);
  return response.json();
}
async function universe(m) {
  if (m === 'bist') {
    const j = await json('https://scanner.tradingview.com/turkey/scan',{method:'POST',body:JSON.stringify({markets:['turkey'],filter:[{left:'type',operation:'equal',right:'stock'},{left:'Value.Traded',operation:'greater',right:2e7}],columns:['name'],sort:{sortBy:'Value.Traded',sortOrder:'desc'},range:[0,150]})});
    return j.data.map(x=>x.d[0]).filter(s=>/^[A-Z0-9]{3,6}$/.test(s));
  }
  let bases;
  if (process.env.KRIPTO_TR_DOSYA) {
    const j = JSON.parse(fs.readFileSync(process.env.KRIPTO_TR_DOSYA,'utf8'));
    const age = Date.now()-Number(j.t);
    if (!(age>=0 && age<=DAY) || !Array.isArray(j.L)) throw Error('TR evren kaydı eksik veya 24 saatten eski');
    bases = j.L;
  } else {
    const j = await json('https://www.binance.tr/open/v1/common/symbols');
    bases = j.data.list.filter(x=>Number(x.spotTradingEnable??1)===1 && [undefined,null,1,'1','TRADING'].includes(x.status)).map(x=>x.baseAsset);
  }
  const tr = new Set(bases);
  const tick = await json('https://data-api.binance.vision/api/v3/ticker/24hr');
  return tick.filter(x=>x.symbol.endsWith('USDT') && tr.has(x.symbol.slice(0,-4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY)USDT$/.test(x.symbol) && +x.quoteVolume>=1e6)
    .sort((a,b)=>b.quoteVolume-a.quoteVolume).slice(0,150).map(x=>x.symbol);
}
async function bars(m,s,now) {
  if (m==='kripto') {
    const j=await json('https://data-api.binance.vision/api/v3/klines?interval=15m&limit=100&symbol='+encodeURIComponent(s));
    return j.filter(k=>+k[6]<now).map(k=>({t:+k[0],h:+k[2],l:+k[3],c:+k[4],v:+k[7]}));
  }
  const j=await json('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(s)+'.IS?range=6mo&interval=1d');
  const r=j.chart.result[0], q=r.indicators.quote[0];
  return r.timestamp.map((t,i)=>({t:t*1000,h:q.high[i],l:q.low[i],c:q.close[i],v:q.volume[i]*q.close[i]}));
}
function evaluate(m,s,a,now) {
  const crypto=m==='kripto', count=crypto?96:60;
  if(a.length<count+1) return;
  const sample=a.slice(-(count+1)), k=sample.at(-1), history=sample.slice(0,-1);
  if(sample.some((b,i)=>![b.h,b.l,b.c,b.v].every(Number.isFinite)||b.l<=0||b.h<b.c||b.l>b.c||b.v<0||(i && (b.t<=sample[i-1].t || (crypto && b.t-sample[i-1].t!==BAR))))) return;
  if(crypto ? (now<k.t+BAR || now-k.t>=2*BAR) : (dateTR(k.t)!==dateTR(now) || (now+3*3600000)%DAY< (18*60+25)*60000)) return;
  const base=history.slice(crypto?-8:-5), prior=history.slice(crypto?-32:-20,-base.length);
  const lid=maxH(base), floor=minL(base), span=lid/floor-1, previousSpan=maxH(prior)/minL(prior)-1;
  const change=k.c/history.at(crypto?-4:-1).c-1, fromBase=k.c/floor-1;
  const typicalVolume=median(history.slice(-20).map(b=>b.v));
  if(!typicalVolume) return;
  const volume=k.v/typicalVolume, prev=history.at(-1);
  const anchor=history.at(crypto?-16:-5).c;
  const priorMove=prev.c/anchor-1, currentMove=k.c/anchor-1;
  const recent=history.slice(-3), pivot=maxH(recent), support=minL(recent);
  const rebound=priorMove<=-0.05 && k.c>prev.h && volume>=1.25;
  const follow=currentMove>=0.03 && currentMove<=0.12 && prev.c>anchor &&
    pivot/support<=1.04 && k.c>pivot && volume>=1.5;
  if(rebound || follow) {
    return {market:m,symbol:s,bar:k.t,status:'TEYIT',setup:rebound?'TEPKI':'DEVAM',price:k.c,
      currency:crypto?'USDT':'TL',anchor,priorMovePct:priorMove*100,currentMovePct:currentMove*100,
      trigger:rebound?prev.h:pivot,invalidBelow:support,volumeMultiple:volume};
  }
  if(!typicalVolume || !previousSpan || span>0.035 || span>0.75*previousSpan ||
     change>0.02 || fromBase>0.02 || k.c<lid*0.99 || k.c<floor ||
     k.h/floor>1.04 || (crypto && k.c/minL(history)>1.12)) return;
  const confirmed=k.c>=lid && volume>=1.5;
  if(!confirmed && (k.c>=lid || mean(base.map(b=>b.v))>typicalVolume)) return;
  return {market:m,symbol:s,bar:k.t,status:confirmed?'TEYIT':'IZLE',setup:'SIKISMA',price:k.c,currency:crypto?'USDT':'TL',baseLow:floor,trigger:lid,
    maxEntry:Math.min(floor*1.02,history.at(crypto?-4:-1).c*1.02),invalidBelow:floor,
    volumeMultiple:volume,baseMovePct:100*fromBase,windowMovePct:100*change,compression:span/previousSpan};
}
function commit(rows,now,file) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const lock=file+'.lock';
  const fd=fs.openSync(lock,'wx');
  try {
    const log=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
    const day=dateTR(now), used=log.filter(x=>x.day===day && x.status==='TEYIT').length;
    const seen=new Set(log.filter(x=>x.day===day).map(x=>[x.market,x.symbol,x.status].join('/')));
    let slots=Math.max(0,3-used);
    const fresh=[];
    for(const r of rows) {
      const key=[r.market,r.symbol,r.status].join('/');
      if(seen.has(key) || (r.status==='TEYIT' && !slots)) continue;
      if(r.status==='TEYIT') slots--;
      fresh.push({...r,day,observedAt:now}); seen.add(key);
    }
    fs.writeFileSync(file+'.tmp',JSON.stringify([...log,...fresh],null,2));
    fs.renameSync(file+'.tmp',file);
    return fresh;
  } finally {fs.closeSync(fd);fs.unlinkSync(lock);}
}
async function main(m) {
  if(m==='test') {
    const now=Date.UTC(2026,10,30,21), seq=Array.from({length:97},(_,i)=>({t:now-(97-i)*BAR,h:i<88?102:100.7,l:i<88?98:99.8,c:100,v:100}));
    const last=seq.at(-1);Object.assign(last,{h:101,c:100.8,v:210});
    assert.equal(evaluate('kripto','TEST',seq,now).status,'TEYIT');
    assert.equal(evaluate('kripto','TEST',seq,now+BAR),undefined);
    Object.assign(last,{h:142,c:140});assert.equal(evaluate('kripto','TEST',seq,now),undefined);
    Object.assign(last,{h:100.6,c:100.4,v:80});assert.equal(evaluate('kripto','TEST',seq,now).status,'IZLE');
    const bounce=structuredClone(seq); Object.assign(bounce.at(-2),{h:94,l:92,c:93});Object.assign(bounce.at(-1),{h:96,l:93,c:95,v:180});
    assert.equal(evaluate('kripto','TEST',bounce,now).setup,'TEPKI');
    const trend=structuredClone(seq);for(const b of trend.slice(-4))Object.assign(b,{h:105,l:103,c:104});
    Object.assign(trend.at(-1),{h:107,l:104,c:106,v:180});assert.equal(evaluate('kripto','TEST',trend,now).setup,'DEVAM');
    const daily=seq.map((b,i)=>({...b,t:now-(96-i)*DAY}));
    assert.equal(evaluate('bist','TEST',daily,now+19*3600000).status,'IZLE');
    const os=require('node:os'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'erken-')),file=path.join(dir,'log.json');
    try {const r=['A','B','C','D'].map(symbol=>({symbol,status:'TEYIT',market:'kripto'}));
      assert.equal(commit(r,now,file).length,3);assert.equal(commit(r,now,file).length,0);
    } finally {fs.unlinkSync(file);fs.rmdirSync(dir);}
    return console.log('Kural, zaman, liste tekrarı ve günlük kota kontrolleri geçti.');
  }
  if(!['bist','kripto'].includes(m)) throw Error('Kullanım: node erken-firsat.cjs bist | kripto | test');
  const now=Date.now(), symbols=await universe(m);
  if(!symbols.length) throw Error('Evren boş');
  const queue=[...symbols], rows=[], errors=[];
  let eligible=0;
  await Promise.all(Array.from({length:4},async()=>{
    while(queue.length) { const s=queue.shift();
      try {const a=await bars(m,s,now);if(a.length) eligible++;const row=evaluate(m,s,a,now);if(row) rows.push(row);}
      catch(e){errors.push(s+': '+e.message);}
      await new Promise(resolve=>setTimeout(resolve,120));
    }
  }));
  if(!eligible)throw Error('Hiç fiyat serisi alınamadı: '+errors.slice(0,2).join(', '));
  rows.sort((a,b)=>b.volumeMultiple-a.volumeMultiple || a.symbol.localeCompare(b.symbol));
  const fresh=commit(rows,now,path.resolve(process.env.TARAYICI_DEFTER||'erken-firsat-kayit.json'));
  console.log(JSON.stringify({market:m,observedAt:new Date(now),universe:symbols.length,series:eligible,errors:errors.length,errorExamples:errors.slice(0,3),newAlerts:fresh},null,2));
}
main(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
