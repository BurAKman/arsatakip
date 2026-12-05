// FIRSAT AVI (5 Ara 2026): uygulamadaki v7.40 kurallariyla butun TL paritelerini tarar.
// 🚂 BUYUK: (a) dip toplama: 30g tepeden -%40+, 30g araligin alt ceyregi, alici15 >=%58, defter±3 >=1.3, onu +%6 acik
//           (b) guclu alim: alici15 >=%60, defter>=1.3, hacim (son 1s / 24s ort) >=3, gun dibinden <=%12, onu acik
// 💰 KUCUK: alici duvari <=%3 altta, stop duvarin %1.5 alti (risk <=%3.5), ilk agir satici >= +%4, kar/risk >=1.8, alici >=%52, defter >=1.2
// Eleme: hacim <1M$, gec (gun dibinden +%20 / son saat +%8), dusen bicak (son saat -%3 ve alici <%45)
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); }catch(e){} await bk(600); } return null; }
(async () => { const T = await J(`${BN}/api/v3/ticker/24hr`); const kur = +T.find(x => x.symbol === "USDTTRY").lastPrice, TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const S = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 1e6 && !/^(USDC|FDUSD|TUSD|EUR|BTC|ETH|BNB|USD1|PAXG|XAUT)USDT$/.test(x.symbol)); const R = [], Y = [];
  for(const t of S){ const s = t.symbol, b = s.slice(0, -4), f = +t.lastPrice;
    const [D, A, G, H] = await Promise.all([J(`${BN}/api/v3/depth?symbol=${s}&limit=5000`), J(`${BN}/api/v3/aggTrades?symbol=${s}&limit=1000`), J(`${BN}/api/v3/klines?symbol=${s}&interval=1d&limit=30`), J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&limit=25`)]); await bk(80); if(!D || !A || !G || !H) continue;
    const bids = D.bids.map(([p, q]) => [+p, +p*+q]), asks = D.asks.map(([p, q]) => [+p, +p*+q]);
    const t15 = Date.now() - 15*60000, X = A.filter(x => x.T >= t15), top = X.reduce((a, x) => a + x.p*x.q, 0); if(top*kur < 2e5) continue; const al = X.filter(x => !x.m).reduce((a, x) => a + x.p*x.q, 0)/top;
    const dr = bids.filter(([p]) => p >= f*.97).reduce((a, [, v]) => a + v, 0)/(asks.filter(([p]) => p <= f*1.03).reduce((a, [, v]) => a + v, 0) || 1);
    const l24 = Math.min(...H.slice(-24).map(k => +k[3])), dip24 = f/l24 - 1, d1 = f/+H[H.length - 2][4] - 1, hv = H.slice(0, -1).map(k => +k[7]), k = (+H[H.length - 1][7] + +H[H.length - 2][7])/2/((hv.reduce((a, c) => a + c, 0)/hv.length) || 1);
    const h30 = Math.max(...G.map(k => +k[2])), l30 = Math.min(...G.map(k => +k[3])), dus30 = 1 - f/h30, altC = f <= l30 + (h30 - l30)*.25;
    const kova = (L, a, z) => { const m = new Map(); L.filter(([p]) => p >= a && p <= z).forEach(([p, v]) => { const q = Math.round(p/(f*.005)); m.set(q, (m.get(q) || 0) + v); }); return [...m].map(([q, v]) => ({ p:q*f*.005, v })); };
    const tb = kova(bids, f*.97, f*.999).sort((x, y) => y.v - x.v)[0];
    const dil = []; for(let i = 0; i < 30; i++){ const a = f*(1 + i/100), z = f*(1 + (i + 1)/100); dil.push(asks.filter(([p]) => p >= a && p < z).reduce((q, [, v]) => q + v, 0)); }
    const ort = dil.slice(0, 15).reduce((a, c) => a + c, 0)/15 || 1, agir = dil.map((v, i) => [i, v]).filter(([i, v]) => i >= 1 && v >= ort*2); const engel = agir.length ? agir[0][0] : null; // ilk agir satici dilimi (yuzde)
    const yolAcik = engel == null || engel >= 6, hedefK = engel != null ? f*(1 + engel/100)*.997 : f*1.08;
    const gec = dip24 > .20 || d1 > .08, bicak = d1 < -.03 && al < .45, qv = +t.quoteVolume;
    let tur = null, neden = "";
    if(!gec && !bicak){ const guclu = al >= .58 && dr >= 1.3;
      if(guclu && yolAcik && dus30 >= .40 && altC){ tur = "🚂 DIP"; neden = `30g tepeden -%${Math.round(dus30*100)}, alt ceyrekte toplama`; }
      else if(guclu && al >= .60 && k >= 3 && dip24 <= .12 && yolAcik){ tur = "🚂 ALIM"; neden = `hacim ${k.toFixed(1)}x, dipten +%${Math.round(dip24*100)}`; }
      else if(tb){ const st = tb.p*.985, risk = 1 - st/f, hp = hedefK/f - 1; if(risk <= .035 && hp >= .04 && hp/risk >= 1.8 && al >= .52 && dr >= 1.2){ tur = "💰 KUCUK"; neden = `taban ${(tb.p*kur).toPrecision(5)} (${(tb.v*kur/1e6).toFixed(1)}M), hedef +%${(hp*100).toFixed(1)}, R/O ${(hp/risk).toFixed(1)}`; } } }
    const st = tb ? tb.p*.985 : f*.96, risk = 1 - st/f, hp = hedefK/f - 1;
    const o = { b, tur, neden, ftl:f*kur, al, dr, k, dip24, d1, dus30, altC, engel, hedef:hedefK*kur, hp, stop:st*kur, risk, qv, gec, bicak, ch:+t.priceChangePercent };
    (tur ? R : Y).push(o); }
  const P = x => (x*100).toFixed(1) + "%", Tl = v => v < 1 ? v.toPrecision(4) : v < 100 ? v.toFixed(3) : v.toFixed(1);
  console.log(`FIRSAT AVI · ${S.length} coin tarandi · ${R.length} aday · kur ${kur}`);
  R.sort((a, b) => (a.tur < b.tur ? -1 : 1) || (b.al - a.al)).forEach(x => console.log(`${x.tur.padEnd(9)} ${x.b.padEnd(8)} ${Tl(x.ftl)} TL · 24s ${x.ch.toFixed(1)}% · alici15 %${Math.round(x.al*100)} · defter ${x.dr.toFixed(1)} · hacim ${x.k.toFixed(1)}x · dipten +${P(x.dip24)} · ${x.neden} · STOP ${Tl(x.stop)} (-${P(x.risk)}) · HEDEF ${Tl(x.hedef)} (+${P(x.hp)}) · ${(x.qv/1e6).toFixed(0)}M$`));
  console.log("--- yakin adaylar (guclu alim ama bir sart eksik) ---");
  Y.filter(x => x.al >= .58 && x.dr >= 1.2 && !x.gec && !x.bicak).sort((a, b) => b.al - a.al).slice(0, 12).forEach(x => console.log(`  ${x.b.padEnd(8)} ${Tl(x.ftl)} · alici %${Math.round(x.al*100)} · defter ${x.dr.toFixed(1)} · hacim ${x.k.toFixed(1)}x · 24s ${x.ch.toFixed(1)}% · 30g tepeden -${P(x.dus30)} · ilk agir satici +%${x.engel ?? "-"} · dipten +${P(x.dip24)}`));
})();
