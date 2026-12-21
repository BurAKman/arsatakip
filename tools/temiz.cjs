// [v2: hedef +%4, stop en fazla ~-%2, iki tahta 10.000 + 8.800] TEMIZ GIR-CIK TARAMASI (21 Ara 2026): Burak'in askeri disiplin kurallari — ~6.000 TL ile ~400 TL kar (+%6-7), stop asla atlanmaz.
// Midas'ta TL paritesi olan Binance coinleri. SARTLARIN HEPSI gerekli:
//   hacim : son 1 saatin hacmi, onceki 24 saatin saatlik ortalamasinin >= 2 kati (yatay/olu tahta yok)
//   akis  : 15dk taker alici >= %60 ve 60dk >= %55
//   dipte : fiyat 24s dibinden en fazla +%6 yukarida YA DA 30g tepeden en az %25 asagida
//   yol   : +%1..+%7 arasi satis toplami, -%3'e kadar alis toplaminin 1,0 katindan az (hedefe yol acik)
//   duvar : fiyatin %0,3-%3 altinda en buyuk alis seviyesi var (stop onun altina)
// 22 Ara duzeltme: hacim son TAM 60 dk (once yarim kalan saat mumu sayiliyordu, saat basinda her coin elenirdi)
// Cikti: "TEMIZ <COIN> giris ~X · stop Y · hedef Z · ..." (sadece sartlarin hepsini saglayanlar). Yoksa "TEMIZ YOK".
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const tl = v => v >= 100 ? v.toFixed(1) : v >= 1 ? v.toFixed(3) : v.toPrecision(4);
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = {}; for(const x of T) if(/TRY$/.test(x.symbol)) TRY[x.symbol.slice(0, -3)] = +x.lastPrice;
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b:x.symbol.slice(0, -4), s:x.symbol, qv:+x.quoteVolume, lo:+x.lowPrice }))
    .filter(x => TRY[x.b] && !AV.HARIC.test(x.b) && AV.midasVar(x.b) && x.qv >= 4e5);
  const R = [], Y = [];
  for(let i = 0; i < U.length; i += 10) await Promise.all(U.slice(i, i + 10).map(async x => {
    const [H, M, D, O] = await Promise.all([J(`${B}/klines?symbol=${x.s}&interval=1h&limit=26`), J(`${B}/klines?symbol=${x.s}&interval=1m&limit=60`), J(`${B}/klines?symbol=${x.s}&interval=1d&limit=31`), J(`${B}/depth?symbol=${x.s}&limit=1000`)]);
    if(!Array.isArray(H) || H.length < 26 || !Array.isArray(M) || M.length < 60 || !Array.isArray(D) || !O?.bids) return;
    const f = +M[M.length - 1][4], son = M.reduce((q, k) => q + +k[7], 0), ort = H.slice(-25, -1).reduce((a, k) => a + +k[7], 0)/24, hx = ort ? son/ort : 0;
    const al = m => { const s = M.slice(-m); const q = s.reduce((a, k) => a + +k[7], 0); return q ? s.reduce((a, k) => a + +k[10], 0)/q : 0; };
    const a15 = al(15), a60 = al(60), hi30 = Math.max(f, ...D.map(k => +k[2])), dip = f/x.lo - 1, tepe = f/hi30 - 1;
    const bids = O.bids.map(([p, q]) => [+p, +p*+q]), asks = O.asks.map(([p, q]) => [+p, +p*+q]);
    const bid3 = bids.filter(([p]) => p >= f*0.97).reduce((a, [, v]) => a + v, 0), yol = asks.filter(([p]) => p > f*1.005 && p <= f*1.045).reduce((a, [, v]) => a + v, 0);
    const aday = bids.filter(([p]) => p <= f*0.997 && p >= f*0.986).sort((a, c) => c[1] - a[1])[0];
    const ok = { hacim:hx >= 1.5, akis:a15 >= 0.60 && a60 >= 0.55, dipte:dip <= 0.06 || tepe <= -0.25, yol:yol < bid3, duvar:!!aday };
    const n = Object.values(ok).filter(Boolean).length, k = TRY[x.b]/f;
     const duvarU = asks.filter(([p, v]) => p >= f*1.02 && p <= f*1.055 && v >= 1e5).sort((a, c) => a[0] - c[0])[0]; const hk = duvarU ? Math.max(1.02, duvarU[0]*0.997/f) : 1.055; const lo2 = Math.min(...H.slice(-2).map(k => +k[3])); const row = { hk, b:x.b, f, ftl:TRY[x.b], k, lo2, hx, a15, a60, dip, tepe, yol, bid3, aday, ok, n };
    if(n === 5) R.push(row); else if(n === 4) Y.push(row);
  }));
  // GATE: Midas'ta olup Binance TL paritesi olmayan coinler (Burak 21 Ara: "firsat firsattir kacirmayalim")
  const G = "https://api.gateio.ws/api/v4/spot", kur = TRY.USDT || +(await J(`${B}/ticker/price?symbol=USDTTRY`))?.price || 0;
  const GT = (await J(`${G}/tickers`)) || [], GM = {}; for(const t of GT) GM[t.currency_pair] = t;
  const GL = [...AV.MIDAS].filter(b => !TRY[b] && !AV.HARIC.test(b) && GM[b + "_USDT"] && +GM[b + "_USDT"].quote_volume >= 3e5);
  for(let i = 0; i < GL.length; i += 5){ await Promise.all(GL.slice(i, i + 5).map(async b => {
    const pr = b + "_USDT", t = GM[pr], f = +t.last;
    const [H, D, O, TR] = await Promise.all([J(`${G}/candlesticks?currency_pair=${pr}&interval=1h&limit=26`), J(`${G}/candlesticks?currency_pair=${pr}&interval=1d&limit=31`), J(`${G}/order_book?currency_pair=${pr}&limit=100`), J(`${G}/trades?currency_pair=${pr}&limit=1000`)]);
    if(!Array.isArray(H) || H.length < 26 || !Array.isArray(D) || !O?.bids || !Array.isArray(TR) || !f) return;
    const gec = Math.min(1, Date.now()/36e5 % 1), son = +H[H.length - 1][1] + (1 - gec)*+H[H.length - 2][1], ort = H.slice(-25, -1).reduce((a, k) => a + +k[1], 0)/24, hx = ort ? son/ort : 0, now = Date.now()/1e3;
    const al = m => { const s = TR.filter(x => +x.create_time >= now - m*60); const q = s.reduce((a, x) => a + x.price*x.amount, 0); return q ? s.filter(x => x.side === "buy").reduce((a, x) => a + x.price*x.amount, 0)/q : 0; };
    const a15 = al(15), a60 = al(60), hi30 = Math.max(f, ...D.map(k => +k[3])), dip = f/(+t.low_24h || f) - 1, tepe = f/hi30 - 1;
    const bids = O.bids.map(([p, q]) => [+p, +p*+q]), asks = O.asks.map(([p, q]) => [+p, +p*+q]);
    const bid3 = bids.filter(([p]) => p >= f*0.97).reduce((a, [, v]) => a + v, 0), yol = asks.filter(([p]) => p > f*1.005 && p <= f*1.045).reduce((a, [, v]) => a + v, 0);
    const aday = bids.filter(([p]) => p <= f*0.997 && p >= f*0.986).sort((a, c) => c[1] - a[1])[0];
    const ok = { hacim:hx >= 1.5, akis:a15 >= 0.60 && a60 >= 0.55, dipte:dip <= 0.06 || tepe <= -0.25, yol:yol < bid3, duvar:!!aday };
    const n = Object.values(ok).filter(Boolean).length;
     const duvarU = asks.filter(([p, v]) => p >= f*1.02 && p <= f*1.055 && v >= 3e4).sort((a, c) => a[0] - c[0])[0]; const hk = duvarU ? Math.max(1.02, duvarU[0]*0.997/f) : 1.055; const lo2 = Math.min(...H.slice(-2).map(k => +k[4])); const row = { hk, b:b + "(Gate)", f, lo2, ftl:f*kur, k:kur, hx, a15, a60, dip, tepe, yol, bid3, aday, ok, n };
    if(n === 5) R.push(row); else if(n === 4) Y.push(row);
  })); await new Promise(r => setTimeout(r, 300)); }
  U.push(...GL);
  const saat = new Date(Date.now() + 3*36e5).toISOString().slice(11, 16);
  const yaz = (etiket, x) => { const gir = x.ftl, hedef = gir*x.hk;
    // stop: duvarin ve son 2 saatin dibinin altina %1,5 tampon (igne.cjs olcumu) (igne payi); yuvarlak rakamdan kac
    let stop = Math.min(x.aday[0]*0.994, x.lo2*0.985)*x.k; const sp = 1 - stop/gir;
    if(sp > 0.035){ console.log(`${etiket === "TEMIZ" ? "ATLA" : "NEREDEYSE-ATLA"} ${x.b} · stop cok uzak (-%${(sp*100).toFixed(1)})`); return; }
    const kom = 0.003, netK = x.hk - 1 - kom, netZ = sp + kom; // komisyon dahil; kar zararin en az 1,2 kati degilse islem yok
    if(netK < netZ*1.2){ console.log(`${etiket === "TEMIZ" ? "ATLA" : "NEREDEYSE-ATLA"} ${x.b} · oran kotu (net kar %${(netK*100).toFixed(1)} / net zarar %${(netZ*100).toFixed(1)})`); return; }
    const tutar = Math.min(18500, Math.round(450/sp/500)*500), adet = tutar/gir;
    console.log(`${etiket} ${x.b} · giris ~${tl(gir)} TL (limit ${tl(gir*0.998)}) · ${tutar} TL ≈ ${adet >= 100 ? Math.floor(adet) : adet.toFixed(1)} adet · STOP ${tl(stop)} (-%${(sp*100).toFixed(1)}, ~-${Math.round(tutar*sp)} TL) · KAR AL ${tl(hedef)} (+%${((x.hk-1)*100).toFixed(1)}, ~+${Math.round(tutar*(x.hk-1))} TL${x.hk < 1.055 ? ', satis duvari onu' : ''}) · +%3'te STOP MALIYETE · hacim ${x.hx.toFixed(1)}x · alici 15dk %${Math.round(x.a15*100)} 60dk %${Math.round(x.a60*100)} · 24s dibinden +${(x.dip*100).toFixed(1)}% · yol ${(x.yol/1e3).toFixed(0)}k$ / alis ${(x.bid3/1e3).toFixed(0)}k$${etiket === "NEREDEYSE" ? " · eksik: " + Object.entries(x.ok).filter(([, v]) => !v).map(([k]) => k).join(",") : ""}`); };
  console.log(`TEMIZ TARAMA · ${saat} TR · ${U.length} coin · ${R.length} tam uyan · ${Y.length} 4/5`);
  if(!R.length) console.log("TEMIZ YOK");
  R.sort((a, b) => b.hx - a.hx).forEach(x => yaz("TEMIZ", x));
  Y.filter(x => x.aday).sort((a, b) => b.hx - a.hx).slice(0, 12).forEach(x => yaz("NEREDEYSE", x));
})();
