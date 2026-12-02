// GECICI: "+%7 geldi, bu daha yurur mu?" ON KAYITLI TEST (2 Ara 2026). Radar-erken benzeri sinyaller (1 sa veri, 240 gun, ayni coinde 96 sa icinde tekrar yok),
// sadece +%7'ye (-%7'den once) ulasanlar. +%7 aninda 15 dk mumlarla 3 isaret:
//  F1 hacim egilimi = son 4 mumun hacmi / onceki 4 mumun hacmi (hipotez: artiyorsa devam)
//  F2 ust fitil = son 4 mumda (tepe - max(acilis,kapanis)) / (tepe - dip) ortalamasi (hipotez: buyukse donus)
//  F3 RSI(14, 15 dk) > 80 asiri isinma (hipotez: donus)
// Sonuc: (a) 96 saatte once +%14 mu, once giris fiyati mi; (b) kalan yarinin iz suren stopla (son iki 4 sa mumun dibi, -%7 alti yok, 10 gun) getirisi vs +%7'de satmak.
// Esikler F1, F2 icin ILK yarinin medyani; F3 icin 80 (onceden sabit). Kabul: ayni yonde iki yarida da +%14 farki >= 8 puan VE kalan yari farki >= 1 puan.
const fs = require("fs"); let src = fs.readFileSync("bot/piyasa-bot.js", "utf8"); src = src.slice(0, src.indexOf("async function buyukGun("));
const BOT = new Function("require", "process", src + "\nreturn { bgOz, bgKl, binanceTrSet };")(require, process);
const BN = "https://data-api.binance.vision", H1 = 36e5, GUN = 240, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", yz = v => isFinite(v) ? (v*100).toFixed(1) + "%" : "-";
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(800); } } }
async function kl(sem, bas, son){ const R = []; let s = bas; while(s < son){ const r = await j(`${BN}/api/v3/klines?symbol=${sem}&interval=1h&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r) if(+m[6] < Date.now()) R.push(m); s = +r[r.length - 1][0] + H1; if(r.length < 1000) break; } return R; }
function rsi(C){ if(C.length < 15) return null; let g = 0, l = 0; for(let k = 1; k <= 14; k++){ const d = C[k] - C[k - 1]; if(d > 0) g += d; else l -= d; } g /= 14; l /= 14; for(let k = 15; k < C.length; k++){ const d = C[k] - C[k - 1]; g = (g*13 + Math.max(d, 0))/14; l = (l*13 + Math.max(-d, 0))/14; } return l === 0 ? 100 : 100 - 100/(1 + g/l); }
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - GUN*864e5;
  const TR = await BOT.binanceTrSet(), T = await j(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 3e5 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol).sort();
  const BT = BOT.bgKl(await kl("BTCUSDT", BAS - 60*864e5, SON)), bix = new Map(BT.t.map((t, i) => [t, i])), H = [], q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const s = q.shift(); let K; try{ K = BOT.bgKl(await kl(s, BAS, SON)); }catch(e){ continue; } const n = K.t.length; let son = -1e15;
      const iki4 = k => { const sb = Math.floor((K.t[k] + H1)/(4*H1))*4*H1; let lo = Infinity; for(let qq = k; qq >= Math.max(0, k - 12); qq--){ if(K.t[qq] >= sb) continue; if(K.t[qq] < sb - 8*H1) break; lo = Math.min(lo, K.l[qq]); } return lo; };
      for(let i = 199; i + 241 < n; i += 3){ if(K.t[i] - son < 96*H1) continue; const bi = bix.get(K.t[i]); if(bi == null) continue; const x = BOT.bgOz(K, i, BT, bi); if(!x || x[19] !== 1) continue; son = K.t[i];
        const p0 = K.o[i + 1]; let hk = null; for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= p0*.93) break; if(K.h[k] >= p0*1.07){ hk = k; break; } } if(hk == null) continue;
        let y14 = null; for(let k = hk + 1; k <= Math.min(n - 1, hk + 96); k++){ if(K.l[k] <= p0){ y14 = 0; break; } if(K.h[k] >= p0*1.14){ y14 = 1; break; } }
        let iz = Math.max(p0*.93, iki4(hk)), r = null; if(K.l[hk] <= iz && iz > p0*.93) r = (iz/p0 - 1)*100; for(let k = hk + 1; r == null && k <= i + 240; k++){ if(K.l[k] <= iz) r = (Math.min(iz, K.o[k])/p0 - 1)*100; else iz = Math.max(iz, iki4(k)); } if(r == null) r = (K.c[i + 240]/p0 - 1)*100;
        H.push({ b:s, t:K.t[i], tHit:K.t[hk], p0, y14, kalan:r }); } } }));
  H.sort((a, b) => a.t - b.t || (a.b < b.b ? -1 : 1)); console.log(`+%7'ye ulasan sinyal ${H.length} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // 15 dk ozellikler
  const q2 = [...H]; await Promise.all(Array.from({ length:8 }, async () => { while(q2.length){ const z = q2.shift(); try{ const r = await j(`${BN}/api/v3/klines?symbol=${z.b}&interval=15m&startTime=${z.tHit - 9*H1}&limit=44`); const B = r.map(m => ({ t:+m[0], o:+m[1], h:+m[2], l:+m[3], c:+m[4], v:+m[7] }));
        const hi = B.findIndex(b => b.t >= z.tHit && b.h >= z.p0*1.07); if(hi < 22) continue; const s4 = B.slice(hi - 3, hi + 1), o4 = B.slice(hi - 7, hi - 3);
        z.F1 = s4.reduce((t, b) => t + b.v, 0)/Math.max(1e-9, o4.reduce((t, b) => t + b.v, 0)); z.F2 = ort(s4.map(b => b.h > b.l ? (b.h - Math.max(b.o, b.c))/(b.h - b.l) : 0)); z.F3 = rsi(B.slice(0, hi + 1).map(b => b.c)); }catch(e){} } }));
  const Z = H.filter(z => z.F1 != null && z.F3 != null && z.y14 != null), h = Math.floor(Z.length/2), I = Z.slice(0, h), II = Z.slice(h);
  console.log(`ozellik hesaplanan ${Z.length} (ilk yari ${I[0]?.t && new Date(I[0].t).toISOString().slice(0, 10)}→, ikinci yari ${II[0]?.t && new Date(II[0].t).toISOString().slice(0, 10)}→)`);
  console.log(`TABAN: once +%14 ${yz(ort(Z.map(z => z.y14)))} · kalan yari iz stopla ${f2(ort(Z.map(z => z.kalan)))} (vs +%7'de satmak +7.00%) · yarilar +%14 ${yz(ort(I.map(z => z.y14)))}/${yz(ort(II.map(z => z.y14)))}`);
  const med = (A, k) => { const v = A.map(z => z[k]).sort((a, b) => a - b); return v[Math.floor(v.length/2)]; };
  for(const [ad, k, esik, yon] of [["F1 hacim egilimi (son4/onceki4)", "F1", med(I, "F1"), "yuksek=devam?"], ["F2 ust fitil payi (son 4 mum)", "F2", med(I, "F2"), "yuksek=donus?"], ["F3 RSI15dk", "F3", 80, ">80=donus?"]]){
    const g = (A, ust) => A.filter(z => ust ? z[k] > esik : z[k] <= esik), sat = A => `+%14 ${yz(ort(A.map(z => z.y14)))} · kalan ${f2(ort(A.map(z => z.kalan)))} (n${A.length})`;
    const d1 = ort(g(I, 1).map(z => z.y14)) - ort(g(I, 0).map(z => z.y14)), d2 = ort(g(II, 1).map(z => z.y14)) - ort(g(II, 0).map(z => z.y14)), k1 = ort(g(I, 1).map(z => z.kalan)) - ort(g(I, 0).map(z => z.kalan)), k2 = ort(g(II, 1).map(z => z.kalan)) - ort(g(II, 0).map(z => z.kalan));
    const kabul = Math.sign(d1) === Math.sign(d2) && Math.abs(d1) >= .08 && Math.abs(d2) >= .08 && Math.sign(k1) === Math.sign(k2) && Math.abs(k1) >= 1 && Math.abs(k2) >= 1;
    console.log(`\n${ad} · esik ${+esik.toPrecision(3)} (${yon})\n  ilk yari:    ustu ${sat(g(I, 1))} | alti ${sat(g(I, 0))} · fark +%14 ${(d1*100).toFixed(1)} puan, kalan ${k1.toFixed(2)}\n  ikinci yari: ustu ${sat(g(II, 1))} | alti ${sat(g(II, 0))} · fark +%14 ${(d2*100).toFixed(1)} puan, kalan ${k2.toFixed(2)}\n  KARAR: ${kabul ? "KABUL" : "RED"}`); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })().catch(e => console.log("HATA", e.stack));
