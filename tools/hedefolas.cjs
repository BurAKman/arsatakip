// HEDEF OLASILIK (11 Ara 2026): her coin icin hedef seviyelere ulasma olasiligi, iki yontemle:
//  (1) Model: saatlik log-getiri oynakligi (son 7g) ile surukleme-sifir Brown hareketi, yansima ilkesi:
//      P(T icinde tepe >= H) = 2*(1 - Phi(ln(H/S) / (sigma*sqrt(T))))
//  (2) Ampirik: coinin kendi son ~41 gunluk 1s mumlarinda her saatten baslayarak, sonraki T saatte
//      fiyat ayni oranda yukselmis mi? Ayrica "stop'tan once hedef" orani (once hangisi).
// Seviyeler TL; oranlar kurdan bagimsiz. Asagidaki tablo elle girilir.
const P = [
  { c: "CKB", ex: "b", stop: 0.0640, hed: [0.0700, 0.0733, 0.0825, 0.092, 0.099, 0.109] },
  { c: "KAT", ex: "b", stop: 0.108, hed: [0.124, 0.1452, 0.1512, 0.1698, 0.20] },
  { c: "EDEN", ex: "b", stop: 4.30, hed: [4.95, 5.29, 6.20, 7.53, 8.06, 8.95] },
  { c: "RITUAL", ex: "g", stop: 2.32, hed: [2.70, 3.00, 3.17, 4.26, 6.00, 7.80] },
  { c: "ZETA", ex: "g", stop: 1.33, hed: [1.52, 1.69, 1.92, 2.17, 2.65] },
];
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
const Phi = x => { const t = 1/(1 + 0.2316419*Math.abs(x)), d = 0.3989423*Math.exp(-x*x/2); const p = d*t*(0.3193815 + t*(-0.3565638 + t*(1.781478 + t*(-1.821256 + t*1.330274)))); return x > 0 ? 1 - p : p; };
const pct = x => (x*100).toFixed(0).padStart(3) + "%";
(async () => {
  const kur = +((await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price || 51.1);
  for(const p of P){
    let H = [];
    if(p.ex === "b"){ const k = await J(`https://data-api.binance.vision/api/v3/klines?symbol=${p.c}USDT&interval=1h&limit=1000`); if(k) H = k.map(x => ({ h: +x[2], l: +x[3], c: +x[4] })); }
    else { const k = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${p.c}_USDT&interval=1h&limit=1000`); if(k) H = k.map(x => ({ c: +x[2], h: +x[3], l: +x[4] })); }
    if(H.length < 200){ console.log(`=== ${p.c} veri yok`); continue; }
    const S = H.at(-1).c*kur, n = H.length;
    const lr = []; for(let i = 1; i < n; i++) lr.push(Math.log(H[i].c/H[i - 1].c));
    const sd = a => { const m = a.reduce((x, y) => x + y, 0)/a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m)**2, 0)/(a.length - 1)); };
    const s7 = sd(lr.slice(-168)), s30 = sd(lr.slice(-720));
    console.log(`=== ${p.c} · simdi ${S.toPrecision(4)} TL · saatlik oynaklik 7g %${(s7*100).toFixed(2)} 30g %${(s30*100).toFixed(2)} · gunluk ~%${(s7*Math.sqrt(24)*100).toFixed(1)} · ${n} mum · stop ${p.stop}`);
    // stop olasiligi (model)
    const stopR = p.stop/S;
    const ufuk = [24, 72, 168];
    const mdl = r => ufuk.map(T => { const z = Math.abs(Math.log(r))/(s7*Math.sqrt(T)); return Math.min(1, 2*(1 - Phi(z))); });
    console.log(`  STOP ${p.stop} (${((stopR - 1)*100).toFixed(1)}%) model 1g/3g/7g: ${mdl(stopR).map(pct).join(" ")}`);
    for(const h of p.hed){
      const r = h/S; if(r <= 1){ console.log(`  ${h}: zaten ustunde`); continue; }
      const m = mdl(r);
      // ampirik: her baslangic saatinden sonraki T saatte tepe >= baslangic*r ?
      const emp = ufuk.map(T => { let ok = 0, tot = 0; for(let i = 0; i + T < n; i++){ tot++; const hi = Math.max(...H.slice(i + 1, i + 1 + T).map(x => x.h)); if(hi >= H[i].c*r) ok++; } return tot ? ok/tot : 0; });
      // once hangisi (7g icinde): hedef mi stop mu
      let once = 0, stopOnce = 0, hic = 0;
      for(let i = 0; i + 1 < n; i++){ const tg = H[i].c*r, st = H[i].c*stopR; let res = 0; for(let j = i + 1; j < Math.min(n, i + 169); j++){ const a = H[j].h >= tg, b = H[j].l <= st; if(a && b){ res = 2; break; } if(a){ res = 1; break; } if(b){ res = 2; break; } } if(res === 1) once++; else if(res === 2) stopOnce++; else hic++; }
      const T = once + stopOnce + hic;
      console.log(`  ${String(h).padEnd(7)} (+${((r - 1)*100).toFixed(1)}%) model 1g/3g/7g:${m.map(pct).join(" ")} · ampirik 1g/3g/7g:${emp.map(pct).join(" ")} · 7g'de once hedef ${pct(once/T)} once stop ${pct(stopOnce/T)} hicbiri ${pct(hic/T)}`);
    }
  }
})();
