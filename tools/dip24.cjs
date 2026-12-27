// DIP24: listedeki coinlerde "3 gunluk tepeden cok dusmus, dibe yakin, ilk yesil saat" kurali ve 24 saat sonucu (sadece piyasa verisi)
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return await r.json();}catch(e){}await new Promise(r=>setTimeout(r,600));}return[]};
(async()=>{const C=(process.env.C||"").split(","),kur=+process.env.KUR||51.57,top={},sat=[];
await Promise.all(C.map(async(c,i)=>{await new Promise(r=>setTimeout(r,i*60));const k=await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${c}_USDT&interval=1h&limit=999`);if(!Array.isArray(k)||k.length<300)return;
const o=k.map(x=>+x[5]),h=k.map(x=>+x[3]),l=k.map(x=>+x[4]),cl=k.map(x=>+x[2]),n=k.length;
const dus=(i,w)=>{let m=0;for(let j=Math.max(0,i-w);j<=i;j++)m=Math.max(m,h[j]);return(cl[i]/m-1)*100},ust=(i,w)=>{let m=1e18;for(let j=Math.max(0,i-w);j<=i;j++)m=Math.min(m,l[j]);return(cl[i]/m-1)*100};
let R=[];for(let i=80;i<n-25;i++){if(!(dus(i,72)<=-15&&ust(i,72)<=5&&cl[i]>o[i]))continue;let r=null;for(let j=i+1;j<=i+24;j++){if(l[j]<=cl[i]*.95){r=-5;break}if(h[j]>=cl[i]*1.08){r=8;break}}if(r===null)r=(cl[i+24]/cl[i]-1)*100;R.push(r-.4);i+=11;}
const e=n-1;const d3=dus(e,72),d7=dus(e,168),d30=dus(e,720),u3=ust(e,72),u7=ust(e,168);const ort=R.length?R.reduce((a,b)=>a+b)/R.length:0;for(const x of R)(top.x=top.x||[]).push(x);
sat.push({c,f:cl[e]*kur,d3,d7,d30,u3,u7,n:R.length,k:R.filter(x=>x>0).length,h:R.filter(x=>x>7).length,s:R.filter(x=>x<-5).length,ort});}));
const x=top.x||[];console.log(`OLAY HEPSI ${x.length} giris kazanan ${x.filter(a=>a>0).length} hedef8 ${x.filter(a=>a>7).length} stop5 ${x.filter(a=>a<-5).length} ort ${(x.reduce((a,b)=>a+b,0)/x.length).toFixed(2)}`);
for(const s of sat.filter(s=>s.d7<=-12&&s.u7<=8).sort((a,b)=>a.d7-b.d7))console.log(`OLAY ${s.c} ${s.f.toPrecision(4)} TL | tepeden 3g ${s.d3.toFixed(0)} 7g ${s.d7.toFixed(0)} 30g ${s.d30.toFixed(0)} | dipten 3g +${s.u3.toFixed(1)} 7g +${s.u7.toFixed(1)} | gecmis ${s.n} giris ${s.k} karli hedef ${s.h} stop ${s.s} ort ${s.ort.toFixed(1)}`);})();
