# Binance herkese acik arsivinden saatlik vadeli veri (fiyat + acik pozisyon + hesap orani) -> out/vadeli.csv
import os,io,sys,zipfile,csv,datetime as D,urllib.request,concurrent.futures as cf,time,re
bas,son=[D.date.fromisoformat(x) for x in sys.argv[1].split('_')]; L=[c for c in sys.argv[2].split(',') if c]; U='https://data.binance.vision/data/futures/um'
def al(u):
    for i in range(4):
        try:
            with urllib.request.urlopen(u,timeout=20) as r: z=zipfile.ZipFile(io.BytesIO(r.read())); return z.read(z.namelist()[0]).decode().splitlines()
        except urllib.error.HTTPError as e:
            if e.code==404: return None
        except Exception: pass
        time.sleep(.5*(i+1))
    return None
aylar=sorted({(bas+D.timedelta(d)).strftime('%Y-%m') for d in range((son-bas).days+1)}); gunler=[(bas+D.timedelta(d)).isoformat() for d in range((son-bas).days+1)]
def kl(a):
    s,m=a; r=al(f'{U}/monthly/klines/{s}/1h/{s}-1h-{m}.zip'); o={}
    for x in r or []:
        p=x.split(',')
        if p[0].isdigit(): o[int(p[0])//1000]=(p[1],p[2],p[3],p[4],round(float(p[7])))
    return s,o
def me(a):
    s,g=a; r=al(f'{U}/daily/metrics/{s}/{s}-metrics-{g}.zip'); o={}
    if not r: return s,o
    h=r[0].split(',')
    for x in r[1:]:
        p=dict(zip(h,x.split(',')))
        t=int(D.datetime.strptime(p['create_time'],'%Y-%m-%d %H:%M:%S').replace(tzinfo=D.timezone.utc).timestamp())
        if t%3600==0: o[t]=tuple(p.get(k,'') for k in('sum_open_interest','sum_open_interest_value','count_long_short_ratio','sum_taker_long_short_vol_ratio','count_toptrader_long_short_ratio','sum_toptrader_long_short_ratio'))
    return s,o
def fu(a):
    s,m=a; r=al(f'{U}/monthly/fundingRate/{s}/{s}-fundingRate-{m}.zip'); o=[]
    for x in r or []:
        p=x.split(',')
        if p[0].isdigit(): o.append((int(p[0])//1000,p[2]))
    return s,o
K,M,F={},{},{}
with cf.ThreadPoolExecutor(64) as ex:
    for s,o in ex.map(kl,[(c+'USDT',m) for c in L+['1000'+x for x in L] for m in aylar]): K.setdefault(s,{}).update(o)
    var=[s for s in K if len(K[s])>500]; print('OLAY fiyat olan',len(var),flush=True)
    for s,o in ex.map(me,[(s,g) for s in var for g in gunler]): M.setdefault(s,{}).update(o)
    for s,o in ex.map(fu,[(s,m) for s in var for m in aylar]): F.setdefault(s,[]).extend(o)
os.makedirs('out',exist_ok=True); n=q=0
with open('out/vadeli.csv','w') as w:
    w.write('c,t,o,h,l,cl,v,oi,oiu,sl,ll,lsr,tk,ta,ts,f\n')
    for s in var:
        f=sorted(F.get(s,[])); j=0; cur=''; ad=re.sub('^1000','',s[:-4])
        for t in sorted(K[s]):
            while j<len(f) and f[j][0]<=t: cur=f[j][1]; j+=1
            k=K[s][t]; m=M[s].get(t)  # oran mumun ACILIS anindaki deger: gelecege bakmaz
            n+=1; q+=m is not None; m=m or ('',)*6
            w.write(f'{ad},{t},{k[0]},{k[1]},{k[2]},{k[3]},{k[4]},{m[0]},{m[1]},,,{m[2]},{m[3]},{m[4]},{m[5]},{cur}\n')
print('OLAY',len(var),'coin',n,'satir, oran dolu',round(q/max(n,1),3))
