// GECICI: BIST tavan testi. Tavan gunu (kapanis >= onceki kapanis x 1,095) sonrasi ne oluyor? Gercekci alis: ERTESI GUN ACILIS (tavanda satici yok).
const UA = { headers:{ "User-Agent":"Mozilla/5.0" } }, bekle = ms => new Promise(r => setTimeout(r, ms));
async function liste(){ const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }], markets:["turkey"], columns:["name", "close", "Value.Traded", "change", "high", "market_cap_basic"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  const j = await r.json(); return (j?.data || []).map(x => ({ kod:x.d[0], f:+x.d[1], hacim:+x.d[2], deg:+x.d[3], h:+x.d[4], mc:+x.d[5] })).filter(x => /^[A-Z0-9]{3,6}$/.test(x.kod)); }
async function yh(s){ for(let d = 0; d < 3; d++){ try{ const r = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?interval=1d&range=3y`, UA)).json(), x = r.chart.result[0], q = x.indicators.quote[0];
      return x.timestamp.map((t, i) => ({ t:t*1000, o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:q.volume[i] })).filter(k => k.c != null && k.o != null && k.h != null); }catch(e){ await bekle(800); } } return null; }
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; }, p = v => isFinite(v) ? (v*100).toFixed(2) + "%" : "-";
(async () => { const t0 = Date.now(), L = await liste(); console.log(`BIST hisse: ${L.length}`);
  // bugun (tradingview, ~15 dk gecikmeli): tavana yakin olanlar
  const bug = L.filter(x => x.deg >= 7).sort((a, b) => b.deg - a.deg); console.log(`bugun +%7 ustu: ${bug.map(x => `${x.kod} +${x.deg.toFixed(1)}%${x.f >= x.h*0.999 ? " (gunun tepesinde)" : ""}`).join(", ") || "yok"}`);
  const D = {}; const q = [...L]; await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const x = q.shift(); const K = await yh(x.kod); if(K && K.length > 100) D[x.kod] = K; await bekle(150); } }));
  console.log(`veri: ${Object.keys(D).length} hisse · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const E = []; for(const [kod, K] of Object.entries(D)){ for(let i = 21; i < K.length - 6; i++){ const r = K[i].c/K[i - 1].c - 1; if(r < .095 || r > .105) continue;   // tavan (%10 sinirli pazarlar)
      const tepedeKapadi = K[i].c >= K[i].h*.999, seri = (() => { let n = 1, j = i - 1; while(j > 0 && K[j].c/K[j - 1].c - 1 >= .095){ n++; j--; } return n; })();
      const vOrt = K.slice(i - 20, i).reduce((s, k) => s + (k.v || 0), 0)/20, vk = vOrt > 0 ? (K[i].v || 0)/vOrt : null, g = K[i + 1].o;
      E.push({ kod, t:K[i].t, seri, tepedeKapadi, vk, gap:g/K[i].c - 1, o2c:K[i + 1].c/g - 1, o2h:K[i + 1].h/g - 1, o2l:K[i + 1].l/g - 1, d5:K[i + 5].c/g - 1, ertesiTavan:K[i + 1].c/K[i].c - 1 >= .095 }); } }
  E.sort((a, b) => a.t - b.t); const y = Math.floor(E.length/2), M = .003;   // Midas BIST: komisyonsuz, makas+kayma payi %0,3
  const rap = (ad, X) => { if(!X.length) return console.log(`  ${ad}: yok`); const a = X.slice(0, Math.floor(X.length/2)), b = X.slice(Math.floor(X.length/2));
    console.log(`  ${ad.padEnd(40)} n=${String(X.length).padEnd(5)} ertesi gun acilis farki ort ${p(ort(X.map(e => e.gap)))} · acilistan kapanisa ort ${p(ort(X.map(e => e.o2c - M)))} med ${p(med(X.map(e => e.o2c - M)))} artida %${Math.round(X.filter(e => e.o2c - M > 0).length/X.length*100)} (ilk ${p(ort(a.map(e => e.o2c - M)))} / son ${p(ort(b.map(e => e.o2c - M)))}) · 5 gun ${p(ort(X.map(e => e.d5 - M)))} (ilk ${p(ort(a.map(e => e.d5 - M)))} / son ${p(ort(b.map(e => e.d5 - M)))}) · ertesi gun yine tavan %${Math.round(X.filter(e => e.ertesiTavan).length/X.length*100)}`); };
  console.log(`\ntavan olaylari (3 yil): ${E.length} · alis = ertesi gun acilis, maliyet %0,3`);
  rap("tum tavanlar", E); rap("tepede kapatti (alici kuyrukta)", E.filter(e => e.tepedeKapadi)); rap("tepede kapatmadi", E.filter(e => !e.tepedeKapadi));
  rap("ilk tavan (seri 1)", E.filter(e => e.seri === 1)); rap("2. tavan", E.filter(e => e.seri === 2)); rap("3+ tavan", E.filter(e => e.seri >= 3));
  rap("hacim 3x+", E.filter(e => e.vk >= 3)); rap("hacim 3x alti", E.filter(e => e.vk != null && e.vk < 3));
  rap("tepede + ilk tavan + hacim 3x+", E.filter(e => e.tepedeKapadi && e.seri === 1 && e.vk >= 3));
  rap("acilis bosluk <= %3 (tavana yakin acmadi)", E.filter(e => e.gap <= .03)); rap("acilis bosluk > %5", E.filter(e => e.gap > .05));
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
