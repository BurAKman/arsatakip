// DESTEK (10 Ara 2026): coin icin "iyi alim yeri" bulucu. 14 gunluk 1s mumlarda yerel dipler (±6 mum) ve tepeler bulunur,
// %1,5 icindekiler kumelenir. Her destek icin: kac kez dokundu, dokunduktan sonraki 24s icinde ortalama en yuksek yukselis,
// fiyata uzaklik. Direncler de ayni sekilde. C="HBAR CKB TAO DOGE"
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const L = (process.env.C || "HBAR").split(/[ ,]+/).filter(Boolean);
(async () => {
  const kT = await J(`${B}/ticker/price?symbol=USDTTRY`); const kur = +(kT?.price || 51);
  for(const c of L){
    const H = await J(`${B}/klines?symbol=${c}USDT&interval=1h&limit=336`); if(!H){ console.log(`${c}: veri yok`); continue; }
    const hi = H.map(x => +x[2]*kur), lo = H.map(x => +x[3]*kur), n = H.length, P = +H.at(-1)[4]*kur;
    const W = 6, dips = [], tops = [];
    for(let i = W; i < n - 2; i++){
      const a = Math.max(0, i - W), b = Math.min(n, i + W + 1);
      if(lo[i] === Math.min(...lo.slice(a, b))){ const ileri = hi.slice(i + 1, Math.min(n, i + 25)); dips.push({ p: lo[i], i, up: ileri.length ? Math.max(...ileri)/lo[i] - 1 : 0 }); }
      if(hi[i] === Math.max(...hi.slice(a, b))) tops.push({ p: hi[i], i });
    }
    const kume = (arr) => { const s = [...arr].sort((x, y) => x.p - y.p), out = []; for(const d of s){ const k = out.find(o => Math.abs(d.p/o.p - 1) <= 0.015); if(k){ k.n++; k.ps.push(d.p); k.ups.push(d.up || 0); k.son = Math.max(k.son, d.i); k.p = k.ps.reduce((a, b) => a + b)/k.ps.length; } else out.push({ p: d.p, n: 1, ps: [d.p], ups: [d.up || 0], son: d.i }); } return out; };
    const D = kume(dips).filter(k => k.p < P*1.005).sort((a, b) => b.p - a.p).slice(0, 4);
    const T = kume(tops).filter(k => k.p > P*0.995).sort((a, b) => a.p - b.p).slice(0, 3);
    const f = x => x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(3) : x.toPrecision(4);
    const lo14 = Math.min(...lo), hi14 = Math.max(...hi);
    console.log(`=== ${c} · simdi ${f(P)} TL · 14g dip ${f(lo14)} tepe ${f(hi14)} (simdi bandin %${((P - lo14)/(hi14 - lo14)*100).toFixed(0)}'inde)`);
    for(const d of D){ const ort = d.ups.reduce((a, b) => a + b, 0)/d.ups.length*100; console.log(`  DESTEK ${f(d.p)} (%${((d.p/P - 1)*100).toFixed(1)}) · ${d.n} kez dokundu · sonra 24s icinde ort +%${ort.toFixed(1)} · son dokunus ${Math.round((n - 1 - d.son))}s once`); }
    for(const t of T) console.log(`  DIRENC ${f(t.p)} (+%${((t.p/P - 1)*100).toFixed(1)}) · ${t.n} kez tepe`);
  }
})();
