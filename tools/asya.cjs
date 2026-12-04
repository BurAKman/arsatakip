// ASYA HACIM (5 Ara 2026): Upbit + Bithumb KRW piyasalarinda 24s en cok islem goren coinler, Binance TL paritesi olanlar (Midas adayi) isaretli.
const bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); }catch(e){} await bk(800); } return null; }
(async () => {
  const BT = await J("https://data-api.binance.vision/api/v3/ticker/24hr"), TRY = new Set((BT || []).filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const kur = +((await J("https://api.upbit.com/v1/ticker?markets=KRW-USDT")) || [{}])[0].trade_price || 1400;
  const M = ((await J("https://api.upbit.com/v1/market/all")) || []).filter(m => /^KRW-/.test(m.market)).map(m => m.market), U = [];
  for(let i = 0; i < M.length; i += 80){ const T = await J("https://api.upbit.com/v1/ticker?markets=" + M.slice(i, i + 80).join(",")); (T || []).forEach(t => U.push({ b:t.market.slice(4), v:t.acc_trade_price_24h/kur, ch:t.signed_change_rate*100 })); await bk(150); }
  const BH = await J("https://api.bithumb.com/public/ticker/ALL_KRW"), H = Object.entries(BH?.data || {}).filter(([k, v]) => v && v.acc_trade_value_24H).map(([b, v]) => ({ b, v:+v.acc_trade_value_24H/kur, ch:+v.fluctate_rate_24H }));
  const S = new Map(); for(const x of U) S.set(x.b, { b:x.b, up:x.v, ch:x.ch, bh:0 }); for(const x of H){ const o = S.get(x.b) || { b:x.b, up:0, ch:x.ch, bh:0 }; o.bh = x.v; S.set(x.b, o); }
  const L = [...S.values()].filter(o => !/^(BTC|ETH|USDT|USDC|XRP)$/.test(o.b)).map(o => ({ ...o, top:o.up + o.bh })).sort((a, b) => b.top - a.top);
  console.log(`ASYA 24s HACIM (Upbit+Bithumb, USD) · kur ${kur} · TL paritesi olan = [TL]`);
  L.slice(0, 40).forEach((o, i) => console.log(`${String(i + 1).padStart(2)}. ${o.b.padEnd(8)} ${(o.top/1e6).toFixed(1).padStart(7)}M$ (Upbit ${(o.up/1e6).toFixed(1)} · Bithumb ${(o.bh/1e6).toFixed(1)}) 24s ${o.ch >= 0 ? "+" : ""}${o.ch.toFixed(1)}% ${TRY.has(o.b) ? "[TL]" : ""}`));
})();
