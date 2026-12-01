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
  const SONUC = { yarin:[], hafta:[], rakip:[], hepsi5:[] };
  for(const g of GUN){ const xi = XI.get(g), x5 = X[xi].c/X[xi - 5].c - 1, x20 = X[xi].c/X[xi - 20].c - 1, A = [];
    for(const s of H){ const K = D[s], i = K.idx.get(g); if(i == null || i < 60 || i + 6 >= K.length) continue; if(K[i + 1].g <= g) continue;
      const tl = K.slice(i - 19, i + 1).map(k => k.c*(k.v || 0)).sort((a, b) => a - b)[10]; if(!(tl >= 2e7) || K[i].c > 250) continue;
      const r5 = K[i].c/K[i - 5].c - 1, r20 = K[i].c/K[i - 20].c - 1, s20 = sma(K, i, 20), s20o = sma(K, i - 5, 20), tp5 = Math.max(...K.slice(i - 4, i + 1).map(k => k.h)), dp5 = Math.min(...K.slice(i - 4, i + 1).map(k => k.l)), a = atr(K, i);
      if(K[i].c/K[i - 1].c - 1 >= .095) continue;   // tavan kapatan alinamaz, listeye girmez
      const bant = tp5 > dp5 ? (K[i].c - dp5)/(tp5 - dp5) : .5, hv = K.slice(i - 19, i).reduce((t, k) => t + (k.v || 0), 0)/19, hk = hv > 0 ? (K[i].v || 0)/hv : 1;
      A.push({ s, i, K, rs:(r5 - x5)*.4 + (r20 - x20)*.6, trend:K[i].c > s20 && s20 > s20o, bant, hk, a, tp5, r20 }); }
    if(A.length < 10) continue;
    // puan (teknik, 0-100): goreli guc sirasi 40, trend 25, bant ustu 20, hacim 15 (tek gun asiri hacim tam puan almaz)
    const sira = [...A].sort((a, b) => a.rs - b.rs); sira.forEach((x, k) => x.rsP = k/(sira.length - 1));
    A.forEach(x => x.puan = 40*x.rsP + (x.trend ? 25 : 0) + 20*Math.max(0, Math.min(1, x.bant)) + 15*(x.hk >= 1.2 && x.hk <= 3 ? 1 : x.hk > 3 ? .5 : 0));
    const sec = [...A].sort((a, b) => b.puan - a.puan).slice(0, 3), rak = [...A].sort((a, b) => b.rs - a.rs).slice(0, 3);
    for(const x of sec){ const K = x.K, i = x.i;
      // YARIN (geri cekilme): ertesi gun kapanis - 0,5 ATR'ye limit; stop limit - 1 ATR; hedef 1,5R; gun sonunda kapat. Gunluk mumda stop+hedef ayni gun -> stop say (muhafazakar)
      { const n = K[i + 1], lim = K[i].c - .5*x.a; let r = null; if(n.l <= lim){ const g0 = Math.min(lim, n.o), st = g0 - x.a, hd = g0 + 1.5*x.a; r = n.l <= st ? st/g0 - 1 : n.h >= hd ? hd/g0 - 1 : n.c/g0 - 1; r -= M; } SONUC.yarin.push({ g, s:x.s, r, xr:X[xi + 1].c/X[xi].c - 1 }); }
      // BU HAFTA (devam): sonraki 2 seansta 5 gunluk tepenin %0,2 ustune stop-alis; stop = alis - 1 ATR; hedef 2R; en fazla 5 seans
      { const lv = x.tp5*1.002; let r = null, gi = null; for(let k = i + 1; k <= i + 2; k++){ if(K[k].h >= lv){ gi = k; break; } }
        if(gi != null){ const g0 = Math.max(lv, K[gi].o), st = g0 - x.a, hd = g0 + 2*x.a; r = null; for(let k = gi; k <= Math.min(K.length - 1, gi + 4); k++){ const lo = k === gi ? Math.min(K[k].l, K[k].c) : K[k].l; if(k > gi || K[k].c < g0){} if(lo <= st && k > gi){ r = st/g0 - 1; break; } if(K[k].h >= hd && k > gi){ r = hd/g0 - 1; break; } } if(r == null) r = K[Math.min(K.length - 1, gi + 4)].c/g0 - 1; r -= M; }
        SONUC.hafta.push({ g, s:x.s, r, xr:X[Math.min(X.length - 1, xi + 5)].c/X[xi].c - 1 }); }
      SONUC.hepsi5.push({ g, s:x.s, r:K[i + 5].c/K[i + 1].o - 1 - M, xr:X[Math.min(X.length - 1, xi + 5)].c/X[xi + 1].o - 1 }); }
    for(const x of rak){ const K = x.K, i = x.i; SONUC.rakip.push({ g, s:x.s, r:K[i + 5].c/K[i + 1].o - 1 - M, xr:X[Math.min(X.length - 1, xi + 5)].c/X[xi + 1].o - 1 }); } }
  const yari = GUN[Math.floor(GUN.length/2)];
  const rap = (ad, R) => { const F = R.filter(x => x.r != null), a = F.filter(x => x.g < yari), b = F.filter(x => x.g >= yari), aday = R.map(x => x.r ?? 0);
    console.log(`  ${ad.padEnd(44)} aday ${R.length} · dolan ${F.length} (%${Math.round(F.length/R.length*100)}) · dolan basi ort ${p(ort(F.map(x => x.r)))} med ${p(med(F.map(x => x.r)))} artida %${Math.round(F.filter(x => x.r > 0).length/F.length*100)} · aday basi ${p(ort(aday))} · XU100 ustu ${p(ort(F.map(x => x.r - x.xr)))} · ilk 1,5 yil ${p(ort(a.map(x => x.r)))} / son 1,5 yil ${p(ort(b.map(x => x.r)))} · 250 TL ile toplam ${Math.round(F.reduce((t, x) => t + 250*x.r, 0))} TL`); };
  console.log(`\n######## BIST aksam listesi (gunde en iyi 3, ${GUN[0]} -> ${GUN[GUN.length - 1]}, maliyet %0,3)`);
  rap("YARIN: geri cekilme (limit -0,5 ATR, 1,5R, gun ici)", SONUC.yarin); rap("BU HAFTA: 5 gun tepesi kirilimi (2R, 5 seans)", SONUC.hafta); rap("puanli liste: ertesi acilis al, 5 gun tut", SONUC.hepsi5); rap("RAKIP: en guclu 3 (goreli guc), 5 gun tut", SONUC.rakip);
  console.log(`  XU100 ayni donem: ${p(X[X.length - 1].c/X[60].c - 1)}`);
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
