// KALDIRAC: vadeli acik pozisyon (Gate, herkese acik veri). Yalniz okur; vadeli islem yapmaz.
// kaldirac:TEST -> "fiyat henuz kalkmadan acik pozisyon birikiyorsa" kurali gecmiste ise yaramis mi (spot alim, +%5/-%4, 24 saat)
// kaldirac:SKYAI,PUMP -> o coinlerin durumu · kaldirac -> birikenler listesi
const AV = require("../bot/av-cekirdek.js"), H = require("../hikaye-cekirdek.js"), U = "https://api.gateio.ws/api/v4/futures/usdt";
const bek = ms => new Promise(r => setTimeout(r, ms)), C = (process.env.C || "").toUpperCase(), P = x => (x*100).toFixed(1) + "%";
const J = async u => { for(let i = 0; i < 4; i++){ try { const r = await fetch(u); if(r.ok) return await r.json(); if(r.status === 400 || r.status === 404) return null; } catch(e){} await bek(700*(i + 1)); } return null; };
const havuz = async (L, n, f) => { const O = []; let i = 0; await Promise.all(Array.from({ length:n }, async () => { while(i < L.length){ const x = L[i++]; try { const r = await f(x); if(r) O.push(r); } catch(e){} } })); return O; };
const o = a => a.length ? a.reduce((q, v) => q + v, 0)/a.length : 0;
async function seri(c, gun){ // saatlik: zaman -> {oi, sl, ll, lsr, o,h,l,c,v}
  const son = Math.floor(Date.now()/36e5)*3600, M = new Map(), adim = 90*3600;
  for(let t = son - gun*86400; t < son; t += adim){
    const [s, k] = await Promise.all([J(`${U}/contract_stats?contract=${c}_USDT&interval=1h&limit=90&from=${t}`), J(`${U}/candlesticks?contract=${c}_USDT&interval=1h&from=${t}&to=${t + adim - 3600}`)]);
    (k || []).forEach(x => M.set(+x.t, { t:+x.t, o:+x.o, h:+x.h, l:+x.l, c:+x.c, v:+x.sum || 0 }));
    (s || []).forEach(x => { const m = M.get(+x.time); if(m){ m.oi = +x.open_interest; m.oiu = +x.open_interest_usd; m.sl = +x.short_liq_usd || 0; m.ll = +x.long_liq_usd || 0; m.lsr = +x.lsr_account || 0; } });
    await bek(60);
  }
  return [...M.values()].sort((a, b) => a.t - b.t);
}
(async () => {
  const T = await J(`${U}/tickers`), V = new Map(T.map(x => [x.contract.replace("_USDT", ""), x]));
  const L = [...V.keys()].filter(c => AV.MIDAS.has(c) && !H.HARIC.test(c) && +V.get(c).volume_24h_quote > 3e5);
  if(C === "CIKIS"){ // ayni isarette farkli cikislar: sabit hedef/stop ve iz suren
    const G = +(process.env.GUN || 90), S = (await havuz(L, 6, async c => { const s = await seri(c, G); return s.filter(x => x.oi).length > 300 ? { c, s } : null; }));
    const g24 = (a, i) => a[i].c/a[i - 24].c - 1, sh = x => x.lsr > 0 && x.lsr < 1;
    const K = { "TABAN":() => 1, "TABAN short agirlik":(a, i) => sh(a[i]), "8s OI +%15 short":(a, i) => sh(a[i]) && a[i].oi/a[i - 8].oi >= 1.15 && g24(a, i) >= -.05, "24s OI +%25 short":(a, i) => sh(a[i]) && a[i].oi/a[i - 24].oi >= 1.25 && g24(a, i) >= -.05, "ikisinden biri short":(a, i) => sh(a[i]) && (a[i].oi/a[i - 24].oi >= 1.25 || a[i].oi/a[i - 8].oi >= 1.15) && g24(a, i) >= -.05 };
    const E = { "+5/-4 24s":[.05, .04, 24, 0], "+10/-5 48s":[.10, .05, 48, 0], "+15/-5 72s":[.15, .05, 72, 0], "+20/-6 72s":[.20, .06, 72, 0], "stop -5, +5 sonrasi tepeden -4, 72s":[9, .05, 72, .04] };
    console.log(`OLAY okunan ${S.length} coin, ${G} gun`);
    for(const [n, f] of Object.entries(K)) for(const [en, [h, z, w, iz]] of Object.entries(E)){ const X = [];
      for(const { c, s } of S){ let son = -999; for(let i = 25; i < s.length - w - 1; i++){ if(!s[i].oi || !s[i - 8].oi || !s[i - 24].oi || s[i].t - s[i - 24].t !== 86400 || i - son < 48 || g24(s, i) > .10 || !f(s, i)) continue; son = i;
        const g = s[i + 1].o; let r = null, st = 1 - z, tp = 1; for(let j = i + 1; j <= i + w; j++){ if(s[j].l <= g*st){ r = st - 1; break; } if(s[j].h >= g*(1 + h)){ r = h; break; } tp = Math.max(tp, s[j].h/g); if(iz && tp >= 1.05) st = Math.max(st, tp*(1 - iz)); }
        if(r === null) r = s[i + w].c/g - 1; X.push({ c, t:s[i].t, r:r - .004 }); } }
      if(!X.length) continue; const m = Math.floor(Date.now()/1e3) - G*43200, cn = {}; X.forEach(x => cn[x.c] = (cn[x.c] || 0) + x.r); const en1 = Object.entries(cn).sort((a, b) => b[1] - a[1])[0], Q = X.filter(x => x.c !== en1[0]);
      console.log(`OLAY ${n} | ${en}: ${X.length} islem · kazanan ${P(X.filter(x => x.r > 0).length/X.length)} · net ${(o(X.map(x => x.r))*100).toFixed(2)}% · ilk ${(o(X.filter(x => x.t < m).map(x => x.r))*100).toFixed(2)} son ${(o(X.filter(x => x.t >= m).map(x => x.r))*100).toFixed(2)} · en iyi coin (${en1[0]}) cikinca ${(o(Q.map(x => x.r))*100).toFixed(2)}%`); }
    return;
  }
  if(C === "TEST"){
    const G = +(process.env.GUN || 60), S = (await havuz(L, 6, async c => { const s = await seri(c, G); return s.filter(x => x.oi).length > 300 ? { c, s } : null; }));
    console.log(`OLAY okunan ${S.length} coin, ortalama ${o(S.map(x => x.s.length)).toFixed(0)} saat, OI dolu ${o(S.map(x => x.s.filter(k => k.oi).length)).toFixed(0)}`);
    const K = { "HEP (taban, 24s <%10)":() => 1 };
    for(const [n, w, e] of [["8s OI +%15", 8, .15], ["8s OI +%30", 8, .3], ["24s OI +%25", 24, .25], ["24s OI +%50", 24, .5], ["24s OI +%100", 24, 1]]){
      K[n + ", 24s -5..+10"] = (a, i) => a[i].oi/a[i - w].oi - 1 >= e && a[i].c/a[i - 24].c - 1 >= -.05;
      K[n + ", 24s 0..+5"] = (a, i) => { const g = a[i].c/a[i - 24].c - 1; return a[i].oi/a[i - w].oi - 1 >= e && g >= 0 && g <= .05; };
      K[n + ", hesaplar short agirlik"] = (a, i) => a[i].oi/a[i - w].oi - 1 >= e && a[i].c/a[i - 24].c - 1 >= -.05 && a[i].lsr > 0 && a[i].lsr < 1;
    }
    K["8s short yanmasi buyuk (OI %3+)"] = (a, i) => { let s = 0; for(let j = i - 7; j <= i; j++) s += a[j].sl || 0; return a[i].oiu && s/a[i].oiu >= .03; };
    K["8s long yanmasi buyuk (OI %3+), dususte"] = (a, i) => { let s = 0; for(let j = i - 7; j <= i; j++) s += a[j].ll || 0; return a[i].oiu && s/a[i].oiu >= .03; };
    for(const [n, f] of Object.entries(K)){
      const X = [];
      for(const { c, s } of S){ let son = -99; for(let i = 25; i < s.length - 25; i++){
        if(!s[i].oi || !s[i - 8].oi || !s[i - 24].oi || s[i].t - s[i - 24].t !== 86400 || i - son < 24) continue;
        if(s[i].c/s[i - 24].c - 1 > .10 || !f(s, i)) continue; son = i;
        const g = s[i + 1].o; let r = null, hi = 0; for(let j = i + 1; j <= i + 24; j++){ hi = Math.max(hi, s[j].h/g - 1); if(r === null){ if(s[j].l <= g*.96) r = -.04; else if(s[j].h >= g*1.05) r = .05; } }
        if(r === null) r = s[i + 24].c/g - 1; X.push({ c, t:s[i].t, r:r - .004, hi }); } }
      if(!X.length){ console.log(`OLAY ${n}: yok`); continue; }
      const m = (Math.min(...X.map(x => x.t)) + Math.max(...X.map(x => x.t)))/2, gn = {}; X.forEach(x => (gn[Math.floor(x.t/86400)] ||= []).push(x.r)); const gd = Object.values(gn).map(o);
      console.log(`OLAY ${n}: ${X.length} islem · kazanan ${P(X.filter(x => x.r > 0).length/X.length)} · net ort ${(o(X.map(x => x.r))*100).toFixed(2)}% · ilk yari ${(o(X.filter(x => x.t < m).map(x => x.r))*100).toFixed(2)} / son yari ${(o(X.filter(x => x.t >= m).map(x => x.r))*100).toFixed(2)} · arti gun ${P(gd.filter(v => v > 0).length/gd.length)} (${gd.length}) · +10 goren ${P(X.filter(x => x.hi >= .1).length/X.length)} · +20 goren ${P(X.filter(x => x.hi >= .2).length/X.length)}`);
    }
    return;
  }
  const tl = +(await H.J(`${H.B}/ticker/price?symbol=USDTTRY`)).price, liste = C ? C.split(",") : L;
  const R = await havuz(liste, 8, async c => { const s = (await seri(c, 4)).filter(x => x.oi), n = s.length - 1, v = V.get(c); if(n < 30 || !v) return null; const a = s[n], g = k => s[Math.max(0, n - k)], top = (k, z) => s.slice(-k).reduce((q, x) => q + (x[z] || 0), 0);
    return { c, f:+v.last, oi:a.oiu, d8:a.oi/g(8).oi - 1, d24:a.oi/g(24).oi - 1, d72:a.oi/g(72).oi - 1, g24:a.c/g(24).c - 1, g8:a.c/g(8).c - 1, fon:+v.funding_rate, lsr:a.lsr, sl:top(24, "sl"), ll:top(24, "ll"), v:+v.volume_24h_quote }; });
  const Y = x => console.log(`OLAY ${x.c} ~${(x.f*tl).toPrecision(4)} TL · acik poz ${(x.oi/1e6).toFixed(1)}M$ (8s ${P(x.d8)}, 24s ${P(x.d24)}, 3g ${P(x.d72)}) · fiyat 8s ${P(x.g8)} 24s ${P(x.g24)} · fonlama ${(x.fon*100).toFixed(3)}% · hesap long/short ${x.lsr.toFixed(2)} · 24s yanan short ${(x.sl/1e3).toFixed(0)}k$ long ${(x.ll/1e3).toFixed(0)}k$ · vadeli hacim ${(x.v/1e6).toFixed(1)}M$`);
  if(C) return R.forEach(Y);
  console.log(`OLAY okunan ${R.length}`); R.filter(x => x.g24 < .1 && x.d24 >= .2 && x.oi > 2e5).sort((a, b) => b.d24 - a.d24).slice(0, 15).forEach(Y);
})();
