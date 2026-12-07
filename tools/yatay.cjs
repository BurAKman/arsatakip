// YATAY TOPLAMA DEDEKTORU (7 Ara 2026): dipte sessizce yatay toplayan coinleri kirilimdan ONCE bul.
// Kullanici: "RITUAL 2,66'da yatay pozisyon almis, kacirmayalim". Midas'ta olan TL pariteli coinler, Binance USDT verisi.
// Sartlar (hepsi):
//   dip     : fiyat son 30 gunun dibinden en fazla +%15 yukarida
//   yatay   : son 8 saatin (32 adet 15 dk mum) araligi (tepe/dip - 1) <= %8  (yaklasik ±%4)
//   canli   : son 8 saatin cirosu, onceki 16 saatin saatlik ortalamasinin en az 0,6 kati (olu degil)
//   toplama : son 8 saatte taker alici >= %51 VE (son 2 saat alici >= %54 YA DA son 8s alici, onceki 16s'ten >= 2 puan fazla)
// Ek bilgi (puan): defter ±%3 alis/satis (USDT), TL defteri ±%3, son 1000 islemde 2k$ ustu alim/satim adedi, TL fiyat adimi.
// Cikti: "YATAY <COIN> ..." satirlari (puana gore). C="X Y" verilirse sadece onlara bakar.
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const p = x => (x >= 0 ? "+" : "") + (x*100).toFixed(1) + "%", y = x => "%" + Math.round(x*100);
const tl = v => v >= 100 ? v.toFixed(1) : v >= 1 ? v.toFixed(3) : v.toPrecision(4);
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = {}; for(const x of T) if(/TRY$/.test(x.symbol)) TRY[x.symbol.slice(0, -3)] = { f:+x.lastPrice, q:+x.quoteVolume };
  const kur = TRY.USDT?.f || 0, sec = (process.env.C || "").toUpperCase().split(/[ ,]+/).filter(Boolean);
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b:x.symbol.slice(0, -4), s:x.symbol, f:+x.lastPrice, qv:+x.quoteVolume }))
    .filter(x => TRY[x.b] && !AV.HARIC.test(x.b) && AV.midasVar(x.b) && (sec.length ? sec.includes(x.b) : x.qv >= 1.5e6 && TRY[x.b].q >= 1e6));
  const R = [];
  for(let i = 0; i < U.length; i += 12) await Promise.all(U.slice(i, i + 12).map(async x => {
    const [K, D] = await Promise.all([J(`${B}/klines?symbol=${x.s}&interval=15m&limit=96`), J(`${B}/klines?symbol=${x.s}&interval=1d&limit=30`)]);
    if(!Array.isArray(K) || K.length < 96 || !Array.isArray(D) || D.length < 10) return;
    const son = K.slice(-32), once = K.slice(0, 64), s2 = K.slice(-8);
    const hi = Math.max(...son.map(k => +k[2])), lo = Math.min(...son.map(k => +k[3])), aralik = hi/lo - 1, f = +K[K.length - 1][4];
    const l30 = Math.min(f, ...D.map(k => +k[3])), dip = f/l30 - 1;
    const q = L => L.reduce((a, k) => a + +k[7], 0), tb = L => L.reduce((a, k) => a + +k[10], 0);
    const qS = q(son), qO = q(once), canli = qO > 0 ? (qS/8)/(qO/16) : 0, alS = qS ? tb(son)/qS : 0, alO = qO ? tb(once)/qO : 0, al2 = q(s2) ? tb(s2)/q(s2) : 0;
    const ok = dip <= .15 && aralik <= .08 && canli >= .6 && alS >= .51 && (al2 >= .54 || alS - alO >= .02);
    if(!ok && !sec.length) return;
    R.push({ ...x, f, aralik, hi, lo, dip, canli, alS, alO, al2, ok, ftl:TRY[x.b].f, qTL:TRY[x.b].q });
  }));
  // adaylar icin defter + buyuk islemler + TL defteri + fiyat adimi
  const A = R.sort((a, b) => (b.al2 + b.alS) - (a.al2 + a.alS)).slice(0, 12);
  let AD = {}; try{ if(A.length) AD = AV.adimlar(await J(`${B}/exchangeInfo?symbols=${encodeURIComponent(JSON.stringify(A.map(x => x.b + "TRY")))}`)); }catch(e){}
  for(const x of A){
    const [O, OT, G] = await Promise.all([J(`${B}/depth?symbol=${x.s}&limit=500`), J(`${B}/depth?symbol=${x.b}TRY&limit=500`), J(`${B}/aggTrades?symbol=${x.s}&limit=1000`)]);
    if(O?.bids){ const a = O.bids.filter(([v]) => +v >= x.f*.97).reduce((t, [v, w]) => t + v*w, 0), s = O.asks.filter(([v]) => +v <= x.f*1.03).reduce((t, [v, w]) => t + v*w, 0); x.dr = s ? a/s : null; }
    x.drTL = AV.tlDenge(OT);
    if(Array.isArray(G)){ const big = G.filter(t => +t.p*+t.q >= 2000); x.bAl = big.filter(t => !t.m).length; x.bSa = big.filter(t => t.m).length; }
    x.adim = AD[x.b] && x.ftl ? AD[x.b]/x.ftl : null;
    x.puan = (x.al2 >= .58 ? 1 : 0) + (x.alS - x.alO >= .03 ? 1 : 0) + (x.dr >= 1.3 ? 1 : 0) + (x.drTL >= 1.2 ? 1 : 0) + ((x.bAl || 0) > (x.bSa || 0)*1.5 ? 1 : 0) + (x.dip <= .08 ? 1 : 0);
  }
  console.log(`YATAY TARAMA · ${new Date(Date.now() + 3*36e5).toISOString().slice(11, 16)} TR · ${U.length} coin · ${R.filter(x => x.ok).length} aday`);
  A.sort((a, b) => b.puan - a.puan).forEach(x => console.log(`YATAY ${x.ok ? "" : "(sart disi) "}${x.b} ${tl(x.ftl)}TL puan ${x.puan}/6 · bant ${tl(x.lo*kur)}-${tl(x.hi*kur)} TL (${p(x.aralik)}, 8s) · 30g dibinden ${p(x.dip)} · alici 8s ${y(x.alS)} (onceki ${y(x.alO)}) son2s ${y(x.al2)} · hacim ${x.canli.toFixed(1)}x · defter ${x.dr ? x.dr.toFixed(1) : "-"} TL ${x.drTL ? x.drTL.toFixed(1) : "-"} · buyuk ${x.bAl ?? "-"}al/${x.bSa ?? "-"}sat · adim ${x.adim != null ? (x.adim*100).toFixed(2) + "%" : "-"}${x.adim > .004 ? " (KABA)" : ""}`));
})();
