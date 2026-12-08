// LISTELEME TAKIBI (9 Ara 2026): Upbit / Binance / Bithumb / Coinbase'deki yeni listeleme sinyallerini tek seferde basar.
// Yerel dongu (liste-dongu.sh) ciktilari bir onceki turla karsilastirip YENI satirlari alarm olarak verir.
// Satir formati: "<KAYNAK>|<anahtar>|<aciklama>" — anahtar degismedikce ayni satir tekrar alarm olmaz.
//   UPBIT-PAZAR   : Upbit'te yeni acilan KRW/USDT/BTC pazari (api.upbit.com market/all farki)
//   UPBIT-DUYURU  : Upbit islem duyurulari (yeni listeleme, "거래지원" = islem destegi)
//   BINANCE-PAZAR : Binance spot'ta yeni TRADING sembol (exchangeInfo farki)
//   BINANCE-DUYURU: Binance "New Cryptocurrency Listing" katalogu (48) basliklari
//   BITHUMB-PAZAR : Bithumb KRW pazarlari
//   COINBASE-PAZAR: Coinbase Exchange urunleri
// Her satira "MIDAS:var/yok" eklenir (Midas TL listesi av-cekirdek.midasVar ile).
const AV = require("../bot/av-cekirdek.js");
const J = async (u, h = {}) => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u, { headers:{ "user-agent":"Mozilla/5.0", accept:"application/json", ...h } }); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 600)); } return null; };
const midas = b => { try{ return AV.midasVar(b) ? "MIDAS:var" : "MIDAS:yok"; }catch(e){ return "MIDAS:?"; } };
const out = [], hata = [];
const bas = (k, a, s, coin) => out.push(`${k}|${a}|${s}${coin ? " · " + midas(coin) : ""}`);
(async () => {
  // Upbit pazarlari
  const UM = await J("https://api.upbit.com/v1/market/all?isDetails=true");
  if(Array.isArray(UM)) UM.forEach(m => { const [q, b] = m.market.split("-"); bas("UPBIT-PAZAR", m.market, `${b} Upbit ${q} pazari (${m.english_name})${m.market_event?.warning ? " UYARI" : ""}`, b); });
  else hata.push("upbit-pazar");
  // Upbit duyurulari (islem kategorisi)
  const UD = await J("https://api-manager.upbit.com/api/v1/announcements?os=web&page=1&per_page=20&category=trade");
  let ul = UD?.data?.notices || UD?.data?.list || [];
  if(!ul.length){ const U2 = await J("https://api-manager.upbit.com/api/v1/notices?page=1&per_page=20&thread_name=general"); ul = U2?.data?.list || []; }
  if(ul.length) ul.forEach(n => bas("UPBIT-DUYURU", String(n.id), `${(n.listed_at || n.created_at || "").slice(0, 16)} ${n.title}`));
  else hata.push("upbit-duyuru");
  // Binance spot sembolleri
  const BX = await J("https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT");
  if(BX?.symbols) BX.symbols.filter(s => s.status === "TRADING" && /^(USDT|TRY|USDC|FDUSD)$/.test(s.quoteAsset)).forEach(s => bas("BINANCE-PAZAR", s.symbol, `${s.baseAsset} Binance ${s.quoteAsset} pazari`, s.baseAsset));
  else hata.push("binance-pazar");
  // Binance listeleme duyurulari
  const BD = await J("https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&catalogId=48&pageNo=1&pageSize=15");
  const bl = BD?.data?.catalogs?.[0]?.articles || [];
  if(bl.length) bl.forEach(a => bas("BINANCE-DUYURU", a.code || String(a.id), `${new Date(a.releaseDate).toISOString().slice(0, 16)} ${a.title}`));
  else hata.push("binance-duyuru");
  // Bithumb KRW
  const BT = await J("https://api.bithumb.com/v1/market/all");
  if(Array.isArray(BT)) BT.forEach(m => { const [q, b] = m.market.split("-"); bas("BITHUMB-PAZAR", m.market, `${b} Bithumb ${q} pazari`, b); });
  else hata.push("bithumb-pazar");
  // Coinbase
  const CB = await J("https://api.exchange.coinbase.com/products");
  if(Array.isArray(CB)) CB.filter(p => p.status === "online" && /^(USD|USDC)$/.test(p.quote_currency)).forEach(p => bas("COINBASE-PAZAR", p.id, `${p.base_currency} Coinbase ${p.quote_currency} pazari`, p.base_currency));
  else hata.push("coinbase-pazar");
  console.log("LISTE-BASLA");
  out.forEach(l => console.log(l));
  console.log(`LISTE-BITTI ${out.length} satir${hata.length ? " · ULASILAMAYAN " + hata.join(",") : ""}`);
})().catch(e => console.log("HATA", e.stack));
