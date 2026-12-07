// DIP MALIYET TARAYICI (7 Ara 2026): "maliyet olarak guzel yere gelmis ve islem hacmi olan butun coinler adayimiz, yeter ki olu coin olmasin".
// Midas'ta olan TL pariteli coinler, Binance USDT verisi. Sartlar:
//   dip    : fiyat son 30 gunun dibinden en fazla +%15 yukarida
//   ucuz   : 30 gunluk tepeden en az %25 asagida
//   canli  : 24s USDT hacmi >= 1,5M$, TL hacmi >= 1M TL ve 24s hacim son 7 gunun ortalamasinin en az 0,6 kati
// Etiket: DONUYOR = alici 15dk >= %55 ve 60dk >= %52 (dipte alici geliyor) · BEKLE = dipte ama alici henuz donmedi
// Cikti: "DIPMAL <COIN> ..." satirlari. C="X Y" verilirse sadece onlara bakar (sartlar gevsetilmez, sadece listelenir).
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
    const [K, D] = await Promise.all([J(`${B}/klines?symbol=${x.s}&interval=15m&limit=4`), J(`${B}/klines?symbol=${x.s}&interval=1d&limit=30`)]);
    if(!Array.isArray(K) || K.length < 4 || !Array.isArray(D) || D.length < 10) return;
    const f = +K[K.length - 1][4], lo = Math.min(f, ...D.map(k => +k[3])), hi = Math.max(f, ...D.map(k => +k[2]));
    const dip = f/lo - 1, tepe = f/hi - 1, h7 = D.slice(-8, -1).reduce((a, k) => a + +k[7], 0)/7, canli = h7 > 0 ? x.qv/h7 : 0;
    const q = L => L.reduce((a, k) => a + +k[7], 0), tb = L => L.reduce((a, k) => a + +k[10], 0);
    const al15 = q(K.slice(-1)) ? tb(K.slice(-1))/q(K.slice(-1)) : 0, al60 = q(K) ? tb(K)/q(K) : 0;
    const ok = dip <= .15 && tepe <= -.25 && canli >= .6;
    if(!ok && !sec.length) return;
    R.push({ ...x, f, dip, tepe, canli, al15, al60, ok, donuyor:al15 >= .55 && al60 >= .52, ftl:TRY[x.b].f, qTL:TRY[x.b].q });
  }));
  console.log(`DIP MALIYET TARAMA · ${new Date(Date.now() + 3*36e5).toISOString().slice(11, 16)} TR · ${U.length} canli coin · ${R.filter(x => x.ok).length} dipte · ${R.filter(x => x.ok && x.donuyor).length} donuyor`);
  R.sort((a, b) => (b.donuyor - a.donuyor) || (a.dip - b.dip)).forEach(x => console.log(`DIPMAL ${x.ok ? (x.donuyor ? "DONUYOR" : "BEKLE") : "(sart disi)"} ${x.b} ${tl(x.ftl)}TL · 30g dibinden ${p(x.dip)} · 30g tepeden ${p(x.tepe)} · alici 15dk ${y(x.al15)} 60dk ${y(x.al60)} · 24s ${(x.qv/1e6).toFixed(1)}M$ (7g ort ${x.canli.toFixed(1)}x) · TL ${(x.qTL/1e6).toFixed(1)}M`));
})();
