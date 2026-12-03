// IKINCI DALGA testi: 3 gunde +%50 ucmus, tepeden >=%40 geri cekilmis coinde hacim+alici patlamasi -> +7/-7 hangisi once (48 saat)
const BN = "https://data-api.binance.vision", J = async u => { for(let d = 0; d < 3; d++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(z => setTimeout(z, 500)); } return null; };
(async () => { const I = await J(`${BN}/api/v3/exchangeInfo?permissions=SPOT`), S = I.symbols.filter(s => s.quoteAsset === "USDT" && s.status === "TRADING" && !/^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|AEUR|EURI)/.test(s.baseAsset)).map(s => s.symbol);
  const bit = Date.now(), bas = bit - 400*86400e3; const E = { A:[], B:[], C:[], K:[] }; let say = 0;
  const sonuc = (K, i) => { const g = +K[i + 1]?.[1]; if(!g) return null; let r = 0; for(let j = i + 1; j < Math.min(K.length, i + 49); j++){ const h = +K[j][2]/g - 1, l = +K[j][3]/g - 1; if(l <= -.07){ r = -1; break; } if(h >= .07){ r = 1; break; } } const s24 = K[i + 24] ? +K[i + 24][4]/g - 1 : null; return { r, s24, t:+K[i][0] }; };
  for(const s of S){ let K = []; for(let t = bas; t < bit; ){ const k = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!Array.isArray(k) || !k.length) break; K = K.concat(k); t = +k[k.length - 1][0] + 3600e3; if(k.length < 1000) break; }
    if(K.length < 300) continue; say++; const H = K.map(k => +k[2]), L = K.map(k => +k[3]), C = K.map(k => +k[4]), Q = K.map(k => +k[7]), TB = K.map(k => +k[10]); let sonA = { A:-1e9, B:-1e9, C:-1e9, K:-1e9 };
    for(let i = 200; i < K.length - 2; i++){ // tepe son 120 saatte, tepe oncesi 72 saatlik dibe gore >= +%50
      let pi = i; for(let j = i - 120; j <= i; j++) if(H[j] > H[pi]) pi = j; if(pi === i) continue; const P = H[pi]; let dip = Infinity; for(let j = pi - 72; j <= pi; j++) dip = Math.min(dip, L[j]); if(P/dip < 1.5) continue;
      const geri = C[i]/P - 1; if(geri > -.4 || geri < -.75) continue; if(+Q[i] < 2e5) continue;
      const nor = Q.slice(i - 24, i).reduce((a, v) => a + v, 0)/24, hk = Q[i]/(nor || 1), al = TB[i]/(Q[i] || 1), m1 = C[i]/C[i - 1] - 1;
      const ekle = (k, kos) => { if(!kos || i - sonA[k] < 24) return; const o = sonuc(K, i); if(o){ E[k].push({ s, ...o }); sonA[k] = i; } };
      ekle("K", (i % 7) === 0);                                    // kontrol: ayni durumdaki rastgele saat
      ekle("A", hk >= 2 && al >= .55 && m1 > 0);
      ekle("B", hk >= 3 && al >= .55 && m1 > .02);
      ekle("C", hk >= 5 && al >= .58 && m1 > .03); } }
  const ozet = (ad, X) => { if(!X.length) return console.log(ad, "olay yok"); const w = X.filter(x => x.r === 1).length, l = X.filter(x => x.r === -1).length, s = X.map(x => x.s24).filter(v => v != null).sort((a, b) => a - b), ort = s.reduce((a, v) => a + v, 0)/s.length;
    const yil = {}; X.forEach(x => { const y = new Date(x.t).toISOString().slice(0, 7) >= "2026-06" ? "son6ay" : "once"; (yil[y] = yil[y] || [0, 0])[x.r === 1 ? 0 : 1]++; });
    console.log(`${ad.padEnd(44)} n=${X.length} +7once %${Math.round(w/X.length*100)} -7once %${Math.round(l/X.length*100)} · 24s ort ${(ort*100).toFixed(1)}% med ${(s[s.length >> 1]*100).toFixed(1)}% · ${Object.entries(yil).map(([k, v]) => `${k} %${Math.round(v[0]/(v[0] + v[1])*100)}(${v[0] + v[1]})`).join(" ")} · coin ${new Set(X.map(x => x.s)).size}`); };
  console.log("tarandi", say, "coin, 400 gun 1s mum");
  ozet("KONTROL ucmus+%40-75 geri, rastgele saat", E.K); ozet("A hacim2x alici55 yesil", E.A); ozet("B hacim3x alici55 +%2", E.B); ozet("C hacim5x alici58 +%3", E.C);
  console.log("B son ornekler:", E.B.slice(-1e9).sort((a, b) => b.t - a.t).slice(0, 12).map(x => `${x.s.replace("USDT", "")} ${new Date(x.t + 3*3600e3).toISOString().slice(5, 13)} ${x.r > 0 ? "+7" : x.r < 0 ? "-7" : "0"}`).join(" | "));
})().catch(e => console.log("HATA", e.message));
