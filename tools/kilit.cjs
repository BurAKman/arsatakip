// KILIT (12 Ara 2026): aylik kilit acilisi gunu etrafinda fiyat davranisi. C="STRK:15" (coin:ayin gunu)
// Her ay icin: acilistan 2 gun once kapanis -> acilis gunu dibi, acilistan 1/3/7 gun sonra kapanis; ayni pencereler rastgele gunlerle kiyas.
const [coin, gun] = (process.env.C || "STRK:15").split(":"), G = +gun || 15, B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const p = x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%";
(async () => {
  const K = await J(`${B}/klines?symbol=${coin}USDT&interval=1d&limit=1000`);
  if(!K){ console.log("veri yok"); return; }
  const D = K.map(k => ({ t: new Date(+k[0]), o: +k[1], h: +k[2], l: +k[3], c: +k[4] }));
  const satir = [], R = { d1: [], d3: [], d7: [], dip: [], on: [] };
  for(let i = 3; i < D.length - 1; i++){
    if(D[i].t.getUTCDate() !== G) continue;
    const ref = D[i-2].c, g = j => D[i+j] ? (D[i+j].c/ref - 1)*100 : null;
    const on = (D[i-1].c/D[i-3].c - 1)*100;
    const dip = (Math.min(...D.slice(i, i+3).map(x => x.l))/ref - 1)*100;
    const r = { tarih: D[i].t.toISOString().slice(0, 10), on, dip, d1: g(1), d3: g(3), d7: g(7) };
    satir.push(r); for(const k of Object.keys(R)) if(r[k] != null) R[k].push(r[k]);
  }
  // taban: tum gunler icin ayni pencere (ref = i-2 kapanis)
  const T = { d1: [], d3: [], d7: [] };
  for(let i = 2; i < D.length - 7; i++){ const ref = D[i-2].c; T.d1.push((D[i+1].c/ref-1)*100); T.d3.push((D[i+3].c/ref-1)*100); T.d7.push((D[i+7].c/ref-1)*100); }
  const ort = a => a.reduce((x, y) => x + y, 0)/a.length, med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)]; }, yes = a => Math.round(a.filter(x => x > 0).length/a.length*100);
  console.log(`KILIT ${coin} · ayin ${G}'i · ${satir.length} ay · referans = acilistan 2 gun onceki kapanis`);
  for(const r of satir.slice(-14)) console.log(`${r.tarih}  oncesi2g ${p(r.on)}  3g-dip ${p(r.dip)}  +1g ${r.d1 == null ? "-" : p(r.d1)}  +3g ${r.d3 == null ? "-" : p(r.d3)}  +7g ${r.d7 == null ? "-" : p(r.d7)}`);
  console.log(`OZET kilit: +1g ort ${p(ort(R.d1))} med ${p(med(R.d1))} yesil %${yes(R.d1)} · +3g ort ${p(ort(R.d3))} med ${p(med(R.d3))} yesil %${yes(R.d3)} · +7g ort ${p(ort(R.d7))} med ${p(med(R.d7))} yesil %${yes(R.d7)} · 3g dip ort ${p(ort(R.dip))} med ${p(med(R.dip))}`);
  console.log(`OZET taban: +1g ort ${p(ort(T.d1))} med ${p(med(T.d1))} yesil %${yes(T.d1)} · +3g ort ${p(ort(T.d3))} med ${p(med(T.d3))} yesil %${yes(T.d3)} · +7g ort ${p(ort(T.d7))} med ${p(med(T.d7))} yesil %${yes(T.d7)}`);
})();
