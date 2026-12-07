// GECMIS (7 Ara 2026): Gate gunluk mumlarla coin gecmisi: listelenme, 52h tepe/dip, son 30 gun. C=RITUAL
const C = (process.env.C || "RITUAL").toUpperCase();
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
(async () => {
  const kur = +(await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price || 0;
  const K = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${C}_USDT&interval=1d&limit=1000`);
  if(!Array.isArray(K) || !K.length){ console.log("veri yok"); return; }
  // gate: [t, quote_vol, close, high, low, open, base_vol, closed]
  const R = K.map(k => ({ t:+k[0]*1000, c:+k[2], h:+k[3], l:+k[4], o:+k[5], q:+k[1] })).sort((a, b) => a.t - b.t), d = t => new Date(t + 3*36e5).toISOString().slice(0, 10), tl = v => (v*kur).toFixed(3);
  const y = R.filter(r => r.t >= Date.now() - 365*864e5), hi = y.reduce((a, r) => r.h > a.h ? r : a), lo = y.reduce((a, r) => r.l < a.l ? r : a), son = R[R.length - 1];
  console.log(`GECMIS ${C} · ilk mum ${d(R[0].t)} (${R.length} gun) · kur ${kur}`);
  console.log(`52H TEPE ${tl(hi.h)} TL (${d(hi.t)}) · 52H DIP ${tl(lo.l)} TL (${d(lo.t)}) · SIMDI ${tl(son.c)} TL · tepeden ${((son.c/hi.h - 1)*100).toFixed(1)}% · dipten +${((son.c/lo.l - 1)*100).toFixed(0)}%`);
  R.slice(-30).forEach(r => console.log(`  ${d(r.t)} A ${tl(r.o)} Y ${tl(r.h)} D ${tl(r.l)} K ${tl(r.c)} (${((r.c/r.o - 1)*100).toFixed(1)}%) hacim ${(r.q*kur/1e6).toFixed(1)}M TL`));
})();
