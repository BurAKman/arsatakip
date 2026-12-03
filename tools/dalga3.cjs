// DONUS testi + MERDIVEN cikisi: 7 gunde dibinden >=1.8x ucmus (120 saat icinde tepe), tepeden %40-75 dusmus coin; tetik aninda gir.
// Cikis: yarisi +%7 (A), yarisi merdiven (B): baslangic stop -%7; +%7 gorulunce stop basa bas; her +%7 basamakta stop bir onceki basamak. En fazla 10 gun. Masraf %0,2.
const BN = "https://data-api.binance.vision", J = async u => { for(let d = 0; d < 3; d++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(z => setTimeout(z, 500)); } return null; };
(async () => { const I = await J(`${BN}/api/v3/exchangeInfo?permissions=SPOT`), S = I.symbols.filter(s => s.quoteAsset === "USDT" && s.status === "TRADING" && !/^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|AEUR|EURI)/.test(s.baseAsset)).map(s => s.symbol);
  const bit = Date.now(), bas = bit - 400*86400e3, E = { K:[], A:[], B:[] }; let say = 0;
  const cik = (K, i) => { const g = +K[i + 1]?.[1]; if(!g) return null; let a = null, b = null, st = g*.93, bas2 = 0, tep = g;
    for(let j = i + 1; j < Math.min(K.length, i + 241); j++){ const h = +K[j][2], l = +K[j][3];
      if(a == null && l <= g*.93) a = -.07; if(b == null && l <= st){ b = st/g - 1; } if(a != null && b != null) break;
      if(h > tep) tep = h; const kat = Math.floor((tep/g - 1)/.07); if(a == null && kat >= 1) a = .07; if(kat >= 1 && kat > bas2){ bas2 = kat; st = Math.max(st, g*(1 + .07*(kat - 1))); } }
    const son = +K[Math.min(K.length - 1, i + 240)][4]; if(a == null) a = son/g - 1; if(b == null) b = son/g - 1; return { a, b, net:.5*a + .5*b - .002, tam:b - .002, tepe:tep/g - 1, t:+K[i][0] }; };
  for(const s of S){ let K = []; for(let t = bas; t < bit; ){ const k = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!Array.isArray(k) || !k.length) break; K = K.concat(k); t = +k[k.length - 1][0] + 3600e3; if(k.length < 1000) break; }
    if(K.length < 300) continue; say++; const H = K.map(k => +k[2]), L = K.map(k => +k[3]), C = K.map(k => +k[4]), Q = K.map(k => +k[7]), TB = K.map(k => +k[10]); const son = { K:-1e9, A:-1e9, B:-1e9 };
    for(let i = 200; i < K.length - 2; i++){ let pi = i; for(let j = i - 120; j <= i; j++) if(H[j] > H[pi]) pi = j; if(pi === i) continue; let dip = Infinity; for(let j = pi - 72; j <= pi; j++) dip = Math.min(dip, L[j]); if(H[pi]/dip < 1.8) continue;
      const geri = C[i]/H[pi] - 1; if(geri > -.4 || geri < -.75) continue; if(Q[i] < 2e5) continue;
      const nor = Q.slice(i - 24, i).reduce((a, v) => a + v, 0)/24, hk = Q[i]/(nor || 1), al = TB[i]/(Q[i] || 1), m1 = C[i]/C[i - 1] - 1;
      const ekle = (k, ok) => { if(!ok || i - son[k] < 24) return; const o = cik(K, i); if(o){ E[k].push({ s, ...o }); son[k] = i; } };
      ekle("K", i % 7 === 0); ekle("A", hk >= 2 && al >= .55 && m1 > 0); ekle("B", hk >= 3 && al >= .6 && m1 > 0); } }
  const oz = (ad, X) => { if(!X.length) return console.log(ad, "olay yok"); const st = (k) => { const v = X.map(x => x[k]).sort((a, b) => a - b), o = v.reduce((a, x) => a + x, 0)/v.length; return `ort ${(o*100).toFixed(2)}% med ${(v[v.length >> 1]*100).toFixed(1)}%`; };
    const yil = {}; X.forEach(x => { const y = new Date(x.t).toISOString().slice(0, 7) >= "2026-06" ? "son6ay" : "once"; (yil[y] = yil[y] || []).push(x.net); });
    console.log(`${ad.padEnd(36)} n=${X.length} | A+B (yarim merdiven) ${st("net")} | tamami merdiven ${st("tam")} | B>=+%50: ${X.filter(x => x.b >= .5).length} · B>=+%100: ${X.filter(x => x.b >= 1).length} · tepe>=+%100 goren: ${X.filter(x => x.tepe >= 1).length} | ${Object.entries(yil).map(([k, v]) => `${k} ort ${(v.reduce((a, x) => a + x, 0)/v.length*100).toFixed(2)}% (n${v.length})`).join(" · ")}`); };
  console.log("tarandi", say); oz("KONTROL (rastgele saat)", E.K); oz("A hacim2x alici55 yesil", E.A); oz("B hacim3x alici60 yesil", E.B);
  console.log("B en iyi 8:", [...E.B].sort((a, b) => b.net - a.net).slice(0, 8).map(x => `${x.s.replace("USDT", "")} ${new Date(x.t).toISOString().slice(5, 10)} net ${(x.net*100).toFixed(0)}% tepe ${(x.tepe*100).toFixed(0)}%`).join(" | "));
})().catch(e => console.log("HATA", e.message));
