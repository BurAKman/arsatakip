// KARNE (10 Ara 2026): sepet karnesi. Her coin icin tek satirda: fiyat TL, 24s/7g/30g, alici 15/60dk, hacim orani,
// en yakin destek (alim yeri) ve direnc (14g 1s swing kumeleri), 7g tepeden uzaklik, HIKAYE durumu.
// HIKAYE ZAYIF kriterleri (>=3 ise "CIK DUSUN"): 14g en alt destegin altinda, 7g < -%15, hacim < 0,5x, alici 60dk < %40, 30g < -%25.
// Sonda: sepet korelasyonu (30g gunluk getiri) -> ayni yone giden ciftler.
// C = "HYPE,INJ,..." (bos ise sepet)
const bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); }catch(e){} await bk(600); } return null; }
const LISTE = (process.env.C || "HYPE,INJ,TAO,CKB,RAD,RITUAL").split(/[ ,]+/).filter(Boolean).map(s => s.toUpperCase());
const B = "https://data-api.binance.vision/api/v3", G = "https://api.gateio.ws/api/v4/spot";
const f = (x, d) => x.toLocaleString("tr-TR", { minimumFractionDigits:d, maximumFractionDigits:d });
const dg = p => p >= 1000 ? 0 : p >= 100 ? 1 : p >= 10 ? 2 : p >= 1 ? 3 : p >= 0.1 ? 4 : 5;
function kume(arr){ const k = []; for(const d of arr.sort((a, b) => a.p - b.p)){ const o = k.find(o => Math.abs(d.p/o.p - 1) <= 0.015); if(o){ o.n++; o.p = (o.p*(o.n - 1) + d.p)/o.n; o.z.push(d.z); } else k.push({ p:d.p, n:1, z:[d.z] }); } return k; }
async function veri(c){
  const tk = await J(`${B}/ticker/24hr?symbol=${c}USDT`);
  if(tk && tk.lastPrice){
    const H = (await J(`${B}/klines?symbol=${c}USDT&interval=1h&limit=336`) || []).map(x => ({ t:+x[0], o:+x[1], h:+x[2], l:+x[3], c:+x[4], q:+x[7] }));
    const D = (await J(`${B}/klines?symbol=${c}USDT&interval=1d&limit=31`) || []).map(x => ({ t:+x[0], c:+x[4], q:+x[7] }));
    const T = (await J(`${B}/aggTrades?symbol=${c}USDT&limit=1000`) || []).map(x => ({ t:+x.T, v:+x.p*+x.q, al:!x.m }));
    let T2 = T; if(T.length && Date.now() - T[0].t < 36e5){ const e = await J(`${B}/aggTrades?symbol=${c}USDT&endTime=${T[0].t - 1}&limit=1000`) || []; T2 = e.map(x => ({ t:+x.T, v:+x.p*+x.q, al:!x.m })).concat(T); }
    return { P:+tk.lastPrice, ch:+tk.priceChangePercent, H, D, T:T2, kay:"Binance" };
  }
  const gt = (await J(`${G}/tickers?currency_pair=${c}_USDT`) || [])[0]; if(!gt) return null;
  const H = (await J(`${G}/candlesticks?currency_pair=${c}_USDT&interval=1h&limit=336`) || []).map(x => ({ t:+x[0]*1000, o:+x[5], h:+x[3], l:+x[4], c:+x[2], q:+x[1] }));
  const D = (await J(`${G}/candlesticks?currency_pair=${c}_USDT&interval=1d&limit=31`) || []).map(x => ({ t:+x[0]*1000, c:+x[2], q:+x[1] }));
  const T = (await J(`${G}/trades?currency_pair=${c}_USDT&limit=1000`) || []).map(x => ({ t:+x.create_time_ms, v:+x.price*+x.amount, al:x.side === "buy" })).sort((a, b) => a.t - b.t);
  return { P:+gt.last, ch:+gt.change_percentage, H, D, T, kay:"Gate" };
}
(async () => {
  const kur = +((await J(`${B}/ticker/price?symbol=USDTTRY`)) || {}).price || 51;
  const now = Date.now(), R = {};
  console.log(`KARNE · ${new Date(now + 3*36e5).toISOString().slice(11, 16)} TR · kur ${kur}`);
  for(const c of LISTE){
    const v = await veri(c); if(!v || v.H.length < 48){ console.log(`KARNE ${c} veri yok`); continue; }
    const P = v.P*kur, H = v.H, D = v.D;
    const g7 = D.length >= 8 ? (v.P/D[D.length - 8].c - 1)*100 : 0, g30 = D.length >= 31 ? (v.P/D[0].c - 1)*100 : (v.P/D[0].c - 1)*100;
    const hi7 = Math.max(...H.slice(-168).map(x => x.h)), tep = (v.P/hi7 - 1)*100;
    const q24 = H.slice(-24).reduce((s, x) => s + x.q, 0), q7 = H.slice(-168).reduce((s, x) => s + x.q, 0)/7, hor = q7 ? q24/q7 : 0;
    const ak = dk => { const X = v.T.filter(x => now - x.t < dk*6e4), a = X.filter(x => x.al).reduce((s, x) => s + x.v, 0), t = X.reduce((s, x) => s + x.v, 0); return t ? Math.round(a/t*100) : null; };
    const a15 = ak(15), a60 = ak(60);
    // swing dip/tepe
    const lo = [], hi = [];
    for(let i = 6; i < H.length - 6; i++){
      const w = H.slice(i - 6, i + 7);
      if(H[i].l === Math.min(...w.map(x => x.l))){ const nx = H.slice(i + 1, i + 25); lo.push({ p:H[i].l, z:nx.length ? (Math.max(...nx.map(x => x.h))/H[i].l - 1)*100 : 0 }); }
      if(H[i].h === Math.max(...w.map(x => x.h))) hi.push({ p:H[i].h, z:0 });
    }
    const KL = kume(lo), KH = kume(hi);
    const des = KL.filter(k => k.p < v.P).sort((a, b) => b.p - a.p), dir = KH.filter(k => k.p > v.P).sort((a, b) => a.p - b.p);
    const ay = des.find(k => k.n >= 2 && k.z.reduce((s, x) => s + x, 0)/k.n >= 10) || des[0];
    const altD = KL.length ? Math.min(...KL.map(k => k.p)) : 0;
    // hikaye
    const zayif = [];
    if(altD && v.P < altD*0.99) zayif.push("14g dibin altinda");
    if(g7 < -15) zayif.push(`7g ${g7.toFixed(0)}%`);
    if(hor < 0.5) zayif.push(`hacim ${hor.toFixed(1)}x`);
    if(a60 !== null && a60 < 40) zayif.push(`alici60 %${a60}`);
    if(g30 < -25) zayif.push(`30g ${g30.toFixed(0)}%`);
    const durum = zayif.length >= 3 ? "HIKAYE ZAYIF -> CIKMAYI DUSUN" : zayif.length === 2 ? "DIKKAT" : (tep > -3 && hor > 1.2) ? "GUCLU (tepede, kovalama)" : (ay && (v.P/ay.p - 1) < 0.03) ? "ALIM YERINDE" : "SAGLAM";
    const d = dg(P);
    console.log(`KARNE ${c.padEnd(6)} ${f(P, d)} TL · 24s ${v.ch >= 0 ? "+" : ""}${v.ch.toFixed(1)}% 7g ${g7 >= 0 ? "+" : ""}${g7.toFixed(0)}% 30g ${g30 >= 0 ? "+" : ""}${g30.toFixed(0)}% · 7g tepeden ${tep.toFixed(0)}% · alici 15dk %${a15 ?? "-"} 60dk %${a60 ?? "-"} · hacim ${hor.toFixed(1)}x · alim yeri ${ay ? f(ay.p*kur, d) + ` (${ay.n} dokunus, ort +%${Math.round(ay.z.reduce((s, x) => s + x, 0)/ay.n)})` : "yok"} · direnc ${dir.slice(0, 2).map(k => f(k.p*kur, d)).join(" / ") || "yok (zirvede)"} · ${durum}${zayif.length ? " [" + zayif.join(", ") + "]" : ""} · ${v.kay}`);
    R[c] = D.slice(1).map((x, i) => Math.log(x.c/D[i].c));
    await bk(150);
  }
  // korelasyon
  const ks = Object.keys(R), cor = (a, b) => { const n = Math.min(a.length, b.length); if(n < 8) return null; a = a.slice(-n); b = b.slice(-n); const ma = a.reduce((s, x) => s + x, 0)/n, mb = b.reduce((s, x) => s + x, 0)/n; let sab = 0, sa = 0, sb = 0; for(let i = 0; i < n; i++){ sab += (a[i] - ma)*(b[i] - mb); sa += (a[i] - ma)**2; sb += (b[i] - mb)**2; } return sab/Math.sqrt(sa*sb); };
  const P2 = []; for(let i = 0; i < ks.length; i++) for(let j = i + 1; j < ks.length; j++){ const r = cor(R[ks[i]], R[ks[j]]); if(r !== null) P2.push([ks[i] + "-" + ks[j], r]); }
  P2.sort((a, b) => b[1] - a[1]);
  console.log(`KORELASYON (30g gunluk) en benzer: ${P2.slice(0, 4).map(([k, r]) => `${k} ${r.toFixed(2)}`).join(" · ")}`);
  console.log(`KORELASYON en bagimsiz: ${P2.slice(-4).reverse().map(([k, r]) => `${k} ${r.toFixed(2)}`).join(" · ")}`);
  const ort = P2.length ? P2.reduce((s, x) => s + x[1], 0)/P2.length : 0;
  console.log(`KORELASYON sepet ortalamasi ${ort.toFixed(2)} (0,5 alti = iyi dagilmis, 0,7 ustu = hepsi ayni yone gider)`);
  console.log("KARNE BITTI");
})();
