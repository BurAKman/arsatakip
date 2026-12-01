// GECICI: BIST aksam listesi geriye donuk testi. Gunluk Yahoo (3 yil). Karar: gun kapanisindan sonra (o gunun verisiyle), islem ertesi gunlerde.
// Evren: 20 gunluk medyan islem tutari >= 20 milyon TL ve fiyat <= 250 TL (250 TL ile en az 1 lot). Maliyet %0,3 (gidis-donus).
const UA = { headers:{ "User-Agent":"Mozilla/5.0" } }, bekle = ms => new Promise(r => setTimeout(r, ms)), M = .003;
async function liste(){ const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }], markets:["turkey"], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  return ((await r.json())?.data || []).map(x => x.d[0]).filter(k => /^[A-Z0-9]{3,6}$/.test(k)); }
async function yh(s){ for(let d = 0; d < 3; d++){ try{ const r = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&range=3y`, UA)).json(), x = r.chart.result[0], q = x.indicators.quote[0];
      return x.timestamp.map((t, i) => ({ g:new Date(t*1000 + 3*3600000).toISOString().slice(0, 10), o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:q.volume[i] })).filter(k => k.c != null && k.o != null && k.h != null && k.l != null && k.o > 0); }catch(e){ await bekle(800); } } return null; }
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, p = v => isFinite(v) ? (v*100).toFixed(2) + "%" : "-", med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; };
(async () => { const t0 = Date.now(), L = await liste(), X = await yh("XU100.IS"); const XI = new Map(X.map((k, i) => [k.g, i]));
  const D = {}; const q = [...L]; await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const s = q.shift(); const K = await yh(s + ".IS"); if(K && K.length > 120){ K.idx = new Map(K.map((k, i) => [k.g, i])); D[s] = K; } await bekle(120); } }));
  const H = Object.keys(D); console.log(`veri: ${H.length} hisse + XU100 · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const GUN = X.map(k => k.g).filter((g, i) => i >= 60 && i < X.length - 6);
  const atr = (K, i, n = 14) => { let s = 0; for(let k = i - n + 1; k <= i; k++) s += Math.max(K[k].h - K[k].l, Math.abs(K[k].h - K[k - 1].c), Math.abs(K[k].l - K[k - 1].c)); return s/n; };
  const sma = (K, i, n) => { let s = 0; for(let k = i - n + 1; k <= i; k++) s += K[k].c; return s/n; };
  // RAKIP VARYANTLARI: goreli guc sirasi (r5*0,4 + r20*0,6 endeks ustu), en iyi N, ertesi acilis al, T seans tut; sagaglik: yillar, ilk5 haric, ust uste kayip, sermaye egrisi
  const V = { "en guclu 3, 5 gun (ana)":{ N:3, T:5 }, "en guclu 1, 5 gun":{ N:1, T:5 }, "en guclu 5, 5 gun":{ N:5, T:5 }, "en guclu 3, 3 gun":{ N:3, T:3 }, "en guclu 3, 10 gun":{ N:3, T:10 }, "sadece 20g guc, 3, 5 gun":{ N:3, T:5, rs:"20" }, "sadece 5g guc, 3, 5 gun":{ N:3, T:5, rs:"5" }, "en ZAYIF 3, 5 gun (ters kontrol)":{ N:3, T:5, ters:true }, "rastgele 3, 5 gun (kontrol)":{ N:3, T:5, rnd:true }, "en guclu 3 + bugun +%7 ustu haric":{ N:3, T:5, h7:true }, "en guclu 3 + fiyat 10-250 TL":{ N:3, T:5, f10:true } };
  let tohum = 11; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
  const R = Object.fromEntries(Object.keys(V).map(k => [k, []]));
  for(const g of GUN){ const xi = XI.get(g); if(xi + 11 >= X.length) continue; const x5 = X[xi].c/X[xi - 5].c - 1, x20 = X[xi].c/X[xi - 20].c - 1, A = [];
    for(const s of H){ const K = D[s], i = K.idx.get(g); if(i == null || i < 60 || i + 11 >= K.length) continue; if(K[i + 1].g <= g) continue;
      const tl = K.slice(i - 19, i + 1).map(k => k.c*(k.v || 0)).sort((a, b) => a - b)[10]; if(!(tl >= 2e7) || K[i].c > 250) continue; const d1 = K[i].c/K[i - 1].c - 1; if(d1 >= .095) continue;
      A.push({ s, i, K, d1, f:K[i].c, r5:K[i].c/K[i - 5].c - 1 - x5, r20:K[i].c/K[i - 20].c - 1 - x20 }); }
    if(A.length < 10) continue;
    for(const [ad, v] of Object.entries(V)){ let B = A; if(v.h7) B = B.filter(x => x.d1 < .07); if(v.f10) B = B.filter(x => x.f >= 10); const sk = x => v.rs === "20" ? x.r20 : v.rs === "5" ? x.r5 : x.r5*.4 + x.r20*.6;
      const sec = v.rnd ? [...B].sort(() => rnd() - .5).slice(0, v.N) : [...B].sort((a, b) => v.ters ? sk(a) - sk(b) : sk(b) - sk(a)).slice(0, v.N);
      for(const x of sec){ const K = x.K, i = x.i; R[ad].push({ g, s:x.s, r:K[i + v.T].c/K[i + 1].o - 1 - M, xr:X[xi + v.T].c/X[xi + 1].o - 1 }); } } }
  const yil = g => g.slice(0, 4);
  console.log(`\n######## Basit goreli guc listesi · saglamlik (ertesi acilis al, maliyet %0,3, ${GUN[0]} -> ${GUN[GUN.length - 1]})`);
  for(const [ad, L0] of Object.entries(R)){ const r = L0.map(x => x.r), ust5 = [...r].sort((a, b) => b - a).slice(5), Y = {}; L0.forEach(x => (Y[yil(x.g)] = Y[yil(x.g)] || []).push(x.r));
    const gunluk = {}; L0.forEach(x => gunluk[x.g] = (gunluk[x.g] || 0) + x.r); const gl = Object.keys(gunluk).sort(); let e = 0, tp = 0, dd = 0; for(const g of gl){ e += gunluk[g]/3; tp = Math.max(tp, e); dd = Math.min(dd, e - tp); }
    console.log(`  ${ad.padEnd(36)} n=${String(r.length).padEnd(5)} ort ${p(ort(r))} med ${p(med(r))} artida %${Math.round(r.filter(v => v > 0).length/r.length*100)} · XU100 ustu ${p(ort(L0.map(x => x.r - x.xr)))} · ilk5 haric ${p(ort(ust5))} · yillar ${Object.entries(Y).map(([y, a]) => `${y}:${p(ort(a))}`).join(" ")} · en derin dusus (kumulatif ort) ${p(dd)}`); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
