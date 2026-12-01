// GECICI: BIST goreli momentum saglamlik + BIST botu (derin tepki) genis evren kontrolu.
// Evren: TradingView'deki TUM hisseler (~600), likidite SINYAL GUNUNDE (20 gun ort. >= 20 mn TL). Yahoo 3 yil, gunluk. Maliyet %0,3.
// MOMENTUM: her pazartesi, son 20 seansin en cok yukselen 5 hissesi -> sali acilisinda al (tavandan aciliyorsa ALINAMAZ, atlanir), 10 / 20 seans tut, kapanista sat.
// KASA: 50.000 TL, 4 dilim (her hafta bir dilim yenilenir, dilim 20 seans tutar), dilim icinde esit agirlik, tam lot yok (oransal), ay sonu ozsermaye; XU100 al-tut ile kiyas.
// DERIN TEPKI (BIST botu kurali): C[i-1]/C[i-5]-1 <= -%15, kapanis > dunku yuksek, hacim >= 1,25x medyan; ertesi acilis al; +%5 hedef / 3 gun dibi alti kapanis -> ertesi acilis / 5 seans.
const D1 = 864e5, MAL = .3, ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", bekle = ms => new Promise(r => setTimeout(r, ms));
let tohum = 7; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, o); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1200); } } }
(async () => { const t0 = Date.now();
  const tv = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  const SY = ["XU100", ...tv.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s))], D = {}, q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const s = q.shift(); try{ const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?range=3y&interval=1d`), x = r.chart.result[0], Q = x.indicators.quote[0];
        const A = x.timestamp.map((t, i) => [new Date(t*1000 + 3*36e5).toISOString().slice(0, 10), Q.open[i], Q.high[i], Q.low[i], Q.close[i], (Q.volume[i] || 0)*Q.close[i]]).filter(a => a.slice(1, 5).every(Number.isFinite) && a[3] > 0);
        if(A.length > 120) D[s] = { g:A.map(a => a[0]), o:A.map(a => a[1]), h:A.map(a => a[2]), l:A.map(a => a[3]), c:A.map(a => a[4]), v:A.map(a => a[5]) }; }catch(e){} await bekle(60); } }));
  const X = D.XU100; delete D.XU100; const C = Object.keys(D); for(const s of C) D[s].ix = new Map(D[s].g.map((g, i) => [g, i])); console.log(`veri ${C.length} hisse · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const likit = (K, i) => i >= 21 && ort(K.v.slice(i - 20, i)) >= 2e7, gunler = X.g, xi = new Map(gunler.map((g, i) => [g, i]));
  // ---- MOMENTUM sinyalleri ----
  const SIG = []; let atlTavan = 0;
  for(let w = 21; w < gunler.length - 1; w++){ const g = gunler[w]; if(new Date(g + "T12:00:00Z").getUTCDay() !== 1) continue;
    const L = C.map(s => { const K = D[s], i = K.ix.get(g); return i != null && i >= 21 && likit(K, i) ? { s, i, m:K.c[i]/K.c[i - 20] - 1 } : null; }).filter(Boolean); if(L.length < 50) continue; L.sort((a, b) => b.m - a.m);
    const top = L.slice(0, 5), kon = L.slice(5);
    const sonuc = (K, i, h) => { const i0 = i + 1; if(i0 >= K.c.length) return null; if(K.o[i0] >= K.c[i]*1.095) return "tavan"; const i1 = Math.min(K.c.length - 1, i0 + h - 1); if(i0 + h - 1 >= K.c.length) return null; return (K.c[i1]/K.o[i0] - 1)*100 - MAL; };
    for(const x of top){ const R = { 10:sonuc(D[x.s], x.i, 10), 20:sonuc(D[x.s], x.i, 20) }; if(R[10] === "tavan"){ atlTavan++; continue; } const KR = {}; for(const h of [10, 20]){ const V = kon.map(y => sonuc(D[y.s], y.i, h)).filter(v => typeof v === "number"); KR[h] = V.length ? ort(V) : null; } SIG.push({ s:x.s, g, R, KR, m:x.m, bas:D[x.s].ix.get(g) + 1 }); } }
  console.log(`\n== MOMENTUM (pazartesi 20 seansin en guclu 5'i), tavandan acilan ${atlTavan} giris atlandi ==`);
  const yari = gunler[Math.floor(gunler.length*.55)];
  for(const h of [10, 20]){ const Y = SIG.filter(x => typeof x.R[h] === "number"), G = {}; for(const x of Y) (G[x.g] = G[x.g] || []).push([x.R[h], x.KR[h]]); const gl = Object.keys(G).sort(), m = gl.map(g => ort(G[g].map(z => z[0]))), d = gl.map(g => ort(G[g].filter(z => z[1] != null).map(z => z[0] - z[1])));
    const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < d.length){ const st = Math.floor(rnd()*d.length); for(let k = 0; k < 6 && s.length < d.length; k++) s.push(d[(st + k) % d.length]); } B.push(ort(s)); } B.sort((a, b) => a - b);
    const d1 = gl.map((g, i) => g < yari ? d[i] : null).filter(v => v != null), d2 = gl.map((g, i) => g >= yari ? d[i] : null).filter(v => v != null);
    console.log(`${h} seans tut: n${Y.length} · ${gl.length} hafta · islem basi net ${f2(ort(m))} · ayni gun likit diger hisselere fark ${f2(ort(d))} [${f2(B[50])}, ${f2(B[1949])}] (yarilar ${f2(ort(d1))} / ${f2(ort(d2))}) · kazanan %${(Y.filter(x => x.R[h] > 0).length/Y.length*100).toFixed(0)}`); }
  // kasa: 4 dilim, her dilim 20 seans
  { let nakit = 50000; const dilim = [], ay = {}; const fiyat = (s, g) => { const K = D[s], i = K.ix.get(g); if(i != null) return K.c[i]; for(let k = K.g.length - 1; k >= 0; k--) if(K.g[k] < g) return K.c[k]; return null; };
    const haftaSig = {}; for(const x of SIG) (haftaSig[x.g] = haftaSig[x.g] || []).push(x);
    for(let w = 0; w < gunler.length; w++){ const g = gunler[w];
      for(let k = dilim.length - 1; k >= 0; k--){ const d = dilim[k]; if(w >= d.bitis){ for(const p of d.p){ const f = fiyat(p.s, g); nakit += p.adet*f*(1 - MAL/200); } dilim.splice(k, 1); } }
      if(w > 0 && haftaSig[gunler[w - 1]] && dilim.length < 4){ const S = haftaSig[gunler[w - 1]].filter(x => D[x.s].ix.get(g) != null); const eq = nakit + dilim.reduce((t, d) => t + d.p.reduce((u, p) => u + p.adet*(fiyat(p.s, g) || 0), 0), 0); const pay = Math.min(nakit, eq/4); if(S.length && pay > 100){ const P = S.map(x => { const f = D[x.s].o[D[x.s].ix.get(g)]; return { s:x.s, adet:pay/S.length/(f*(1 + MAL/200)) }; }); nakit -= pay; dilim.push({ p:P, bitis:w + 20 }); } }
      const eq = nakit + dilim.reduce((t, d) => t + d.p.reduce((u, p) => u + p.adet*(fiyat(p.s, g) || 0), 0), 0); ay[g.slice(0, 7)] = eq; }
    const A = Object.keys(ay).sort(); let o = 50000; const ag = A.map(m => { const r = ay[m]/o - 1; o = ay[m]; return r; }); let tepe = 0, mdd = 0, e = 50000; for(const r of ag){ e *= 1 + r; tepe = Math.max(tepe, e); mdd = Math.min(mdd, e/tepe - 1); }
    const xb = X.c[xi.get(gunler.find(g => ay[g.slice(0, 7)]) ) ?? 0], xs = X.c[X.c.length - 1];
    console.log(`KASA 50.000 TL (4 dilim, haftalik): ${A[0]} → ${A[A.length - 1]} · son ${Math.round(ay[A[A.length - 1]]).toLocaleString("tr-TR")} TL (${f2((ay[A[A.length - 1]]/50000 - 1)*100)}) · arti ay ${ag.filter(r => r > 0).length}/${ag.length} · en derin dusus ${f2(mdd*100)} · XU100 ayni donem ${f2((X.c[X.c.length - 1]/X.c[0] - 1)*100)}`);
    console.log("  aylar: " + A.map((m, i) => `${m.slice(2)} ${f2(ag[i]*100)}`).join(", ")); }
  // ---- DERIN TEPKI (BIST botu) genis evren ----
  const DT = []; const sonDT = {};
  for(const s of C){ const K = D[s]; for(let i = 25; i < K.c.length - 6; i++){ if(!likit(K, i)) continue; const pm = K.c[i - 1]/K.c[i - 5] - 1; if(pm > -.15 || !(K.c[i] > K.h[i - 1])) continue; const V = K.v.slice(i - 20, i).sort((a, b) => a - b); if(K.v[i] < 1.25*(V[9] + V[10])/2) continue; if(sonDT[s] != null && i - sonDT[s] < 5) continue; sonDT[s] = i;
      const E = K.o[i + 1], T = E*1.05, dst = Math.min(K.l[i - 3], K.l[i - 2], K.l[i - 1]); let r = null; for(let k = i + 1; k <= i + 5 && k < K.c.length; k++){ if(k > i + 1 && K.o[k] >= T){ r = K.o[k]/E - 1; break; } if(K.h[k] >= T){ r = .05; break; } if(K.c[k] < dst){ r = (k + 1 < K.c.length ? K.o[k + 1] : K.c[k])/E - 1; break; } if(k === i + 5) r = K.c[k]/E - 1; } if(r == null) continue; DT.push({ s, g:K.g[i], r:r*100 - MAL, ilk150:false }); } }
  const top150 = new Set(tv.data.slice(0, 150).map(x => x.d[0])); for(const x of DT) x.ilk150 = top150.has(x.s);
  const dto = X0 => { const G = {}; for(const x of X0) (G[x.g] = G[x.g] || []).push(x.r); const m = Object.values(G).map(ort); return `n${X0.length} · gun agirlikli net ${f2(ort(m))} · kazanan %${(X0.filter(x => x.r > 0).length/Math.max(1, X0.length)*100).toFixed(0)}`; };
  console.log(`\n== DERIN TEPKI (BIST botu kurali, +%5 / 3 gun dibi / 5 seans) ==\n  genis evren: ${dto(DT)}\n  sadece bugunku ilk 150: ${dto(DT.filter(x => x.ilk150))}\n  bugun ilk 150 DISI: ${dto(DT.filter(x => !x.ilk150))}`);
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
