// SALINIM (10 Ara 2026): "duzenli duzeltme yapip yine tepeye cikan" coinler (RITUAL/RAD/FET/AERO tipi).
// 7 gunluk 1s mumlarda zigzag (%6 esik) ile salinimlari sayar. Sart: Midas TL paritesi · 24s hacim >= 3M$ ·
// son 7 gunde >= 3 yukari bacak (her biri >= %8) · 7g trend >= -%12 (cokmuyor). Destek = son dip(ler), direnc = son tepe(ler).
// Cikti: tipik bacak boyu, kac kez dondugu, simdi bandin neresinde (ALIM BOLGESI = destege %4 yakin), alici 60dk.
const AV = require("../bot/av-cekirdek.js");
const B = "https://data-api.binance.vision/api/v3";
const KILIT = new Set((process.env.KILIT || "CHIP,EIGEN,APT,STRN,WLFI,FF").split(","));
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : 0; };
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("HATA salinim ticker yok"); return; }
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const kur = +(T.find(x => x.symbol === "USDTTRY")?.lastPrice || 51);
  const on = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b: x.symbol.slice(0, -4), P: +x.lastPrice, qv: +x.quoteVolume }))
    .filter(x => TRY.has(x.b) && AV.midasVar(x.b) && !AV.HARIC.test(x.b) && !KILIT.has(x.b) && x.qv >= 3e6);
  const out = [];
  for(const c of on){
    const H = await J(`${B}/klines?symbol=${c.b}USDT&interval=1h&limit=168`); if(!H || H.length < 100) continue;
    const hi = H.map(x => +x[2]), lo = H.map(x => +x[3]), cl = H.map(x => +x[4]);
    // zigzag %6
    const th = 0.06; let dir = 0, ext = cl[0], extI = 0; const piv = [];
    for(let i = 1; i < H.length; i++){
      if(dir >= 0){ if(hi[i] > ext){ ext = hi[i]; extI = i; } if(lo[i] < ext*(1 - th) && dir === 1){ piv.push({ t: "H", p: ext, i: extI }); dir = -1; ext = lo[i]; extI = i; } else if(dir === 0 && lo[i] < ext*(1 - th)){ piv.push({ t: "H", p: ext, i: extI }); dir = -1; ext = lo[i]; extI = i; } else if(dir === 0 && hi[i] > cl[0]*(1 + th)){ dir = 1; } }
      else { if(lo[i] < ext){ ext = lo[i]; extI = i; } if(hi[i] > ext*(1 + th)){ piv.push({ t: "L", p: ext, i: extI }); dir = 1; ext = hi[i]; extI = i; } }
    }
    const legs = []; for(let i = 1; i < piv.length; i++) if(piv[i-1].t === "L" && piv[i].t === "H") legs.push(piv[i].p/piv[i-1].p - 1);
    const big = legs.filter(x => x >= 0.08);
    const tr = cl.at(-1)/cl[0] - 1;
    if(big.length < 3 || tr < -0.12) continue;
    const dips = piv.filter(x => x.t === "L").slice(-3).map(x => x.p), tops = piv.filter(x => x.t === "H").slice(-3).map(x => x.p);
    const des = Math.min(...dips.slice(-2)), dir2 = med(tops);
    const P = c.P, poz = dir2 > des ? (P - des)/(dir2 - des) : 0.5;
    const M = await J(`${B}/klines?symbol=${c.b}USDT&interval=1m&limit=60`);
    let a60 = 0; if(M){ const q = M.reduce((a, x) => a + +x[7], 0); a60 = q ? M.reduce((a, x) => a + +x[10], 0)/q*100 : 0; }
    const bolge = P <= des*1.04 ? "ALIM BOLGESI" : poz >= 0.8 ? "TEPEDE (bekle)" : "ORTA";
    out.push({ b: c.b, n: big.length, leg: med(big)*100, tr: tr*100, P, des, dir2, poz, a60, bolge, qv: c.qv });
  }
  out.sort((a, b) => (a.bolge === "ALIM BOLGESI" ? 0 : a.bolge === "ORTA" ? 1 : 2) - (b.bolge === "ALIM BOLGESI" ? 0 : b.bolge === "ORTA" ? 1 : 2) || b.n*b.leg - a.n*a.leg);
  const f = x => (x*kur).toPrecision(4);
  console.log(`SALINIM TARAMA · ${on.length} coin · ${out.length} salinimci (7g >=3 kez %8+ yukari bacak) · kur ${kur.toFixed(2)}`);
  for(const o of out.slice(0, 25)) console.log(`SALINIM ${o.b.padEnd(7)} ${o.bolge.padEnd(14)} · ${f(o.P)} TL · destek ${f(o.des)} direnc ${f(o.dir2)} (bant %${((o.dir2/o.des - 1)*100).toFixed(0)}) · 7g ${o.n} kez tipik +%${o.leg.toFixed(0)} · 7g trend ${o.tr.toFixed(0)}% · alici60 %${o.a60.toFixed(0)} · hacim ${(o.qv/1e6).toFixed(0)}M$`);
})();
