// GECICI: BALINA AKISI testi. Veri: Binance resmi arsivi (data.binance.vision) aggTrades, son 2 tam ay, TR evreninden hacim sirasi 15-70 arasi coinler.
// Saatlik: buyuk islem (>= 10.000 $) agresif net alim (taker alis - taker satis), kucuk islemler ayri. z = son 7 gunluk ayni saatlik serilere gore.
// Sinyal BALINA_AL: buyuk net alim z >= 2 ve saatlik fiyat degisimi -%1..+%2 (fiyat henuz kipirdamadi). BALINA_SAT: z <= -2, fiyat -%2..+%1.
// Sonuc: giris sonraki saatin acilisi; 4 sa, 24 sa getiri; +%7/-%7 (96 sa) net (%0,75). Kontrol: ayni saatte sinyalsiz rastgele coin.
const { execSync } = require("node:child_process"), fs = require("node:fs"), readline = require("node:readline");
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, BN = "https://data-api.binance.vision", H1 = 36e5, BUYUK = 1e4, MAL = .75;
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", bekle = ms => new Promise(r => setTimeout(r, ms));
let tohum = 13; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
const AYLAR = (() => { const d = new Date(); const A = []; for(let k = 3; k >= 2; k--){ const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, 1)); A.push(x.toISOString().slice(0, 7)); } return A; })();
(async () => { const t0 = Date.now();
  const tr = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(), TR = new Set(tr[0].veri.L);
  const tk = await (await fetch(`${BN}/api/v3/ticker/24hr`)).json(), SY = tk.filter(x => x.symbol.endsWith("USDT") && TR.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY)USDT$/.test(x.symbol)).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(15, 70).map(x => x.symbol);
  console.log(`aylar ${AYLAR.join(", ")} · coin ${SY.length}`); fs.mkdirSync("/tmp/ag", { recursive:true });
  const D = {};
  for(const s of SY){ const H = new Map();   // saat -> [o,h,l,c,bAl,bSat,kAl,kSat,adet]
    try{ for(const ay of AYLAR){ const f = `/tmp/ag/${s}-${ay}.zip`; execSync(`curl -sfL -o ${f} https://data.binance.vision/data/spot/monthly/aggTrades/${s}/${s}-aggTrades-${ay}.zip`, { timeout:300000 }); execSync(`unzip -o -q ${f} -d /tmp/ag/`); fs.unlinkSync(f); const csv = `/tmp/ag/${s}-aggTrades-${ay}.csv`;
        const rl = readline.createInterface({ input:fs.createReadStream(csv), crlfDelay:Infinity });
        for await (const sat of rl){ const p = sat.split(","); if(p.length < 7) continue; const fy = +p[1], q = +p[2]; let t = +p[5]; if(!(fy > 0)) continue; if(t > 1e14) t = Math.floor(t/1000); const usd = fy*q, alici = p[6] === "False" || p[6] === "false", sa = Math.floor(t/H1)*H1;
          let r = H.get(sa); if(!r){ r = [fy, fy, fy, fy, 0, 0, 0, 0, 0]; H.set(sa, r); } if(fy > r[1]) r[1] = fy; if(fy < r[2]) r[2] = fy; r[3] = fy; r[8]++;
          if(usd >= BUYUK){ if(alici) r[4] += usd; else r[5] += usd; } else { if(alici) r[6] += usd; else r[7] += usd; } }
        fs.unlinkSync(csv); } }catch(e){ console.log(s, "hata", String(e.message).slice(0, 80)); continue; }
    const T = [...H.keys()].sort((a, b) => a - b); if(T.length < 500) continue; D[s] = { T, ix:new Map(T.map((t, i) => [t, i])), R:T.map(t => H.get(t)) }; process.stdout.write("."); }
  const C = Object.keys(D); console.log(`\nveri ${C.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // ozellikler
  for(const s of C){ const { R } = D[s], n = R.length; D[s].net = R.map(r => r[4] - r[5]); D[s].kn = R.map(r => r[6] - r[7]); D[s].z = new Array(n).fill(null); D[s].zk = new Array(n).fill(null);
    for(let i = 168; i < n; i++){ const W = D[s].net.slice(i - 168, i), m = ort(W), sd = Math.sqrt(ort(W.map(x => (x - m)**2))) || 1; D[s].z[i] = (D[s].net[i] - m)/sd; const Wk = D[s].kn.slice(i - 168, i), mk = ort(Wk), sk = Math.sqrt(ort(Wk.map(x => (x - mk)**2))) || 1; D[s].zk[i] = (D[s].kn[i] - mk)/sk; } }
  const sonuc = (s, i) => { const { R, T } = D[s]; if(i + 97 > R.length || T[i + 96] - T[i] !== 96*H1) return null; const g = R[i + 1][0]; let r77 = null; for(let k = i + 1; k <= i + 96; k++){ const [o, h, l] = R[k]; if(l <= g*.93){ r77 = Math.min(o, g*.93)/g - 1; break; } if(h >= g*1.07){ r77 = Math.max(o, g*1.07)/g - 1; break; } }
    return { r4:R[i + 4][3]/g - 1, r24:R[i + 24][3]/g - 1, r77:(r77 ?? R[i + 96][3]/g - 1) }; };
  const SIG = { AL:[], SAT:[], KAL:[] }, son = {}; const tum = [...new Set(C.flatMap(s => D[s].T))].sort((a, b) => a - b);
  for(const t of tum){ const sin = new Set(), yeni = [];
    for(const s of C){ const i = D[s].ix.get(t); if(i == null || i < 168 || D[s].z[i] == null) continue; const r = D[s].R[i], ch = r[3]/r[0] - 1, z = D[s].z[i], zk = D[s].zk[i];
      let tip = null; if(z >= 2 && ch >= -.01 && ch <= .02) tip = "AL"; else if(z <= -2 && ch >= -.02 && ch <= .01) tip = "SAT"; else if(zk >= 2 && z < 1 && ch >= -.01 && ch <= .02) tip = "KAL";
      if(!tip) continue; sin.add(s); const key = s + tip; if(son[key] && t - son[key] < 24*H1) continue; son[key] = t; const R = sonuc(s, i); if(R) yeni.push({ s, t, tip, gun:new Date(t + 3*H1).toISOString().slice(0, 10), z, R }); }
    for(const x of yeni){ const ad = C.filter(s => !sin.has(s) && D[s].ix.has(t)); for(let d = 0; d < 10 && ad.length; d++){ const s = ad[Math.floor(rnd()*ad.length)], K = sonuc(s, D[s].ix.get(t)); if(K){ x.K = K; break; } } SIG[x.tip].push(x); } }
  const boot = m => { if(m.length < 8) return [NaN, NaN]; const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 4 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((a, b) => a - b); return [B[50], B[1949]]; };
  const rap = (ad, X) => { if(X.length < 20) return console.log(`${ad.padEnd(44)} n${X.length} (az)`); const parca = []; for(const [k, kad, mal] of [["r4", "4sa", 0], ["r24", "24sa", 0], ["r77", "+7/-7 net", MAL]]){ const G = {}, GD = {}; for(const x of X){ const v = x.R[k]*100 - mal; (G[x.gun] = G[x.gun] || []).push(v); if(x.K) (GD[x.gun] = GD[x.gun] || []).push(v - (x.K[k]*100 - mal)); }
      const g = Object.keys(G).sort(), m = g.map(z => ort(G[z])), dm = Object.keys(GD).sort().map(z => ort(GD[z])), h = Math.floor(dm.length/2), ci = boot(dm); parca.push(`${kad} ${f2(ort(m))} fark ${f2(ort(dm))} [${f2(ci[0])},${f2(ci[1])}] (yarilar ${f2(ort(dm.slice(0, h)))}/${f2(ort(dm.slice(h)))})`); }
    console.log(`${ad.padEnd(44)} n${String(X.length).padEnd(5)} ${new Set(X.map(x => x.gun)).size} gun · ${parca.join(" · ")}`); };
  console.log("\n== SONUC (fark = ayni saatte sinyalsiz rastgele coin; gun agirlikli; %95 aralik) ==");
  rap("BALINA_AL: buyuk islem net alim z>=2, fiyat sakin", SIG.AL); rap("  ... z >= 3", SIG.AL.filter(x => x.z >= 3)); rap("BALINA_SAT: buyuk islem net satis z<=-2", SIG.SAT); rap("  ... z <= -3", SIG.SAT.filter(x => x.z <= -3)); rap("KUCUK yatirimci alimi (balina yok)", SIG.KAL);
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
