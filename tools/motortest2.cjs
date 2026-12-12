// MOTOR TEST 2 (12 Ara 2026): cikis kurali izgarasi, ORNEK ICI (eski 90g) secim -> ORNEK DISI (yeni 90g) dogrulama.
// Sinyaller motortest.cjs ile ayni (M1 momentum, M2 dip, M4 birikim) + rejim filtreli surumleri. Ayni coinde 24s bekleme (cooldown).
// Izgara: stop %{3,4,5,7,10,15} x hedef %{10,15,20,30,50} x sure {12,24,48,96,168,336}s. Masraf %0,75. Ayni mumda stop+hedef = stop.
// Secim kurali: eski yarida n>=60 ve en yuksek net ortalama. Sonra AYNI parametre yeni yarida olculur. Ayrica eski yarinin ilk 5'i yeni yarida.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500 + i*500)); } return null; };
const STABLE = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|AEUR|EURI)$/;
const GUN = 180, SAAT = GUN*24, MAS = 0.75;
async function mumlar(s){
  const son = Math.floor(Date.now()/3600e3)*3600e3, bas = son - (SAAT + 760)*3600e3; let out = [], t = bas;
  while(t < son){ const k = await J(`${B}/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!k || !k.length) break; out = out.concat(k); t = +k.at(-1)[0] + 3600e3; if(k.length < 1000) break; }
  return out.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], q: +k[7], tb: +k[10] }));
}
const med = a => { if(!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)]; };
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : 0;
const mx = (D, a, b, f) => { let m = -Infinity; for(let j = a; j <= b; j++) m = Math.max(m, D[j][f]); return m; };
const mn = (D, a, b, f) => { let m = Infinity; for(let j = a; j <= b; j++) m = Math.min(m, D[j][f]); return m; };
function cik(D, i, sp, hp, H){
  if(i + H >= D.length) return null; const g = D[i+1].o, s = g*(1 - sp/100), tp = g*(1 + hp/100);
  for(let j = i + 1; j <= i + H; j++){ const x = D[j];
    if(x.o <= s) return { s: "stop", r: (x.o/g - 1)*100 - MAS };
    if(x.l <= s) return { s: "stop", r: -sp - MAS };
    if(x.h >= tp) return { s: "hedef", r: hp - MAS }; }
  return { s: "sure", r: (D[i+H].c/g - 1)*100 - MAS };
}
const STP = [3, 4, 5, 7, 10, 15], HDF = [10, 15, 20, 30, 50], SRE = [12, 24, 48, 96, 168, 336];
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("ticker yok"); return; }
  const sem = new Set(T.map(x => x.symbol));
  const L = [...new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)))].filter(b => !STABLE.test(b) && b !== "USDT" && sem.has(b + "USDT")); if(!L.includes("BTC")) L.push("BTC");
  const V = {}; let k = 0; const is = async () => { while(k < L.length){ const c = L[k++]; const d = await mumlar(c + "USDT"); if(d.length > 800) V[c] = d; } };
  await Promise.all(Array.from({ length: 8 }, is));
  const btc = V.BTC, bi = new Map(btc.map((x, j) => [x.t, j])), gen = new Map();
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; for(let j = 24; j < D.length; j++){ const g = gen.get(D[j].t) || [0, 0]; g[1]++; if(D[j].c > D[j-24].c) g[0]++; gen.set(D[j].t, g); } }
  const rejim = t => { const g = gen.get(t), j = bi.get(t); if(!g || j == null || j < 24) return "?"; const br = g[0]/g[1], b24 = (btc[j].c/btc[j-24].c - 1)*100; if(br >= 0.5 && b24 > -1) return "IYI"; if(br < 0.3 || b24 < -3) return "KOTU"; return "ORTA"; };
  const btcR = (t, n) => { const j = bi.get(t); return j != null && j >= n ? btc[j].c/btc[j-n].c - 1 : null; };
  const sinir = btc.at(-1).t - SAAT*3600e3, yari = sinir + SAAT*3600e3/2;
  const SIG = { M1: [], M2: [], M4: [], TABAN: [] };
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; const son = {};
    for(let i = 730; i < D.length - 1; i++){ if(D[i].t < sinir) continue;
      let liq = 0; for(let j = i - 23; j <= i; j++) liq += D[j].q; if(liq < 1e6) continue;
      const ekle = m => { if(son[m] != null && i - son[m] < 24) return; son[m] = i; SIG[m].push({ c, D, i, y: D[i].t >= yari ? 2 : 1, rj: rejim(D[i].t) }); };
      if((i + c.length*7) % 24 === 0) ekle("TABAN");
      { const m24 = med(D.slice(i - 24, i).map(x => x.q)), tbr = D[i].q ? D[i].tb/D[i].q : 0, r4 = D[i].c/D[i-4].c - 1, b4 = btcR(D[i].t, 4), r24 = D[i].c/D[i-24].c - 1;
        if(m24 > 0 && D[i].q >= 2*m24 && tbr >= 0.55 && b4 != null && r4 - b4 >= 0.03 && D[i].c > mx(D, i - 12, i - 1, "h") && r24 <= 0.40) ekle("M1"); }
      { const h30 = mx(D, i - 720, i, "h"), L24 = mn(D, i - 23, i, "l"), L48 = mn(D, i - 47, i - 24, "l"), r48 = D[i].c/D[i-48].c - 1;
        if(D[i].c <= 0.65*h30 && L24 > L48 && D[i].c > mx(D, i - 8, i - 1, "h") && r48 > -0.05) ekle("M2"); }
      { const ust = mx(D, i - 24, i - 1, "h"), alt = mn(D, i - 24, i - 1, "l"); let v12 = 0, t12 = 0; for(let j = i - 11; j <= i; j++){ v12 += D[j].q; t12 += D[j].tb; } let v7 = 0; for(let j = i - 168; j <= i - 13; j++) v7 += D[j].q; v7 /= 156;
        if(ust/alt - 1 <= 0.08 && v12/12 >= 1.5*v7 && t12/v12 >= 0.52 && D[i].c > ust) ekle("M4"); }
    } }
  const p = x => (x >= 0 ? "+" : "") + x.toFixed(2);
  const olc = (a, sp, hp, H) => { const r = a.map(x => cik(x.D, x.i, sp, hp, H)).filter(Boolean); if(!r.length) return null; return { n: r.length, ort: ort(r.map(x => x.r)), med: med(r.map(x => x.r)), hd: r.filter(x => x.s === "hedef").length/r.length*100, st: r.filter(x => x.s === "stop").length/r.length*100, yes: r.filter(x => x.r > 0).length/r.length*100 }; };
  const yaz = (o) => o ? `n=${o.n} net ort ${p(o.ort)}% med ${p(o.med)}% · hedef %${o.hd.toFixed(0)} stop %${o.st.toFixed(0)} · artida biten %${o.yes.toFixed(0)}` : "veri yok";
  console.log(`MOTOR TEST 2 · ${Object.keys(V).length} coin · ${new Date(sinir).toISOString().slice(0, 10)} -> ${new Date(btc.at(-1).t).toISOString().slice(0, 10)} · ornek ici = eski 90g, ornek disi = yeni 90g · izgara ${STP.length*HDF.length*SRE.length} kombinasyon`);
  const GRUP = [["M1 MOMENTUM", SIG.M1], ["M1 + rejim IYI", SIG.M1.filter(x => x.rj === "IYI")], ["M4 BIRIKIM", SIG.M4], ["M4 + rejim IYI", SIG.M4.filter(x => x.rj === "IYI")], ["M2 DIP", SIG.M2], ["TABAN rastgele", SIG.TABAN]];
  for(const [ad, a] of GRUP){
    const e = a.filter(x => x.y === 1), y = a.filter(x => x.y === 2), sonuc = [];
    for(const sp of STP) for(const hp of HDF) for(const H of SRE){ if(hp <= sp) continue; const o = olc(e, sp, hp, H); if(o && o.n >= 60) sonuc.push({ sp, hp, H, o }); }
    sonuc.sort((a, b) => b.o.ort - a.o.ort);
    const pozitif = sonuc.filter(x => x.o.ort > 0).length;
    console.log(`\n=== ${ad} · eski yari ${e.length} sinyal · yeni yari ${y.length} sinyal · eski yarida pozitif kombinasyon ${pozitif}/${sonuc.length} ===`);
    for(const [n, s] of sonuc.slice(0, 5).entries()){ const o2 = olc(y, s.sp, s.hp, s.H); console.log(` ${n + 1}. stop -%${s.sp} hedef +%${s.hp} sure ${s.H}s\n    ESKI (secim):  ${yaz(s.o)}\n    YENI (dogrul): ${yaz(o2)}`); }
    const en = sonuc.at(-1); if(en) console.log(` en kotu: stop -%${en.sp} hedef +%${en.hp} sure ${en.H}s · ESKI ${yaz(en.o)}`);
  }
})();
