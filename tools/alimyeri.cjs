// ALIM YERI TARAMA (10 Ara 2026): Midas TL paritesi olan tum coinlerde (24s >= 2M$) 14 gunluk 1s mumlardan
// guclu destek bul: >= 2 kez donulmus ve donus sonrasi 24s ort. yukselis >= %10. Fiyat bu destege %4 yakinsa "ALIMDA",
// %4-12 uzaksa "YAKIN (limit konabilir)". Hedef = ust direnc. Siralama: beklenen donus x dokunma.
const AV = require("../bot/av-cekirdek.js");
const B = "https://data-api.binance.vision/api/v3";
const KILIT = new Set((process.env.KILIT || "CHIP,EIGEN,APT,STRN,WLFI,FF,ZRO,STRK,SOMI,IO,OP,ARB,SEI,ENA").split(","));
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 300)); } return null; };
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("HATA alimyeri ticker yok"); return; }
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const kur = +(T.find(x => x.symbol === "USDTTRY")?.lastPrice || 51);
  const on = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b: x.symbol.slice(0, -4), qv: +x.quoteVolume, ch: +x.priceChangePercent }))
    .filter(x => TRY.has(x.b) && AV.midasVar(x.b) && !AV.HARIC.test(x.b) && x.qv >= 2e6);
  const out = [];
  for(const c of on){
    const H = await J(`${B}/klines?symbol=${c.b}USDT&interval=1h&limit=336`); if(!H || H.length < 200) continue;
    const hi = H.map(x => +x[2]), lo = H.map(x => +x[3]), n = H.length, P = +H.at(-1)[4];
    const W = 6, dips = [], tops = [];
    for(let i = W; i < n - 2; i++){
      const a = i - W, b = Math.min(n, i + W + 1);
      if(lo[i] === Math.min(...lo.slice(a, b))){ const ileri = hi.slice(i + 1, Math.min(n, i + 25)); dips.push({ p: lo[i], i, up: ileri.length ? Math.max(...ileri)/lo[i] - 1 : 0 }); }
      if(hi[i] === Math.max(...hi.slice(a, b))) tops.push({ p: hi[i] });
    }
    const kume = arr => { const s = [...arr].sort((x, y) => x.p - y.p), o = []; for(const d of s){ const k = o.find(q => Math.abs(d.p/q.p - 1) <= 0.015); if(k){ k.n++; k.ps.push(d.p); k.ups.push(d.up || 0); k.p = k.ps.reduce((x, y) => x + y)/k.ps.length; } else o.push({ p: d.p, n: 1, ps: [d.p], ups: [d.up || 0] }); } return o; };
    const D = kume(dips).filter(k => k.n >= 2 && k.p < P*1.01).map(k => ({ ...k, ort: k.ups.reduce((x, y) => x + y)/k.ups.length }))
      .filter(k => k.ort >= 0.10 && k.p >= P*0.88).sort((a, b) => b.p - a.p);
    if(!D.length) continue;
    const d = D[0], uz = P/d.p - 1;
    const tp = kume(tops).filter(k => k.p > P*1.03).sort((a, b) => b.n - a.n || a.p - b.p)[0];
    const hed = tp ? tp.p : d.p*(1 + d.ort);
    out.push({ b: c.b, P: P*kur, des: d.p*kur, n: d.n, ort: d.ort*100, uz: uz*100, hed: hed*kur, pot: (hed/d.p - 1)*100, ch: c.ch, qv: c.qv, kilit: KILIT.has(c.b) });
  }
  out.sort((a, b) => (a.uz <= 4 ? 0 : 1) - (b.uz <= 4 ? 0 : 1) || b.pot*b.n - a.pot*a.n);
  const f = x => x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(3) : x.toPrecision(4);
  console.log(`ALIMYERI · ${on.length} coin · uygun destekli ${out.length}`);
  for(const o of out.slice(0, 40)) console.log(`ALIMYERI ${o.b.padEnd(8)} ${o.uz <= 4 ? "ALIMDA " : "YAKIN  "} · simdi ${f(o.P)} · destek ${f(o.des)} (+%${o.uz.toFixed(1)} ustunde) ${o.n} kez · donus ort +%${o.ort.toFixed(0)} · hedef ${f(o.hed)} (destekten +%${o.pot.toFixed(0)}) · 24s ${o.ch.toFixed(1)}% · ${(o.qv/1e6).toFixed(0)}M$${o.kilit ? " · ⚠ UNLOCK" : ""}`);
})();
