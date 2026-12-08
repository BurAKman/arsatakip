// TREN ANALIZI (8 Ara 2026): Midas coinlerinde %20+ ve %50+ yukselis "trenleri" kac gun suruyor, tepeden sonra ne oluyor.
// Zigzag (gunluk yuksek/dusuk, %15 donus esigi) ile yukari bacaklar cikarilir. Her bacak: dip tarihi, tepe tarihi, gun, kazanc,
// tepe sonrasi 7 gunde en derin dusus ve 7. gun kapanisinda kazancin ne kadari kalmis.
// B bolumu: elimizdeki coinlerin (Gate, tum gecmis) buyuk zirveleri. C="EVAA RITUAL HYPE RENDER" (B icin), A icin ADAY listesi sabit + tum Midas.
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
const D1 = 864e5, d = t => new Date(t + 3*36e5).toISOString().slice(5, 10), ESIK = .15;
function zigzag(K){ // K: [{t,o,h,l,c}] -> yukari bacaklar (dip->tepe), esik %15 donus
  const L = []; if(K.length < 5) return L;
  let mod = "asagi", lo = 0, hi = 0, bas = 0;
  for(let i = 1; i < K.length; i++){ const k = K[i];
    if(mod === "asagi"){ if(k.l < K[lo].l) lo = i;
      if(k.h >= K[lo].l*(1 + ESIK)){ mod = "yukari"; bas = lo; hi = lo; for(let j = lo; j <= i; j++) if(K[j].h > K[hi].h) hi = j; }
    } else { if(k.h > K[hi].h) hi = i;
      if(k.l <= K[hi].h*(1 - ESIK)){ L.push({ a:bas, b:hi }); mod = "asagi"; lo = hi; for(let j = hi; j <= i; j++) if(K[j].l < K[lo].l) lo = j; }
    }
  }
  if(mod === "yukari") L.push({ a:bas, b:hi, acik:true });
  return L.map(x => { const lo = K[x.a].l, hi = K[x.b].h, son7 = K.slice(x.b + 1, x.b + 8);
    const dd = son7.length ? Math.min(...son7.map(k => k.l))/hi - 1 : null, k7 = son7.length >= 7 ? son7[6].c : null;
    // ilk gun payi: dipten sonraki ilk 1 gunun yukseligi / toplam
    const g1 = Math.max(K[x.a].h, (K[x.a + 1] || K[x.a]).h)/lo - 1;
    return { t0:K[x.a].t, t1:K[x.b].t, gun:x.b - x.a, kaz:hi/lo - 1, dd, kalan:k7 ? (k7 - lo)/(hi - lo) : null, g1:g1/(hi/lo - 1), acik:!!x.acik }; });
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : NaN; }, pct = v => (v*100).toFixed(0) + "%";
(async () => {
  const kur = +(await J(`${B}/ticker/price?symbol=USDTTRY`))?.price || 0;
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4)).filter(b => TRY.has(b) && !AV.HARIC.test(b) && AV.midasVar(b) && !/^(USDC|FDUSD|TUSD|EUR)$/.test(b));
  const TUM = [];
  for(let n = 0; n < U.length; n += 12) await Promise.all(U.slice(n, n + 12).map(async b => {
    const R = await J(`${B}/klines?symbol=${b}USDT&interval=1d&limit=120`); if(!Array.isArray(R) || R.length < 30) return;
    const K = R.map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], q:+k[7] }));
    const q20 = K.slice(-21, -1).reduce((a, k) => a + k.q, 0)/20; if(q20 < 3e5) return; // olu coin degil
    zigzag(K).filter(x => x.kaz >= .2).forEach(x => TUM.push({ b, ...x }));
  }));
  const ozet = (ad, X) => { if(!X.length) return console.log(`${ad}: yok`); const G = X.map(x => x.gun);
    const dag = [[0, 1], [2, 3], [4, 7], [8, 14], [15, 999]].map(([a, b]) => `${a === 15 ? "15+" : a + "-" + b}g %${Math.round(X.filter(x => x.gun >= a && x.gun <= b).length/X.length*100)}`).join(" · ");
    const kap = X.filter(x => x.dd !== null);
    console.log(`${ad}: ${X.length} tren · medyan ${med(G)} gun (ort ${(G.reduce((a, b) => a + b, 0)/G.length).toFixed(1)}) · ${dag}`);
    console.log(`   medyan kazanc ${pct(med(X.map(x => x.kaz)))} · ilk 1 gunde kazancin medyan ${pct(med(X.map(x => x.g1)))}'i geliyor · tepe sonrasi 7g medyan dusus ${pct(med(kap.map(x => x.dd)))} · 7. gun kazancin medyan ${pct(med(kap.filter(x => x.kalan !== null).map(x => x.kalan)))}'i kalmis`); };
  console.log(`TREN ANALIZI · son 120 gun · ${U.length} Midas coini · zigzag esik %15 · kur ${kur.toFixed(2)}`);
  ozet("%20+ TRENLER", TUM); ozet("%50+ TRENLER", TUM.filter(x => x.kaz >= .5)); ozet("%100+ TRENLER", TUM.filter(x => x.kaz >= 1));
  const son30 = TUM.filter(x => x.t1 >= Date.now() - 30*D1).sort((a, b) => b.kaz - a.kaz);
  console.log(`\nSON 30 GUNUN %20+ TRENLERI (${son30.length}) · en buyukten:`);
  son30.slice(0, 40).forEach(x => console.log(`  ${x.b.padEnd(8)} dip ${d(x.t0)} → tepe ${d(x.t1)} · ${String(x.gun).padStart(2)} gun · +${pct(x.kaz).padStart(4)} · ilk gun %${Math.round(x.g1*100)} · ${x.acik ? "HALA SURUYOR" : `sonra 7g ${x.dd === null ? "-" : pct(x.dd)} · 7.gun kalan ${x.kalan === null ? "-" : pct(x.kalan)}`}`));
  const IZ = ["ACT", "MORPHO", "RARE", "BEAMX", "CKB", "XPL", "EIGEN", "ALLO", "KITE", "ZK", "TIA", "FF", "COMP"];
  console.log(`\nIZLEDIKLERIMIZ (son 120 gun tum %20+ trenler):`);
  IZ.forEach(b => { const X = TUM.filter(x => x.b === b).sort((a, c) => a.t0 - c.t0); if(!X.length) return console.log(`  ${b}: %20+ tren yok/veri yok`);
    console.log(`  ${b}: ` + X.map(x => `${d(x.t0)}→${d(x.t1)} ${x.gun}g +${pct(x.kaz)}${x.acik ? "(suruyor)" : ""}`).join(" | ")); });
  // B: elimizdekiler (Gate, tum gecmis)
  console.log(`\nELIMIZDEKILER · tum gecmis buyuk yukselisler (%30+) ve zirveler:`);
  for(const c of (process.env.C || "EVAA RITUAL HYPE RENDER").toUpperCase().split(/\s+/)){
    const G = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${c}_USDT&interval=1d&limit=1000`); if(!Array.isArray(G) || !G.length){ console.log(`  ${c}: veri yok`); continue; }
    const K = G.map(k => ({ t:+k[0]*1000, c:+k[2], h:+k[3], l:+k[4], o:+k[5], q:+k[1] })).sort((a, b) => a.t - b.t), son = K[K.length - 1];
    const ath = K.reduce((a, k) => k.h > a.h ? k : a), y = new Date(K[0].t + 3*36e5).toISOString().slice(0, 10), tl = v => (v*kur).toFixed(v*kur < 10 ? 3 : 1);
    const lo90 = K.slice(-90).reduce((a, k) => k.l < a.l ? k : a), hi90 = K.slice(-90).reduce((a, k) => k.h > a.h ? k : a);
    console.log(`  ${c} · ilk mum ${y} (${K.length} gun) · ATH ${tl(ath.h)} TL (${new Date(ath.t).toISOString().slice(0, 10)}) · simdi ${tl(son.c)} (ATH'den ${pct(son.c/ath.h - 1)}) · 90g tepe ${tl(hi90.h)} (${d(hi90.t)}) dip ${tl(lo90.l)} (${d(lo90.t)})`);
    const L = zigzag(K).filter(x => x.kaz >= .3).slice(-8);
    L.forEach(x => console.log(`     ${new Date(x.t0).toISOString().slice(0, 10)} → ${new Date(x.t1).toISOString().slice(0, 10)} · ${x.gun} gun · +${pct(x.kaz)} · ${x.acik ? "SURUYOR" : `sonra 7g ${x.dd === null ? "-" : pct(x.dd)}`}`));
    const son30 = K.slice(-30), gun = (Date.now() - L.at(-1)?.t1)/D1; if(L.length) console.log(`     son %30+ tepeden bu yana ${gun.toFixed(0)} gun · medyan tren ${med(L.map(x => x.gun))} gun, aralar medyan ${med(L.slice(1).map((x, i) => (x.t0 - L[i].t1)/D1)).toFixed(0)} gun`);
  }
})().catch(e => console.log("HATA", e.stack));
