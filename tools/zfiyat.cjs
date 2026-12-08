// Tek coin fiyat karsilastirma: Gate, Binance USDT, Upbit KRW, Bybit, OKX -> TL
const C=(process.env.C||"ZETA").toUpperCase(); const J=async u=>{try{const r=await fetch(u);return r.ok?r.json():null}catch(e){return null}};
(async()=>{const kur=+(await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price;
const g=await J(`https://api.gateio.ws/api/v4/spot/tickers?currency_pair=${C}_USDT`); const b=await J(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${C}USDT`);
const by=await J(`https://api.bybit.com/v5/market/tickers?category=spot&symbol=${C}USDT`); const ok=await J(`https://www.okx.com/api/v5/market/ticker?instId=${C}-USDT`);
const up=await J(`https://api.upbit.com/v1/ticker?markets=KRW-${C}`); const ku=await J(`https://api.upbit.com/v1/ticker?markets=KRW-USDT`);
const p=(ad,v,ch)=>console.log(`${ad.padEnd(8)} ${v?(v*kur).toFixed(3)+" TL ("+(+v).toPrecision(4)+"$)":"yok"} ${ch??""}`);
p("Gate",g?.[0]?.last,"24s "+g?.[0]?.change_percentage+"%"); p("Binance",b?.lastPrice,"24s "+b?.priceChangePercent+"%");
p("Bybit",by?.result?.list?.[0]?.lastPrice,"24s "+(by?.result?.list?.[0]?.price24hPcnt*100||"")+"%"); p("OKX",ok?.data?.[0]?.last);
if(up?.[0]&&ku?.[0]) p("Upbit",up[0].trade_price/ku[0].trade_price,"24s "+(up[0].signed_change_rate*100).toFixed(1)+"% hacim "+(up[0].acc_trade_price_24h/ku[0].trade_price/1e6).toFixed(1)+"M$"); else console.log("Upbit    yok");
})();
