// BIST'te kripto kurallarimiz calisir mi? Saatlik Yahoo verisi (~2 yil), en likit BIST hisseleri. Sanal: sonraki mumun acilisindan alis.
// Cikis: yarisi +%7 (A), kalan merdiven (+%7 basa bas, +%14'te +%7 ...), stop -%S, en fazla ~3 seans (27 saatlik mum). Masraf alis+satis toplam %0,3 (makas+kayma).
const UA = { headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json" } }, bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u, o){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u, o); if(r.ok) return await r.json(); }catch(e){} await bk(1500*(i + 1)); } return null; }
async function liste(){ const j = await J("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"Value.Traded", operation:"greater", right:3e7 }], markets:["turkey"], columns:["name", "Value.Traded"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 220] }) });
  return (j?.data || []).map(x => x.d[0]).filter(k => /^[A-Z0-9]{3,6}$/.test(k)); }
async function mum(k){ const j = await J(`https://query1.finance.yahoo.com/v8/finance/chart/${k}.IS?interval=60m&range=730d`, UA), x = j?.chart?.result?.[0]; if(!x?.timestamp) return null; const Q = x.indicators.quote[0], R = { t:[], o:[], h:[], l:[], c:[], v:[] };
  x.timestamp.forEach((t, i) => { if(Q.close[i] == null || !Q.high[i] || !Q.low[i] || !Q.open[i]) return; R.t.push(t*1000); R.o.push(Q.open[i]); R.h.push(Q.high[i]); R.l.push(Q.low[i]); R.c.push(Q.close[i]); R.v.push((Q.volume[i] || 0)*Q.close[i]); }); return R.c.length > 300 ? R : null; }
const MAS = .003, HMAX = 27;
function islem(R, i, stopY){ const n = R.c.length; if(i + 1 >= n) return null; const g = R.o[i + 1]; let st = g*(1 - stopY), aSat = false, tepe = g, gelir = 0, kalan = 1;
  for(let j = i + 1; j < Math.min(n, i + 1 + HMAX); j++){ const o = R.o[j], h = R.h[j], l = R.l[j];
    if(j > i + 1 && o <= st){ gelir += kalan*o; return { net:gelir/g - 1 - MAS, neden:aSat ? "B gap" : "stop gap", tepe:tepe/g - 1 }; }
    if(l <= st){ gelir += kalan*st; return { net:gelir/g - 1 - MAS, neden:aSat ? (st >= g ? "B merdiven" : "B stop") : "stop", tepe:tepe/g - 1 }; }
    if(!aSat && h >= g*1.07){ gelir += .5*g*1.07; kalan = .5; aSat = true; st = Math.max(st, g); }
    if(h > tepe){ tepe = h; const k = Math.floor((tepe/g - 1)/.07); if(k >= 1) st = Math.max(st, g*(1 + .07*(k - 1))); } }
  const j = Math.min(n - 1, i + HMAX); gelir += kalan*R.c[j]; return { net:gelir/g - 1 - MAS, neden:"süre", tepe:tepe/g - 1 }; }
const VAR = {
  "K kontrol (rastgele saat)":  (f) => f.rnd < .004,
  "V1 birebir kripto: hacim3x 4s+6% dipten<=12 yesil": f => f.hk >= 3 && f.m4 >= .06 && f.m4 <= .4 && f.dip <= .12 && f.yesil,
  "V2 cok erken: hacim3x 4s+3..6% dipten<=12 yesil ustte kapanis": f => f.hk >= 3 && f.m4 >= .03 && f.m4 < .06 && f.dip <= .12 && f.yesil && f.ust,
  "V3 hacim2.5x 4s+4% dipten<=12 ustte kapanis": f => f.hk >= 2.5 && f.m4 >= .04 && f.dip <= .12 && f.ust,
  "V4 V1 + gunluk islem 100M TL+": f => f.hk >= 3 && f.m4 >= .06 && f.m4 <= .4 && f.dip <= .12 && f.yesil && f.qv >= 1e8,
  "V5 V1 ama tavana yakin degil (gun ici <+%7)": f => f.hk >= 3 && f.m4 >= .06 && f.m4 <= .4 && f.dip <= .12 && f.yesil && f.gunD < .07 };
(async () => { const L = await liste(); console.log("hisse", L.length); const S = {}; for(const v in VAR) for(const sy of [.05, .07]) S[v + " | stop-%" + sy*100] = [];
  let ok = 0, seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
  for(const k of L){ const R = await mum(k); await bk(250); if(!R) continue; ok++; const n = R.c.length, son = {};
    for(let i = 30; i < n - 1; i++){ const nor = R.v.slice(i - 24, i).reduce((a, b) => a + b, 0)/24; if(!(nor > 0)) continue; const gunBas = (() => { let j = i; const d = new Date(R.t[i]).toISOString().slice(0, 10); while(j > 0 && new Date(R.t[j - 1]).toISOString().slice(0, 10) === d) j--; return j; })();
      const onceKap = gunBas > 0 ? R.c[gunBas - 1] : R.o[gunBas];
      const f = { hk:R.v[i]/nor, m4:R.c[i]/R.c[i - 4] - 1, dip:R.c[i]/Math.min(...R.l.slice(i - 23, i + 1)) - 1, yesil:R.c[i] > R.o[i], ust:(R.c[i] - R.l[i])/((R.h[i] - R.l[i]) || 1) >= .7, qv:R.v.slice(i - 8, i + 1).reduce((a, b) => a + b, 0), gunD:R.c[i]/onceKap - 1, rnd:rnd() };
      if(f.qv < 3e7) continue; if(f.gunD >= .095) continue;   // tavandaysa alinamaz
      for(const v in VAR){ if(!VAR[v](f)) continue; if(son[v] && i - son[v] < 27) continue; son[v] = i; for(const sy of [.05, .07]){ const r = islem(R, i, sy); if(r) S[v + " | stop-%" + sy*100].push({ k, t:R.t[i], ...r }); } } } }
  console.log("veri gelen", ok); const yari = Date.now() - 182*864e5;
  for(const [ad, X] of Object.entries(S)){ if(!X.length){ console.log(ad, "n=0"); continue; } const o = a => a.length ? (a.reduce((t, x) => t + x.net, 0)/a.length*100).toFixed(2) + "%" : "-", srt = [...X].sort((a, b) => a.net - b.net), med = (srt[srt.length >> 1].net*100).toFixed(1);
    const yeni = X.filter(x => x.t >= yari), eski = X.filter(x => x.t < yari), kaz = X.filter(x => x.net > 0).length;
    console.log(`${ad.padEnd(70)} n=${X.length} ort ${o(X)} med ${med}% isabet %${Math.round(kaz/X.length*100)} | son6ay ${o(yeni)} (n${yeni.length}) · once ${o(eski)} (n${eski.length}) | +%7 goren %${Math.round(X.filter(x => x.tepe >= .07).length/X.length*100)}`); }
  const V = S["V1 birebir kripto: hacim3x 4s+6% dipten<=12 yesil | stop-%5"] || []; console.log("V1 son 10:", V.slice().sort((a, b) => b.t - a.t).slice(0, 10).map(x => `${x.k} ${new Date(x.t).toISOString().slice(0, 10)} ${(x.net*100).toFixed(1)}% ${x.neden}`).join(" | ")); })();
