// GECICI: Upbit duyurusu -> Upbit islem ACILISI arasi ikinci dalga. Giris: duyuru + d dk (Binance 1dk acilis). Cikis: Upbit acilisi + y dk kapanis. Sadece duyurudan once Binance'te islem goren coinler.
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H = { apikey:KEY, Authorization:"Bearer " + KEY }, BN = "https://data-api.binance.vision", UP = "https://api.upbit.com", M1 = 60000, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; }, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(1) + "%" : "-", iso = t => new Date(t + 3*3600e3).toISOString().slice(0, 16).replace("T", " ");
const J = async u => { for(let d = 0; d < 4; d++){ try{ const r = await fetch(u, { headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json" } }); if(r.status === 429){ await bekle(1500); continue; } if(!r.ok) return { _h:r.status }; return await r.json(); }catch(e){ await bekle(800); } } return null; };
const ALIAS = { MEME2:"MEME" };
(async () => { const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.upbitGecmis&select=veri,created_at&order=created_at.desc&limit=1`, { headers:H })).json(), L = r?.[0]?.veri?.L || []; console.log(`upbitGecmis: ${L.length} duyuru (kayit ${r?.[0]?.created_at})`);
  const kk = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.koreYeniPazar&select=veri,created_at&order=created_at.desc&limit=200`, { headers:H })).json(); console.log(`koreYeniPazar: ${kk.length} kayit · ornek ${JSON.stringify((kk || []).slice(0, 5).map(x => [x.veri?.borsa, x.veri?.c, x.veri?.tur, x.created_at]))}`);
  const E = []; for(const a of L){ const b = a.b || "", t = Date.parse(a.t); if(!(t > 0) || /(종료|폐지|유의|중단|경고|delist)/i.test(b) || !/(추가|신규|거래 ?지원|디지털 자산)/.test(b) || !/KRW/.test(b)) continue;
    for(const c0 of [...new Set([...b.matchAll(/\(([A-Z0-9]{2,12})\)/g)].map(m => m[1]))]) if(!/^(KRW|BTC|USDT|USDC|ETH)$/.test(c0)) E.push({ up:c0, c:ALIAS[c0] || c0, t, b:b.slice(0, 90) }); }
  console.log(`KRW listeleme duyurusu-coin: ${E.length} · ${E.length ? iso(Math.min(...E.map(e => e.t))) + " → " + iso(Math.max(...E.map(e => e.t))) : ""}`);
  // ek: bugunku MEME2 (13:12 TSI duyuru) kayitta yoksa elle
  if(!E.some(e => e.up === "MEME2")) E.push({ up:"MEME2", c:"MEME", t:Date.UTC(2026, 11, 2, 10, 12), b:"(elle) MEME2 Upbit KRW, 13:12 TSI", elle:1 });
  const R = []; let hata = 0; for(const e of E){ try{
      // Upbit acilisi: duyurudan sonraki ilk 1 dk mum (duyuru + 6 saat penceresi)
      const to = new Date(e.t + 6*3600e3).toISOString().slice(0, 19) + "Z", U = await J(`${UP}/v1/candles/minutes/1?market=KRW-${e.up}&count=200&to=${encodeURIComponent(to)}`); await bekle(150);
      if(!Array.isArray(U)){ hata++; if(hata < 4) console.log("upbit mum yok", e.up, JSON.stringify(U)?.slice(0, 80)); continue; }
      let ac = null; const ts = U.map(x => Date.parse(x.candle_date_time_utc + "Z")).filter(x => x >= e.t - 2*M1).sort((a, b) => a - b); if(ts.length) ac = ts[0];
      if(!ac){ // 6 saatten uzun ara: daha ileri bak
        const to2 = new Date(e.t + 26*3600e3).toISOString().slice(0, 19) + "Z", U2 = await J(`${UP}/v1/candles/minutes/1?market=KRW-${e.up}&count=200&to=${encodeURIComponent(to2)}`); await bekle(150); const t2 = (Array.isArray(U2) ? U2 : []).map(x => Date.parse(x.candle_date_time_utc + "Z")).filter(x => x >= e.t - 2*M1).sort((a, b) => a - b); if(t2.length) ac = t2[0]; }
      if(!ac){ e.not = "upbit acilisi bulunamadi"; continue; }
      // ayni coin Upbit'te zaten islem goruyorsa (acilis duyurudan once) -> gec
      if(ac < e.t - M1) continue;
      const K = await J(`${BN}/api/v3/klines?symbol=${e.c}USDT&interval=1m&startTime=${e.t - 120*M1}&limit=1000`); await bekle(80); if(!Array.isArray(K) || K.length < 300) continue; const Q = K.map(k => [+k[0], +k[1], +k[2], +k[3], +k[4]]); if(Q[0][0] > e.t - 110*M1) continue;
      const ix = t => Q.findIndex(k => k[0] >= t); const ia = ix(ac); if(ia < 0) continue; const i0 = ix(e.t - M1 + 1) >= 0 ? Q.findIndex(k => k[0] + M1 > e.t) : -1; if(i0 < 0) continue;
      e.ac = ac; e.ara = Math.round((ac - e.t)/M1); e.once = Q[i0][1]/Q[Math.max(0, i0 - 120)][1] - 1; e.p0 = Q[i0][1]; e.g = {};
      for(const d of [1, 2, 5, 10, 15]){ const ig = ix(e.t + d*M1); if(ig < 0 || ig >= ia) continue; const g = Q[ig][1], x = { gitti:g/e.p0 - 1 }; let mx = 0, mn = 0, st = null;
        for(const y of [-5, 0, 2, 5, 10, 15, 30, 60]){ const ic = ix(ac + y*M1); if(ic < 0 || ic <= ig) continue; x["c" + y] = Q[ic][4]/g - 1 - .0075; }
        for(let j = ig; j <= Math.min(Q.length - 1, ix(ac + 10*M1)); j++){ mx = Math.max(mx, Q[j][2]/g - 1); mn = Math.min(mn, Q[j][3]/g - 1); if(st == null && Q[j][3] <= g*.9) st = j; }
        x.mx = mx; x.mn = mn; const ic10 = ix(ac + 10*M1); x.st10 = st != null && st < ic10 ? -.1 - .0075 : x.c10; e.g[d] = x; }
      R.push(e); }catch(err){ } }
  console.log(`\nolculen: ${R.length} olay (Binance'te onceden islem goren, Upbit acilisi duyurudan sonra) · duyuru->acilis ara medyan ${med(R.map(e => e.ara))} dk (min ${Math.min(...R.map(e => e.ara))}, max ${Math.max(...R.map(e => e.ara))})`);
  for(const d of [1, 2, 5, 10, 15]){ const X = R.filter(e => e.g[d]); if(X.length < 5) continue; const g = k => X.map(e => e.g[d][k]).filter(v => v != null && isFinite(v));
    console.log(`\nGIRIS duyuru+${d}dk (n=${X.length}) · girise kadar fiyat zaten ort ${f2(ort(g("gitti")))} med ${f2(med(g("gitti")))}`);
    for(const y of [-5, 0, 2, 5, 10, 15, 30, 60]){ const v = g("c" + y); if(v.length < 5) continue; console.log(`  cikis acilis${y >= 0 ? "+" : ""}${y}dk: ort ${f2(ort(v))} med ${f2(med(v))} artida %${Math.round(v.filter(z => z > 0).length/v.length*100)} (n ${v.length})`); }
    const s = g("st10"); console.log(`  -%10 stoplu, acilis+10 cikis: ort ${f2(ort(s))} med ${f2(med(s))} artida %${Math.round(s.filter(z => z > 0).length/s.length*100)} · arada tepe ort ${f2(ort(g("mx")))} dip ort ${f2(ort(g("mn")))}`);
    const yil = X.filter(e => e.t > Date.now() - 365*864e5), v1 = yil.map(e => e.g[d].c10).filter(isFinite); if(v1.length >= 4) console.log(`  son 12 ay (n ${v1.length}): acilis+10 ort ${f2(ort(v1))} med ${f2(med(v1))}`); }
  console.log("\nOLAYLAR (giris +5dk, cikis acilis+10dk):"); for(const e of R.sort((a, b) => a.t - b.t)) console.log(`O ${iso(e.t)} ${e.up}${e.up !== e.c ? "/" + e.c : ""} ara ${e.ara}dk · once2sa ${f2(e.once)} · +5dk'ya kadar ${f2(e.g[5]?.gitti)} · acilis-5 ${f2(e.g[5]?.["c-5"])} acilis+10 ${f2(e.g[5]?.c10)} acilis+60 ${f2(e.g[5]?.c60)} · tepe ${f2(e.g[5]?.mx)} dip ${f2(e.g[5]?.mn)}`);
  console.log("BULUNAMAYAN", E.filter(e => e.not).map(e => e.up).join(",")); })().catch(e => console.log("HATA", e.stack));
