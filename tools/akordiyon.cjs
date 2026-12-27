// AKORDIYON: esit agirlikli sepet + yeniden dengeleme (yukselenden kirp, dusene ekle), nakit payli/paysiz, BTC filtreli. Gate 4 saatlik ~365 gun, yalniz piyasa verisi
const J=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(u);if(r.ok)return await r.json();}catch(e){}await new Promise(r=>setTimeout(r,700*(i+1)));}return[]};
(async()=>{const G={BUYUK:"BTC,ETH,SOL,XRP,LINK,ADA,AVAX,DOGE,LTC,TRX",ORTA:"TAO,NEAR,SUI,HYPE,UNI,AAVE,ENA,ONDO,WLD,RENDER",OYNAK:"STRK,PEPE,PUMP,FET,ARB,HBAR,INJ,PENGU,VIRTUAL,TRUMP",KARMA:"BTC,ETH,SOL,TAO,HYPE,NEAR,STRK,LINK,DOGE,UNI"};
const hep=[...new Set(Object.values(G).join(",").split(","))],S=4*3600,N=365*6,son=Math.floor(Date.now()/1e3/S)*S,bas=son-N*S,D={};let k=0;
const is=async()=>{while(k<hep.length){const c=hep[k++],a=new Array(N+1).fill(null);for(let i=0;i<3;i++){const to=son-i*900*S;if(to<bas)break;const r=await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${c}_USDT&interval=4h&from=${Math.max(bas,to-899*S)}&to=${to}`);if(Array.isArray(r))for(const x of r){const q=Math.round((+x[0]-bas)/S);if(q>=0&&q<=N)a[q]=+x[2];}}for(let i=1;i<=N;i++)if(a[i]===null)a[i]=a[i-1];D[c]=a;}};await Promise.all([1,2,3,4,5].map(is));
const B=D.BTC,MA=B.map((_,i)=>{if(i<120)return null;let s=0;for(let j=i-119;j<=i;j++)s+=B[j];return s/120;});
const T=(gr,b0,o)=>{const L=G[gr].split(",").filter(c=>D[c][b0]),n=L.length;let nak=10000,P={},dep=10000,en=0,isl=0,kom=0,ic=false;const al=(c,t,i)=>{if(Math.abs(t)<30)return;P[c]=(P[c]||0)+(t>0?t*.9985:t)/D[c][i];nak-=t>0?t:t*.9985;kom+=Math.abs(t)*.0015;isl++;},deg=i=>nak+L.reduce((s,c)=>s+(P[c]||0)*D[c][i],0);
for(let i=b0;i<=N;i++){const v=deg(i),iyi=!o.fil||(MA[i]&&B[i]>MA[i]);dep=Math.max(dep,v);en=Math.min(en,v/dep-1);
if(o.fil&&!iyi&&ic&&(i-b0)%6===0){for(const c of L)if(P[c]){al(c,-P[c]*D[c][i],i);P[c]=0;}ic=false;continue;}
if(!iyi)continue;const h=v*(1-o.nakit)/n;if(!ic){if((i-b0)%6===0||i===b0){for(const c of L)al(c,h-(P[c]||0)*D[c][i],i);ic=true;}continue;}
if(o.per&&(i-b0)%o.per===0)for(const c of L)al(c,h-P[c]*D[c][i],i);
if(o.esik)for(const c of L){const m=P[c]*D[c][i];if(Math.abs(m/h-1)>=o.esik)al(c,h-m,i);}}
const v=deg(N);return`%${((v/1e4-1)*100).toFixed(0)} (dusus ${(en*100).toFixed(0)}, ${isl} islem)`;};
const O={"al-tut":{nakit:0},"haftalik denge":{nakit:0,per:42},"gunluk denge":{nakit:0,per:6},"%15 oynayinca":{nakit:0,esik:.15},"%30 oynayinca":{nakit:0,esik:.30},"yari nakit al-tut":{nakit:.5},"yari nakit + %15":{nakit:.5,esik:.15},"yari nakit + haftalik":{nakit:.5,per:42},"BTC filtre":{nakit:0,fil:1},"BTC filtre + %15":{nakit:0,fil:1,esik:.15}};
for(const[don,b0]of[["365g",120],["180g",N-1080],["90g",N-540],["30g",N-180]])for(const g in G)console.log(`OLAY ${don} ${g}: `+Object.entries(O).map(([a,o])=>a+" "+T(g,b0,o)).join(" | "));
console.log("OLAY BTC simdi ortalamanin "+(B[N]>MA[N]?"USTUNDE":"ALTINDA")+" %"+((B[N]/MA[N]-1)*100).toFixed(1));})();
