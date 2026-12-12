// MOTOR TEST (12 Ara 2026): GPT elestirisi sonrasi ayri strateji motorlarinin durust geri testi.
// Evren: Binance'te TRY paritesi olan coinler (Midas vekili). Veri: son ~180 gun saatlik mum (fiyat, hacim, taker alici hacmi).
// Motorlar (haber motoru haber verisi olmadigi icin test edilemez):
//  M1 MOMENTUM : 1s hacim >= 24s medyan x2, 1s taker alici >= %55, 4s BTC'den >= 3 puan guclu, 12s tepeyi kirdi, 24s'te zaten +%40'tan fazla gitmemis.  stop -%10, hedef +%30, 96s
//  M2 DIP      : 30g tepeden >= %35 asagi, son 24s dibi onceki 24s dibinin ustunde (yukselen dip), 8s tepeyi geri aldi, 48s'te -%5'ten kotu degil. stop = 24s dip (%3-%15 arasi), hedef +%30, 336s
//  M4 BIRIKIM  : 24s bant <= %8, son 12s hacim >= 7g ortalamanin 1,5 kati, 12s taker alici >= %52, bandin tepesini kirdi. stop = bant dibi, hedef +%30, 168s
// Giris = sinyalden sonraki mumun acilisi. Ayni mumda hem stop hem hedef varsa STOP sayilir (kotumser). Masraf %0,75 gidis-donus.
// Ayni coinde pozisyon acikken yeni sinyal sayilmaz. Taban: ayni coinlerde gunde 1 rastgele saat, ayni cikis kurallari.
// Rejim (sinyal ani): genislik = 24s'te yukselen coin orani, BTC 24s. IYI: genislik>=%50 ve BTC>-%1 · KOTU: genislik<%30 veya BTC<-%3 · ORTA: diger.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500 + i*500)); } return null; };
const STABLE = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|AEUR|EURI)$/;
const GUN = +(process.env.GUN || 180), SAAT = GUN*24, MAS = 0.75;
async function mumlar(s){
  const son = Math.floor(Date.now()/3600e3)*3600e3, bas = son - (SAAT + 760)*3600e3; let out = [], t = bas;
  while(t < son){ const k = await J(`${B}/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!k || !k.length) break; out = out.concat(k); t = +k.at(-1)[0] + 3600e3; if(k.length < 1000) break; }
  return out.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], q: +k[7], tb: +k[10] }));
}
const med = a => { if(!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)]; };
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : 0;
const mx = (D, a, b, f) => { let m = -Infinity; for(let j = a; j <= b; j++) m = Math.max(m, D[j][f]); return m; };
const mn = (D, a, b, f) => { let m = Infinity; for(let j = a; j <= b; j++) m = Math.min(m, D[j][f]); return m; };
// cikis simulasyonu: birden fazla hedef icin ayni stopla
function sim(D, i, stopP, hedefler, H){
  if(i + 1 >= D.length) return null; const g = D[i+1].o, sonuc = {};
  for(const hp of hedefler){
    const tp = g*(1 + hp/100); let r = null, mae = 0;
    for(let j = i + 1; j <= Math.min(i + H, D.length - 1); j++){
      const x = D[j];
      if(x.o <= stopP){ r = { s: "stop", ret: (x.o/g - 1)*100, h: j - i, mae }; break; }
      if(x.l <= stopP){ r = { s: "stop", ret: (stopP/g - 1)*100, h: j - i, mae }; break; }
      if(x.h >= tp){ r = { s: "hedef", ret: hp, h: j - i, mae }; break; }
      mae = Math.min(mae, (x.l/g - 1)*100);
    }
    if(!r){ const e = Math.min(i + H, D.length - 1); if(e < i + H) return null; r = { s: "sure", ret: (D[e].c/g - 1)*100, h: H, mae }; }
    r.ret -= MAS; sonuc[hp] = r;
  }
  return { g, son: sonuc, cik: i + Math.max(...Object.values(sonuc).map(x => x.h)) };
}
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("ticker yok"); return; }
  const TRY = [...new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)))].filter(b => !STABLE.test(b) && b !== "USDT");
  const sem = new Set(T.map(x => x.symbol)); const L = TRY.filter(b => sem.has(b + "USDT"));
  if(!L.includes("BTC")) L.push("BTC");
  const V = {}; let k = 0;
  const is = async () => { while(k < L.length){ const c = L[k++]; const d = await mumlar(c + "USDT"); if(d.length > 800) V[c] = d; } };
  await Promise.all(Array.from({ length: 8 }, is));
  const btc = V.BTC; if(!btc){ console.log("BTC yok"); return; }
  const bi = new Map(btc.map((x, j) => [x.t, j]));
  // genislik: saat -> [yukselen, toplam]
  const gen = new Map();
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; for(let j = 24; j < D.length; j++){ const g = gen.get(D[j].t) || [0, 0]; g[1]++; if(D[j].c > D[j-24].c) g[0]++; gen.set(D[j].t, g); } }
  const rejim = t => { const g = gen.get(t), j = bi.get(t); if(!g || j == null || j < 24) return "?"; const br = g[0]/g[1], b24 = (btc[j].c/btc[j-24].c - 1)*100; if(br >= 0.5 && b24 > -1) return "IYI"; if(br < 0.3 || b24 < -3) return "KOTU"; return "ORTA"; };
  const btcR = (t, n) => { const j = bi.get(t); return j != null && j >= n ? (btc[j].c/btc[j-n].c - 1) : null; };
  const HED = [20, 30, 50]; const S = { M1: [], M2: [], M4: [], T96: [], T168: [], T336: [] };
  const sinir = btc[btc.length - 1].t - SAAT*3600e3, yari = sinir + SAAT*3600e3/2;
  console.log(`MOTOR TEST · ${Object.keys(V).length} coin · ${GUN} gun saatlik · masraf %${MAS} · ${new Date(sinir).toISOString().slice(0, 10)} -> ${new Date(btc.at(-1).t).toISOString().slice(0, 10)}`);
  for(const [c, D] of Object.entries(V)){
    if(c === "BTC") continue;
    const acik = { M1: -1, M2: -1, M4: -1, T96: -1, T168: -1, T336: -1 };
    for(let i = 730; i < D.length - 1; i++){
      if(D[i].t < sinir) continue;
      const liq = (() => { let s = 0; for(let j = i - 23; j <= i; j++) s += D[j].q; return s; })();
      if(liq < 1e6) continue;
      const kay = (m, stopP, H, ek) => { if(i <= acik[m]) return; const r = sim(D, i, stopP, HED, H); if(!r) return; acik[m] = r.cik; S[m].push({ c, t: D[i].t, rj: rejim(D[i].t), yari: D[i].t >= yari ? 2 : 1, risk: (1 - stopP/r.g)*100, ...r, ...ek }); };
      // taban
      if((i + c.length*7) % 24 === 0){ const g = D[i+1]?.o; if(g){ kay("T96", g*0.9, 96); kay("T168", g*0.9, 168); kay("T336", g*0.88, 336); } }
      // M1
      { const m24 = med(D.slice(i - 24, i).map(x => x.q)), tbr = D[i].q ? D[i].tb/D[i].q : 0, r4 = D[i].c/D[i-4].c - 1, b4 = btcR(D[i].t, 4), r24 = D[i].c/D[i-24].c - 1;
        if(m24 > 0 && D[i].q >= 2*m24 && tbr >= 0.55 && b4 != null && r4 - b4 >= 0.03 && D[i].c > mx(D, i - 12, i - 1, "h") && r24 <= 0.40){ const g = D[i+1].o; kay("M1", g*0.90, 96); } }
      // M2
      { const h30 = mx(D, i - 720, i, "h"), L24 = mn(D, i - 23, i, "l"), L48 = mn(D, i - 47, i - 24, "l"), r48 = D[i].c/D[i-48].c - 1;
        if(D[i].c <= 0.65*h30 && L24 > L48 && D[i].c > mx(D, i - 8, i - 1, "h") && r48 > -0.05){ const g = D[i+1].o; let sp = L24*0.995; sp = Math.min(sp, g*0.97); sp = Math.max(sp, g*0.85); kay("M2", sp, 336); } }
      // M4
      { const ust = mx(D, i - 24, i - 1, "h"), alt = mn(D, i - 24, i - 1, "l"); let v12 = 0, t12 = 0; for(let j = i - 11; j <= i; j++){ v12 += D[j].q; t12 += D[j].tb; } let v7 = 0; for(let j = i - 168; j <= i - 13; j++) v7 += D[j].q; v7 /= 156;
        if(ust/alt - 1 <= 0.08 && v12/12 >= 1.5*v7 && t12/v12 >= 0.52 && D[i].c > ust){ const g = D[i+1].o; let sp = alt*0.995; sp = Math.min(sp, g*0.97); sp = Math.max(sp, g*0.85); kay("M4", sp, 168); } }
    }
  }
  const p = x => (x >= 0 ? "+" : "") + x.toFixed(1);
  const ozet = (ad, a, hp) => {
    if(a.length < 5) return console.log(`  ${ad.padEnd(22)} n=${a.length} (yetersiz orneklem)`);
    const r = a.map(x => x.son[hp]), hd = r.filter(x => x.s === "hedef"), st = r.filter(x => x.s === "stop");
    const coin = new Set(a.map(x => x.c)).size;
    console.log(`  ${ad.padEnd(22)} n=${String(a.length).padStart(4)} (${coin} coin) · once hedef %${Math.round(hd.length/r.length*100)} · stop %${Math.round(st.length/r.length*100)} · sure %${Math.round((r.length - hd.length - st.length)/r.length*100)} · NET ort ${p(ort(r.map(x => x.ret)))}% med ${p(med(r.map(x => x.ret)))}% · hedefe ${hd.length ? Math.round(med(hd.map(x => x.h))) + "s" : "-"} · kazananda hedef oncesi max dusus med ${hd.length ? p(med(hd.map(x => x.mae))) + "%" : "-"} · ort risk %${ort(a.map(x => x.risk)).toFixed(1)}`);
  };
  const tam = { M1: ["M1 MOMENTUM (stop -%10, 96s)", "T96"], M4: ["M4 BIRIKIM (stop bant dibi, 168s)", "T168"], M2: ["M2 DIP (stop 24s dip, 336s)", "T336"] };
  for(const [m, [ad, tb]] of Object.entries(tam)){
    console.log(`\n=== ${ad} ===`);
    for(const hp of HED){
      console.log(` hedef +%${hp}:`);
      ozet("TUMU", S[m], hp); ozet("TABAN (rastgele)", S[tb], hp);
      ozet("1. yari (eski)", S[m].filter(x => x.yari === 1), hp); ozet("2. yari (yeni)", S[m].filter(x => x.yari === 2), hp);
      ozet("rejim IYI", S[m].filter(x => x.rj === "IYI"), hp); ozet("rejim ORTA", S[m].filter(x => x.rj === "ORTA"), hp); ozet("rejim KOTU", S[m].filter(x => x.rj === "KOTU"), hp);
      ozet("taban rejim IYI", S[tb].filter(x => x.rj === "IYI"), hp); ozet("taban rejim KOTU", S[tb].filter(x => x.rj === "KOTU"), hp);
    }
    const bes = S[m].slice().sort((a, b) => b.son[30].ret - a.son[30].ret).slice(0, 6).map(x => `${x.c} ${new Date(x.t + 3*3600e3).toISOString().slice(5, 13).replace("T", " ")} ${p(x.son[30].ret)}%`);
    console.log(`  en iyi +%30 ornekleri: ${bes.join(" · ")}`);
    const tekrar = {}; for(const x of S[m]) tekrar[x.c] = (tekrar[x.c] || 0) + 1; console.log(`  en cok sinyal veren: ${Object.entries(tekrar).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, n]) => c + " " + n).join(" · ")}`);
  }
  const rc = {}; for(const t of gen.keys()){ if(t < sinir) continue; const r = rejim(t); rc[r] = (rc[r] || 0) + 1; }
  console.log(`\nREJIM dagilimi (saat): ${Object.entries(rc).map(([r, n]) => r + " %" + Math.round(n/Object.values(rc).reduce((a, b) => a + b, 0)*100)).join(" · ")} · simdi: ${rejim(btc.at(-1).t)}`);
})();
