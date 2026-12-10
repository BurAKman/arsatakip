// GATE ALIM YERI (10 Ara 2026): Midas listesinde olup Binance TL paritesi OLMAYAN (Gate verisiyle izlenebilen) coinler.
// 14 gunluk 1s mumlar: guclu destek (>= 2 dokunus, donus sonrasi 24s ort >= %10), salinim sayisi (7g %8+ yukari bacak),
// fiyatin destege uzakligi, ust direnc hedefi. Sart: Gate 24s hacim >= 200k$.
const AV = require("../bot/av-cekirdek.js");
const G = "https://api.gateio.ws/api/v4/spot", B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 300)); } return null; };
const sl = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const BT = await J(`${B}/ticker/24hr`); const TRY = new Set((BT || []).filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const kur = +((BT || []).find(x => x.symbol === "USDTTRY")?.lastPrice || 51);
  const GT = await J(`${G}/tickers`); if(!GT){ console.log("HATA gatealim ticker yok"); return; }
  const gm = new Map(GT.filter(t => /_USDT$/.test(t.currency_pair)).map(t => [t.currency_pair.slice(0, -5), t]));
  const L = [...AV.MIDAS].filter(b => !TRY.has(b) && !/^(USDT|USDC|PYUSD|BTC|ETH|PAXG)$/.test(b) && gm.has(b) && +gm.get(b).quote_volume >= 2e5);
  const out = [];
  for(const b of L){
    await sl(150);
    const K = await J(`${G}/candlesticks?currency_pair=${b}_USDT&interval=1h&limit=336`); if(!K || K.length < 150) continue;
    const hi = K.map(k => +k[3]), lo = K.map(k => +k[4]), cl = K.map(k => +k[2]), n = K.length, P = +gm.get(b).last;
    const W = 6, dips = [], tops = [];
    for(let i = W; i < n - 2; i++){
      const a = i - W, e = Math.min(n, i + W + 1);
      if(lo[i] === Math.min(...lo.slice(a, e))){ const ileri = hi.slice(i + 1, Math.min(n, i + 25)); dips.push({ p: lo[i], up: ileri.length ? Math.max(...ileri)/lo[i] - 1 : 0 }); }
      if(hi[i] === Math.max(...hi.slice(a, e))) tops.push({ p: hi[i] });
    }
    const kume = arr => { const s = [...arr].sort((x, y) => x.p - y.p), o = []; for(const d of s){ const k = o.find(q => Math.abs(d.p/q.p - 1) <= 0.015); if(k){ k.n++; k.ps.push(d.p); k.ups.push(d.up || 0); k.p = k.ps.reduce((x, y) => x + y)/k.ps.length; } else o.push({ p: d.p, n: 1, ps: [d.p], ups: [d.up || 0] }); } return o; };
    const D = kume(dips).filter(k => k.n >= 2 && k.p < P*1.01).map(k => ({ ...k, ort: k.ups.reduce((x, y) => x + y)/k.ups.length })).filter(k => k.ort >= 0.10 && k.p >= P*0.85).sort((x, y) => y.p - x.p);
    // salinim: son 7 gun zigzag %6, %8+ bacak sayisi
    const s7 = Math.max(0, n - 168); let dir = 0, ext = cl[s7], piv = [];
    for(let i = s7 + 1; i < n; i++){ if(dir >= 0){ if(hi[i] > ext) ext = hi[i]; if(lo[i] < ext*0.94){ piv.push({ t: "H", p: ext }); dir = -1; ext = lo[i]; } } else { if(lo[i] < ext) ext = lo[i]; if(hi[i] > ext*1.06){ piv.push({ t: "L", p: ext }); dir = 1; ext = hi[i]; } } }
    let leg = 0; for(let i = 1; i < piv.length; i++) if(piv[i-1].t === "L" && piv[i].t === "H" && piv[i].p/piv[i-1].p - 1 >= 0.08) leg++;
    const tr7 = cl.at(-1)/cl[s7] - 1, lo14 = Math.min(...lo), hi14 = Math.max(...hi), poz = (P - lo14)/(hi14 - lo14);
    const tp = kume(tops).filter(k => k.p > P*1.03).sort((x, y) => y.n - x.n || x.p - y.p)[0];
    const d = D[0];
    out.push({ b, P: P*kur, des: d ? d.p*kur : 0, dn: d?.n || 0, ort: d ? d.ort*100 : 0, uz: d ? (P/d.p - 1)*100 : 99, hed: tp ? tp.p*kur : hi14*kur, hn: tp?.n || 0, leg, tr7: tr7*100, poz: poz*100, qv: +gm.get(b).quote_volume, ch: +gm.get(b).change_percentage });
  }
  const iyi = out.filter(o => o.dn >= 2 && o.leg >= 2 && o.tr7 > -15);
  iyi.sort((a, b) => (a.uz <= 5 ? 0 : 1) - (b.uz <= 5 ? 0 : 1) || (b.hed/b.des)*b.leg - (a.hed/a.des)*a.leg);
  const f = x => x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(3) : x.toPrecision(4);
  console.log(`GATEALIM · Midas'ta olup Binance TL'si olmayan ${L.length} coin (Gate 24s >= 200k$) · uygun ${iyi.length}`);
  for(const o of iyi.slice(0, 30)) console.log(`GATEALIM ${o.b.padEnd(8)} ${o.uz <= 5 ? "ALIMDA" : "YAKIN "} · ${f(o.P)} TL · destek ${f(o.des)} (+%${o.uz.toFixed(1)}) ${o.dn} kez · donus +%${o.ort.toFixed(0)} · hedef ${f(o.hed)} (+%${((o.hed/o.des - 1)*100).toFixed(0)} destekten, ${o.hn} kez tepe) · 7g ${o.leg} salinim · 7g ${o.tr7.toFixed(0)}% · bandin %${o.poz.toFixed(0)}'i · 24s ${o.ch.toFixed(1)}% · ${(o.qv/1e6).toFixed(1)}M$`);
  console.log(`GATEALIM DIGER (destek yok/zayif): ${out.filter(o => !iyi.includes(o)).map(o => o.b).join(" ")}`);
})();
