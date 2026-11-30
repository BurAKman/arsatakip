// tek seferlik geriye donuk test: EVAA'yi radar kurallari hangi saatte yakalardi
const J = async u => { const r = await fetch(u); if(!r.ok) throw new Error(r.status + " " + u); return r.json(); };
(async () => {
  let K = null, kay = "";
  for(const [ad, u, f] of [["mexc", "https://api.mexc.com/api/v3/klines?symbol=EVAAUSDT&interval=60m&limit=500", r => r.map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], qv:+k[7] }))],
    ["gate", "https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=EVAA_USDT&interval=1h&limit=500", r => r.map(k => ({ t:+k[0]*1000, qv:+k[1], c:+k[2], h:+k[3], l:+k[4], o:+k[5] }))],
    ["binance-futures", "https://fapi.binance.com/fapi/v1/klines?symbol=EVAAUSDT&interval=1h&limit=500", r => r.map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], qv:+k[7], tb:+k[10] }))]]){
    try{ K = f(await J(u)); kay = ad; if(K.length > 100) break; }catch(e){ console.log(ad, "olmadi:", e.message); } }
  if(!K) return console.log("veri yok"); K.sort((a, b) => a.t - b.t); console.log("kaynak", kay, K.length, "mum");
  const ts = t => new Date(t + 3*3600000).toISOString().slice(5, 16).replace("T", " ");
  for(let n = 60; n <= K.length; n++){ const W = K.slice(0, n), m = W.length, c = W.map(k => k.c), v = W.map(k => k.qv);
    const son2 = v[m - 1] + v[m - 2], tab = v.slice(m - 26, m - 2).reduce((a, b) => a + b, 0)/24*2, hk = tab > 0 ? son2/tab : 0, m4 = c[m - 1]/c[m - 5] - 1, dip24 = Math.min(...W.slice(m - 24).map(k => k.l)), dipten = c[m - 1]/dip24 - 1;
    let tp = 0, dd7 = 0; for(const k of W.slice(Math.max(0, m - 168), m - 4)){ tp = Math.max(tp, k.h); dd7 = Math.min(dd7, k.l/tp - 1); }
    const qv24 = v.slice(m - 24).reduce((a, b) => a + b, 0), ch24 = c[m - 1]/c[m - 25] - 1;
    let tur = null; if(hk >= 4 && m4 >= .06 && m4 <= .4 && dipten <= .6) tur = "erken"; else if(hk >= 2.5 && m4 >= .02 && m4 < .06 && dipten <= .3) tur = "ilk"; else if(hk >= 3 && (m4 > .4 || dipten > .6)) tur = "ucmus";
    let p = Math.min(hk, 10)*3.5 + (m4 >= .06 && m4 <= .4 ? 12 : m4 > .4 ? -10 : 0) + (dd7 <= -.4 ? 15 : dd7 <= -.25 ? 8 : 0) + (qv24 < 20e6 ? 5 : 0);
    if(W[m - 1].t > Date.now() - 6*86400000 && (tur || hk > 2)) console.log(ts(W[m - 1].t), "fiyat", c[m - 1].toPrecision(4), "hk", hk.toFixed(1), "4s", (m4*100).toFixed(1) + "%", "24s", (ch24*100).toFixed(0) + "%", "7g cokus", (dd7*100).toFixed(0) + "%", tur || "-", "skor~", Math.round(p)); }
  const tepe = K.slice(-72).reduce((a, k) => k.h > a.h ? k : a); console.log("son 3 gunun tepesi", ts(tepe.t), tepe.h);
})();
