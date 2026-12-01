// GECICI: UCRETSIZ VADELI VERISI testi. Binance USDT-M "metrics" (5 dk: acik pozisyon, top trader ve kalabalik long/short orani, taker alis/satis hacim orani).
// Soru: bu veriler "+%7, -%7'den once (96 saat)" tahminine spot fiyat/hacim ozelliklerinin USTUNE bir sey katiyor mu? Yuruyen pencere, ayni model ile/ozelliksiz.
const { execSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
let src = fs.readFileSync("bot/piyasa-bot.js", "utf8"); src = src.slice(0, src.indexOf("async function buyukGun("));
const BOT = new Function("require", "process", src + "\nreturn { gbEgit, gbTahmin, bgOz, bgKl, binanceTrSet };")(require, process);
const BN = "https://data-api.binance.vision", DV = "https://data.binance.vision", H1 = 36e5, GUN = 100, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 11; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648; Math.random = rnd;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(800); } } }
async function kl(sem, bas, son){ const R = []; let s = bas; while(s < son){ const r = await j(`${BN}/api/v3/klines?symbol=${sem}&interval=1h&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r) if(+m[6] < Date.now()) R.push(m); s = +r[r.length - 1][0] + H1; if(r.length < 1000) break; } return R; }
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "vd-")); let zn = 0;
async function metrik(sym, gun){ const u = `${DV}/data/futures/um/daily/metrics/${sym}/${sym}-metrics-${gun}.zip`; for(let d = 0; d < 3; d++){ try{ const r = await fetch(u); if(r.status === 404) return null; if(!r.ok) throw new Error(r.status); const f = path.join(TMP, `z${zn++}.zip`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); const t = execSync(`unzip -p ${f}`).toString(); fs.unlinkSync(f); return t; }catch(e){ await bekle(500); } } return null; }
function dayBoot(R, B = 800){ const G = {}; for(const x of R) (G[x.g] ||= []).push(x.n); const K = Object.keys(G), M = K.map(k => ort(G[k])); const S = []; for(let b = 0; b < B; b++){ let s = 0; for(let k = 0; k < K.length; k++) s += M[Math.floor(rnd()*K.length)]; S.push(s/K.length); } S.sort((a, b) => a - b); return { m:ort(M), lo:S[Math.floor(B*.025)], hi:S[Math.floor(B*.975)], gun:K.length }; }
const VAD = ["oiD1", "oiD4", "oiD24", "oiEksiFiyat24", "topLS", "topLSd24", "kalabalikLS", "kalabalikLSd24", "takerLS6s", "oiHacimOran"];
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - GUN*864e5;
  const TR = await BOT.binanceTrSet(); const T = await j(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 5e5 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol);
  const gunler = []; for(let t = BAS - 2*864e5; t < SON - 864e5; t += 864e5) gunler.push(new Date(t).toISOString().slice(0, 10));
  // vadeli olan semboller: dunun dosyasi var mi
  const VS = []; await Promise.all(Array.from({ length:16 }, async () => { while(SY.length){ const s = SY.shift(); const m = await metrik(s, gunler[gunler.length - 2]); if(m) VS.push(s); } }));
  console.log(`TR + vadeli: ${VS.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const M = {}; const isler = []; for(const s of VS) for(const g of gunler) isler.push([s, g]); let bitti = 0;
  await Promise.all(Array.from({ length:32 }, async () => { while(isler.length){ const [s, g] = isler.shift(); const t = await metrik(s, g); bitti++; if(!t) continue; const H = (M[s] ||= new Map());
      for(const l of t.split("\n")){ const p = l.split(","); if(!/^\d{4}-/.test(p[0])) continue; const ts = Date.parse(p[0].replace(" ", "T") + "Z"); if(ts % H1 !== 0) continue; H.set(ts, { oi:+p[2], oiv:+p[3], top:+p[5], kal:+p[6], tak:+p[7] }); } } }));
  console.log(`metrik dosyasi ${bitti} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const BT = BOT.bgKl(await kl("BTCUSDT", BAS - 60*864e5, SON)), bix = new Map(BT.t.map((t, i) => [t, i])), S = [];
  await Promise.all(Array.from({ length:6 }, async () => { while(VS.length){ const s = VS.shift(); let K; try{ K = BOT.bgKl(await kl(s, BAS - 9*864e5, SON)); }catch(e){ continue; } const MM = M[s]; if(!MM) continue; const n = K.t.length;
      // taker orani icin 5 dk yok; saat basi degerin 6 saatlik ortalamasi
      for(let i = 199; i + 97 < n; i += 3){ const bi = bix.get(K.t[i]); if(bi == null) continue; const x = BOT.bgOz(K, i, BT, bi); if(!x) continue;
        const a = t => MM.get(t), t = K.t[i] + H1;   // mum kapanisi = sonraki saat basi metrik
        const m0 = a(t), m1 = a(t - H1), m4 = a(t - 4*H1), m24 = a(t - 24*H1); if(!m0 || !m1 || !m4 || !m24 || !(m0.oi > 0)) continue;
        let tk = 0, tn = 0; for(let k = 0; k < 6; k++){ const z = a(t - k*H1); if(z?.tak > 0){ tk += z.tak; tn++; } }
        let qv = 0; for(let k = i - 23; k <= i; k++) qv += K.v[k];
        const v = [m0.oi/m1.oi - 1, m0.oi/m4.oi - 1, m0.oi/m24.oi - 1, (m0.oi/m24.oi - 1) - x[2], m0.top, m24.top > 0 ? m0.top/m24.top - 1 : 0, m0.kal, m24.kal > 0 ? m0.kal/m24.kal - 1 : 0, tn ? tk/tn : 1, Math.log10(Math.max(1, m0.oiv)/Math.max(1, qv))].map(z => isFinite(z) ? Math.max(-5, Math.min(5, z)) : 0);
        const p0 = K.o[i + 1]; let y = 0, net = null; for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= p0*.93){ net = -7.75; break; } if(K.h[k] >= p0*1.07){ net = 6.25; y = 1; break; } } if(net == null) net = (K.c[i + 96]/p0 - 1)*100 - .75;
        S.push({ t:K.t[i], g:new Date(K.t[i] + 3*H1).toISOString().slice(0, 10), b:s, x, v, y, n:net }); } } }));
  S.sort((a, b) => a.t - b.t); console.log(`ornek ${S.length} · ${S[0].g} → ${S[S.length - 1].g} · taban +%7 once %${(ort(S.map(s => s.y))*100).toFixed(1)} net ${f2(ort(S.map(s => s.n)))} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const ilk = S.slice(0, Math.floor(S.length*.6));
  console.log("\n== VADELI OZELLIKLER TEK TEK (ilk %60, 5 dilim: +%7 once % / net) ==");
  VAD.forEach((ad, f) => { const v = ilk.map(s => s.v[f]).sort((a, b) => a - b), e = [.2, .4, .6, .8].map(p => v[Math.floor(v.length*p)]); const B = [[], [], [], [], []]; for(const s of ilk){ let k = 0; while(k < 4 && s.v[f] > e[k]) k++; B[k].push(s); }
    console.log(`  ${ad.padEnd(15)} ${B.map(A => A.length ? (ort(A.map(z => z.y))*100).toFixed(1) + "/" + ort(A.map(z => z.n)).toFixed(2) : "-").join(" | ")}   esikler ${e.map(z => +z.toPrecision(3)).join(", ")}`); });
  // yuruyen pencere: spot ozellikler vs spot + vadeli
  const tA = S[0].t, tZ = S[S.length - 1].t, dil = q => tA + (tZ - tA)*q, SON_ = {};
  for(const [ad, X] of [["SPOT", s => s.x], ["SPOT+VADELI", s => [...s.x, ...s.v]]]){ SON_[ad] = { 1:[], 2:[], 5:[] };
    for(const [q0, q1] of [[.5, .75], [.75, 1.001]]){ const Tr = S.filter(s => s.t < dil(q0) - 4*864e5), Te = S.filter(s => s.t >= dil(q0) && s.t < dil(q1)); const sub = Tr.length > 150000 ? Tr.filter(() => rnd() < 150000/Tr.length) : Tr;
      const Mo = BOT.gbEgit(sub.map(X), sub.map(s => s.y), { T:150, d:3, lr:.06, minY:200 }); const pt = sub.map(s => BOT.gbTahmin(Mo, X(s))).sort((a, b) => a - b); for(const s of Te) s.p = BOT.gbTahmin(Mo, X(s));
      for(const k of [1, 2, 5]){ const e = pt[Math.floor(pt.length*(1 - k/100))]; SON_[ad][k].push(...Te.filter(s => s.p >= e)); }
      if(ad === "SPOT+VADELI") console.log(`  kat ${Te[0].g}: onem ${Mo.onemG.map((v, f) => [[...["m1","m4","m24","m72","m168","hacim2s","hacim24s","oyn24","oyn168","tepeden7","dipten7","konum200","alici6","logHacim","btc4","btc24","btcOrt50","saat","gun","erken","btcGor24","aralik24","islem2s"], ...VAD][f], v]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, v]) => `${a} ${v.toFixed(0)}`).join(", ")}`); }
    console.log(`\n== ${ad} (2 kat, orneklem disi) ==`); for(const k of [1, 2, 5]){ const A = SON_[ad][k]; if(!A.length){ console.log(`  ust %${k}: yok`); continue; } const R = dayBoot(A); console.log(`  ust %${k}: n${A.length} · ${R.gun} gun · +%7 once %${(ort(A.map(s => s.y))*100).toFixed(1)} · net(duz) ${f2(ort(A.map(s => s.n)))} · gun agirlikli ${f2(R.m)} [${f2(R.lo)}, ${f2(R.hi)}]`); } }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })().catch(e => console.log("HATA", e.stack));
