// GECICI: BIST TEMEL ANALIZ (faktor) testi. Bilanco: Is Yatirim MaliTablo (XI_29, banka disi). Fiyat: Yahoo 5 yil (bolunme duzeltmeli).
// Bilanco kullanilabilirligi = ceyrek sonu + yasal sure (3/9: +70 gun, 6: +75, 12: +100). TTM net kar = ana ortaklik paylari (birikimli -> 12 ay).
// Piyasa degeri = duzeltilmis fiyat x EN SON odenmis sermaye (bedelsiz bolunmelerde tarihsel PD ile ayni; bedelli icin yaklasik).
// Her ayin ilk islem gunu: likit (20 g ort >= 20 mn TL) hisseler arasindan 15'er hisselik esit agirlikli sepetler, 1 ay tut. Maliyet aylik %0,3.
const MAL = .3, ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", bekle = ms => new Promise(r => setTimeout(r, ms));
let tohum = 9; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, { ...o, headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json", ...(o.headers || {}) } }); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1500); } } }
const CEY = []; for(let y = 2022; y <= 2026; y++) for(const p of [3, 6, 9, 12]) if(!(y === 2026 && p === 12)) CEY.push([y, p]);
const avail = (y, p) => { const d = new Date(Date.UTC(y, p, 0)); d.setUTCDate(d.getUTCDate() + (p === 12 ? 100 : p === 6 ? 75 : 70)); return d.toISOString().slice(0, 10); };
(async () => { const t0 = Date.now();
  const tv = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  const SY = tv.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s)), F = {}, P = {}, q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const s = q.shift(); const M = {};
      try{ for(let k = 0; k < CEY.length; k += 4){ const G = CEY.slice(k, k + 4); const qs = G.map(([y, p], i) => `year${i + 1}=${y}&period${i + 1}=${p}`).join("&"); const r = await j(`https://www.isyatirim.com.tr/_layouts/15/IsYatirim.Website/Common/Data.aspx/MaliTablo?companyCode=${s}&exchange=TRY&financialGroup=XI_29&${qs}`); const V = r?.value || [];
          const al = (kod, i) => { const x = V.find(z => z.itemCode === kod); const v = x ? +x["value" + (i + 1)] : NaN; return isFinite(v) ? v : null; };
          G.forEach(([y, p], i) => { const ni = al("3Z", i), eq = al("2O", i), sh = al("2OA", i), sat = al("3C", i); if(eq != null || ni != null) M[`${y}-${p}`] = { y, p, ni, eq, sh, sat }; }); await bekle(150); }
        if(Object.keys(M).length >= 4) F[s] = M; }catch(e){}
      try{ const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?range=5y&interval=1d`), x = r.chart.result[0], Q = x.indicators.quote[0]; const A = x.timestamp.map((t, i) => [new Date(t*1000 + 3*36e5).toISOString().slice(0, 10), Q.open[i], Q.close[i], (Q.volume[i] || 0)*Q.close[i]]).filter(a => a.slice(1, 3).every(Number.isFinite) && a[2] > 0); if(A.length > 200) P[s] = { g:A.map(a => a[0]), o:A.map(a => a[1]), c:A.map(a => a[2]), v:A.map(a => a[3]) }; }catch(e){} } }));
  const C = SY.filter(s => F[s] && P[s]); console.log(`bilanco ${Object.keys(F).length} · fiyat ${Object.keys(P).length} · ikisi ${C.length} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  { const s = C.includes("ASELS") ? "ASELS" : C[0]; console.log(`ornek ${s}: ${Object.values(F[s]).slice(-4).map(x => `${x.y}/${x.p} netkar ${(x.ni/1e9).toFixed(2)} mr · ozk ${(x.eq/1e9).toFixed(1)} mr · sermaye ${(x.sh/1e6).toFixed(0)} mn`).join(" | ")}`); }
  for(const s of C){ P[s].ix = new Map(P[s].g.map((g, i) => [g, i])); const M = F[s], son = Object.values(M).filter(x => x.sh > 0).pop(); F[s]._sh = son?.sh || null; }
  const ttm = (M, y, p) => { const c = M[`${y}-${p}`]; if(!c || c.ni == null) return null; if(p === 12) return c.ni; const a = M[`${y - 1}-12`], b = M[`${y - 1}-${p}`]; if(!a || !b || a.ni == null || b.ni == null) return null; return c.ni + a.ni - b.ni; };
  // ay baslari
  const ref = P.THYAO || P[C[0]], aylar = []; let onc = ""; ref.g.forEach((g, i) => { const m = g.slice(0, 7); if(m !== onc){ aylar.push(g); onc = m; } });
  const BAS = "2023-06-01"; const AY = aylar.filter(g => g >= BAS); const GET = {}, SEP = { "F/K dusuk (E/P yuksek)":[], "PD/DD dusuk":[], "ROE yuksek":[], "dusuk oynaklik":[], "momentum 20 seans":[], "KOMBO: ucuz+karli+momentum":[], "KOMBO2: ucuz+karli":[], "ESIT AGIRLIK (tum likit)":[] };
  for(let a = 0; a < AY.length - 1; a++){ const g = AY[a], g1 = AY[a + 1], L = [];
    for(const s of C){ const K = P[s], i = K.ix.get(g), i1 = K.ix.get(g1); if(i == null || i1 == null || i < 61) continue; const lt = ort(K.v.slice(i - 20, i)); if(lt < 2e7) continue;
      const M = F[s]; let cey = null; for(const k of Object.keys(M)){ const x = M[k]; if(avail(x.y, x.p) <= g && (!cey || x.y*100 + x.p > cey.y*100 + cey.p)) cey = x; } if(!cey || !F[s]._sh) continue;
      const fy = K.c[i - 1], mc = fy*F[s]._sh, ni = ttm(M, cey.y, cey.p), eq = cey.eq; const r = []; for(let k = i - 60; k < i; k++) r.push(K.c[k]/K.c[k - 1] - 1); const m0 = ort(r), vol = Math.sqrt(ort(r.map(x => (x - m0)**2)));
      L.push({ s, ep:ni != null && mc > 0 ? ni/mc : null, bp:eq != null && mc > 0 ? eq/mc : null, roe:ni != null && eq > 0 ? ni/eq : null, vol, mom:K.c[i - 1]/K.c[i - 21] - 1, ret:(K.o[i1]/K.o[i] - 1)*100 }); }
    if(L.length < 60) continue; const rk = (A, f, ters) => { const B = A.filter(x => f(x) != null).sort((p, q2) => ters ? f(p) - f(q2) : f(q2) - f(p)); B.forEach((x, k) => x["_" + f.name] = k/B.length); return B; };
    const top = (A, n = 15) => A.slice(0, n), r = X0 => ort(X0.map(x => x.ret)) - MAL;
    const ep = L.filter(x => x.ep > 0).sort((p, q2) => q2.ep - p.ep), bp = L.filter(x => x.bp > 0).sort((p, q2) => q2.bp - p.bp), roe = L.filter(x => x.roe != null && x.ep > 0).sort((p, q2) => q2.roe - p.roe), lv = [...L].sort((p, q2) => p.vol - q2.vol), mo = [...L].sort((p, q2) => q2.mom - p.mom);
    const sira = (A) => { const m = new Map(); A.forEach((x, k) => m.set(x.s, k/A.length)); return m; }, Sep = sira(ep), Sro = sira(roe), Smo = sira(mo), Sbp = sira(bp);
    const kombo = L.filter(x => Sep.has(x.s) && Sro.has(x.s)).map(x => ({ ...x, k:(Sep.get(x.s) + Sro.get(x.s) + Smo.get(x.s))/3, k2:(Sep.get(x.s) + Sro.get(x.s) + (Sbp.get(x.s) ?? 1))/3 }));
    const ew = r(L);
    const ekle = (ad, X0) => { if(X0.length >= 8) SEP[ad].push({ g, r:r(X0), ew, n:X0.length }); };
    ekle("F/K dusuk (E/P yuksek)", top(ep)); ekle("PD/DD dusuk", top(bp)); ekle("ROE yuksek", top(roe)); ekle("dusuk oynaklik", top(lv)); ekle("momentum 20 seans", top(mo)); ekle("KOMBO: ucuz+karli+momentum", top([...kombo].sort((p, q2) => p.k - q2.k))); ekle("KOMBO2: ucuz+karli", top([...kombo].sort((p, q2) => p.k2 - q2.k2))); SEP["ESIT AGIRLIK (tum likit)"].push({ g, r:ew, ew, n:L.length }); }
  console.log(`\n== AYLIK FAKTOR SEPETLERI (15 hisse esit, 1 ay tut, aylik %0,3 maliyet) · ${AY[0]} → ${AY[AY.length - 1]} ==`);
  for(const [ad, X0] of Object.entries(SEP)){ if(X0.length < 6){ console.log(`${ad}: az`); continue; } const ag = X0.map(x => x.r/100), d = X0.map(x => x.r - x.ew); let e = 1, tepe = 1, mdd = 0; for(const r of ag){ e *= 1 + r; tepe = Math.max(tepe, e); mdd = Math.min(mdd, e/tepe - 1); }
    const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < d.length){ const st = Math.floor(rnd()*d.length); for(let k = 0; k < 3 && s.length < d.length; k++) s.push(d[(st + k) % d.length]); } B.push(ort(s)); } B.sort((p, q2) => p - q2); const h = Math.floor(d.length/2);
    console.log(`${ad.padEnd(30)} ${X0.length} ay · 1 TL → ${e.toFixed(2)} · aylik ort ${f2(ort(X0.map(x => x.r)))} · esit agirliga fark/ay ${f2(ort(d))} [${f2(B[50])}, ${f2(B[1949])}] (yarilar ${f2(ort(d.slice(0, h)))} / ${f2(ort(d.slice(h)))}) · en derin dusus ${f2(mdd*100)} · arti ay ${ag.filter(r => r > 0).length}/${ag.length}`); }
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
