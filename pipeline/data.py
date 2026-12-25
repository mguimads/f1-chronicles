import pickle,json,re,os,collections,datetime,unicodedata,sys
D=pickle.load(open('d.pkl','rb')); ES={int(k):v for k,v in json.load(open('essays.json')).items()}
s=open('first-version-data.js').read(); OLD=json.loads(s[s.index('=')+1:].strip().rstrip(';')); SUB={x['year']:x['subtitle'] for x in OLD['seasons']}
FIM={2012:'CLIMAX',2013:'SUPREMACY',2022:'ABSOLUTE ASCENDANCY',2014:'CIVIL WAR',2016:'VINDICATION',2018:"HAMILTON'S SOVEREIGN PEAK",2019:'NEXT-GEN VANGUARD BREAKTHROUGH',2020:'DUAL-AXIS STEERING EPOCH',2021:'YAS MARINA DECIDER',2023:'RECORD-SHATTERING HEGEMONY',2024:'WOKING RENAISSANCE'}   # títulos cortados no ficheiro antigo
SUB.update({y:SUB[y].rstrip()+' '+t for y,t in FIM.items()})
fold=lambda t:''.join(c for c in unicodedata.normalize('NFKD',t.lower()) if c.isalnum())
NAT={'United States of America':'United States'}
C={k:NAT.get(v['name'],v['name']) for k,v in D['countries'].items()}
OUT=sys.argv[1]; os.makedirs(OUT+'/data',exist_ok=True)
dr={};co={}
def di(i): return dr.setdefault(i,len(dr))
def ci(i): return co.setdefault(i,len(co))
P=lambda x:x if isinstance(x,int) else (str(x) if x is not None else '')
num=lambda x:0 if x is None else (int(x) if float(x)==int(float(x)) else round(float(x),2))
races=[];seasons={};careers=collections.defaultdict(lambda:collections.defaultdict(lambda:dict(st=0,w=0,p=0,po=0,fl=0,t=[],pts=0)));team=collections.defaultdict(lambda:collections.defaultdict(lambda:dict(st=0,w=0,p=0,po=0,fl=0,ent=0)))
FULL={}
today=datetime.date(2026,12,25)
for y,S in sorted(D['seasons'].items()):
    rl=[];mx=collections.OrderedDict()
    for r in S['races']:
        res=r['res']
        if not res: print('sem resultado',y,r['slug']); continue
        n=r['round']; g=D['grands-prix'][r['grandPrixId']]; ck=D['circuits'][r['circuitId']]
        win=[x for x in res if x['position']==1]; wd=[]; [wd.append(x['driverId']) for x in win if x['driverId'] not in wd]
        pole=[x['driverId'] for x in r['grid'] if x['position']==1]; qp=[x['driverId'] for x in r['q'] if x.get('position')==1]
        fl=[x['driverId'] for x in r['fl'] if x['position']==1]
        races.append([y,n,g['id'],r['circuitId'],str(r['date']),[di(d) for d in wd],ci(win[0]['constructorId']) if win else -1,[di(d) for d in pole],[di(d) for d in fl]])
        gpos={x['driverId']:x['position'] for x in r['grid']}
        rows=[]; started=set(); poi=collections.Counter()
        for x in res:
            d=x['driverId'];pos=P(x['position']); rows.append([pos,di(d),ci(x['constructorId']),x.get('engineManufacturerId') or '',P(gpos.get(d,x.get('gridPosition'))),x.get('laps'),x.get('time') or x.get('gap') or '',x.get('reasonRetired') or '',num(x.get('points')) if x.get('points') is not None else 0,1 if x.get('sharedCar') else 0,P(x.get('driverNumber'))])
            c=careers[d][y]; t=team[x['constructorId']][y]
            if pos not in('DNQ','DNPQ','DNP','DNS','EX','WD','DNA'):
                if d not in started: started.add(d); c['st']+=1
                t['st']+=1
            if x['constructorId'] not in c['t']: c['t'].append(x['constructorId'])
            m=mx.setdefault(d,{}); 
            if n not in m or (isinstance(pos,int) and not isinstance(m[n],int)) or (isinstance(pos,int) and isinstance(m[n],int) and pos<m[n]): m[n]=pos
        for pp in(1,2,3):
            for d in {x['driverId'] for x in res if x['position']==pp}: careers[d][y]['p']+=1; careers[d][y]['w']+=pp==1
            for k in {(x['constructorId']) for x in res if x['position']==pp}: 
                team[k][y]['p']+=len({x['driverNumber'] for x in res if x['position']==pp and x['constructorId']==k}) or 1; team[k][y]['w']+=pp==1
        for d in pole: careers[d][y]['po']+=1; k=next((x['constructorId'] for x in r['grid'] if x['driverId']==d),None); team[k][y]['po']+=1 if k else 0
        for d in fl: careers[d][y]['fl']+=1
        for k in {x['constructorId'] for x in r['fl'] if x['position']==1}: team[k][y]['fl']+=1
        rl.append(dict(n=n,rows=rows,laps=r.get('laps'),len=r.get('courseLength'),dist=r.get('distance'),off=r.get('officialName'),spr=[[P(x['position']),di(x['driverId']),ci(x['constructorId'])] for x in r['sprint'][:3]]))
    ds=[[P(x['position']),di(x['driverId']),num(x['points'])] for x in S['ds']]; cs=[[P(x['position']),ci(x['constructorId']),x.get('engineManufacturerId') or '',num(x['points'])] for x in (S['cs'] or [])]
    for x in S['ds']: careers[x['driverId']][y].update(pos=P(x['position']),pts=num(x['points']))
    for x in (S['cs'] or []):
        t=team[x['constructorId']][y]; 
        if 'pos' not in t: t.update(pos=P(x['position']),pts=num(x['points']))
    # carro do/a campeão/ã
    ch=S['ds'][0]['driverId']; car=[]
    def anda(e,h):
        k=[q['chassisId'] for q in e.get('chassis') or [] if q.get('chassisId')] or ([e['chassisId']] if e.get('chassisId') else h)
        dd=[q for q in e.get('drivers') or [] if q['driverId']==ch and not q.get('testDriver')]
        if dd or (e.get('driverId')==ch and not e.get('testDriver')):
            for i_ in k:
                nm=D['chassis'].get(i_,{}).get('fullName') or i_
                if nm not in car: car.append(nm)
        for v in e.values():
            if isinstance(v,list):
                for q in v:
                    if isinstance(q,dict): anda(q,k)
    for e in S['ent'] or []: anda(e,[])
    if y==1956: car=['Lancia-Ferrari D50']   # a F1DB indica o 555; ver «About»
    seasons[y]=dict(ds=ds,cs=cs,car=car,sub=SUB.get(y,''),mx=[[di(d),[m.get(r['n'],'') for r in rl]] for d,m in mx.items()]); FULL[y]=rl
# pontos por ronda (classificação oficial depois de cada corrida)
import yaml
R=__import__('os').environ.get('F1DB','f1db')+'/src/data/'
for y in seasons:
    top=[x[1] for x in seasons[y]['ds'][:8]]; inv={v:k for k,v in dr.items()}; pr={t:[] for t in top}
    for r in D['seasons'][y]['races']:
        f=R+f"seasons/{y}/races/{r['slug']}/driver-standings.yml"
        st={x['driverId']:num(x['points']) for x in (yaml.load(open(f),yaml.CSafeLoader) or [])} if os.path.exists(f) else {}
        for t in top: pr[t].append(st.get(inv[t], pr[t][-1] if pr[t] else 0))
    FULL[y]=dict(r=FULL[y],prog=[[t,pr[t]] for t in top])
# ensaios
PROP={}
for v in D['drivers'].values():
    for w in (v['name']+' '+v['lastName']).split(): PROP[fold(w)]=w
for k in('constructors','circuits','grands-prix','countries'):
    for v in D[k].values():
        for w in re.findall(r"[\w'’-]+",v['name']+' '+(v.get('placeName') or '')): 
            if w[0].isupper(): PROP.setdefault(fold(w),w)
for w in 'January February March April May June July August September October November December Formula One World Championship European British Italian French German Belgian Dutch American Brazilian Australian Japanese Argentine Mexican Canadian Monaco Austrian Swiss Spanish Portuguese Swedish African Constructors Drivers Christmas Michelin Bridgestone Pirelli Goodyear Firestone Cosworth Climax Newey Chapman Ecclestone Balestre Mosley Masi Horner Wolff Todt Brawn Williams Ferrari Enzo Colin Grand Prix'.split(): PROP[fold(w)]=w
for w in 'shadow great deaths final first last silver iron super new old master miller parish north price best bright golden dark simple sharp baker cook fisher fry mass pace rob van von de la le el di da san grande dawn age crown peace war angel star sun ice early grand prix to in on at for with by from no one two all red bull racing point force power wing best good young art will may lap track road street park day king ireland rose moss hill wind long black brown gold green white hand winner major race war lead head stop force hunt field price salt bell storm peak'.split(): PROP.pop(w,None)
for w in 'Moss Hill Hunt'.split(): PROP[w.lower()]=w
PROP['prix']='Prix'; PROP['grand']='Grand'; PROP['era']='era'; PROP['interlagos']='Interlagos'; PROP['woking']='Woking'
SIG={'FIA','FISA','FOCA','DFV','BRM','KERS','DRS','GP','US','USA','UK','BMW','TAG','CSI','GPDA','ERS','MGU','FW','MP4','RB','DNF','AMG','F1','II','III','IV','BAR','ATS','GPMA','FOTA','DAS'}
def caixa(t):
    if sum(c.isupper() for c in t)<.6*sum(c.isalpha() for c in t): return t
    o=[]
    for i,w in enumerate(re.findall(r"[\w'’.]+|[^\w'’.]+",t)):
        k=w.strip("'’.")
        if not k or not k[0].isalnum(): o.append(w); continue
        if k in SIG or any(c.isdigit() for c in k): o.append(w); continue
        base=re.sub(r"['’]S$",'',w); suf=w[len(base):].lower(); f=fold(base)
        o.append((PROP[f] if f in PROP and len(f)>2 else base.lower())+suf)
    r=''.join(o).replace('red bull','Red Bull').replace('marlboro','Marlboro').replace('Driver','driver').replace('silver Arrows','Silver Arrows'); r=re.sub(r'(^|[:—–] ?|\. )([a-zà-ÿ])',lambda m:m[1]+m[2].upper(),r); return r
for y in seasons: seasons[y]['sub']=caixa(seasons[y]['sub'])
def limpar(y):
    LL=[x for x in ES.get(y,[]) if x[0]!='c' or any(len(q['p'])>60 for q in x[1])]
    E=[]; notes={}; cur=None; first=next((i for i,x in enumerate(LL) if x[0]=='p'),0); L=LL
    rs=D['seasons'][y]['races']
    usados=set()
    for i,x in enumerate(L):
        if i in usados: continue
        if x[0]=='h':
            t=re.sub(r'^[n●■•▪►◆l] (?=[A-Z])','',x[1]).strip()
            if i<first-1: continue
            if i==first-1 and len(t.split())<3: continue
            m=re.match(r'(?:ROUND|RD\.?|R)\s*(\d+)\b',t,re.I)
            if m and int(m[1])<=len(rs): cur=int(m[1]); notes.setdefault(cur,[t]); continue
            m=re.search(r'ROUNDS?\s*(\d+)\s*[–—-]\s*(\d+)',t,re.I)
            if m:
                k=i+1; ps=[]
                while k<len(L) and L[k][0]=='p': ps.append(L[k][1]); k+=1
                if len(ps)==int(m[2])-int(m[1])+1:
                    for q,tx in enumerate(ps): notes[int(m[1])+q]=[t,tx]
                    usados.update(range(i,k)); continue
            cur=None; E.append(['h',caixa(t)])
        elif x[0]=='p':
            if cur: notes[cur].append(x[1])
            else: E.append(['p',x[1]])
        else:
            c=[[q['h'],q.get('s',''),q['p']] for q in x[1] if len(q['p'])>60]
            if c: cur=None; E.append(['c',c])
    # cabeçalhos sem texto a seguir
    F=[x for i,x in enumerate(E) if x[0]!='h' or (i+1<len(E) and E[i+1][0]!='h')]
    return F,{k:v[1:] for k,v in notes.items() if len(v)>1}
for y in seasons:
    e,n=limpar(y); FULL[y]['essay']=e; FULL[y]['notes']=n
    open(f'{OUT}/data/{y}.js','w',encoding='utf-8').write(f'F1.full[{y}]='+json.dumps(FULL[y],ensure_ascii=False,separators=(',',':'))+';\n')
inv=sorted(dr,key=dr.get); drivers=[[i,D['drivers'][i]['name'],C[D['drivers'][i]['nationalityCountryId']],str(D['drivers'][i]['dateOfBirth'] or ''),str(D['drivers'][i]['dateOfDeath'] or ''),D['drivers'][i]['lastName'],[[y,c.get('pos',''),c['pts'],c['st'],c['w'],c['p'],c['po'],c['fl'],[ci(t) for t in c['t']]] for y,c in sorted(careers[i].items())]] for i in inv]
inc=sorted(co,key=co.get); teams=[[i,D['constructors'][i]['name'],C[D['constructors'][i]['countryId']],[[y,c.get('pos',''),c.get('pts',0),c['w'],c['p'],c['po'],c['fl']] for y,c in sorted(team[i].items())]] for i in inc]
used={r[3] for r in races}; ug={r[2] for r in races}
core=dict(updated='2026-12-14',drivers=drivers,teams=teams,circuits={k:[D['circuits'][k]['name'],D['circuits'][k]['placeName'],C[D['circuits'][k]['countryId']],D['circuits'][k]['type'],D['circuits'][k].get('fullName')] for k in sorted(used)},gps={k:[D['grands-prix'][k]['name'],D['grands-prix'][k]['fullName'],D['grands-prix'][k].get('abbreviation') or k[:3].upper()] for k in sorted(ug)},engines={k:v['name'] for k,v in D['engine-manufacturers'].items()},races=races,seasons=seasons,eras=OLD['eras']+[dict(name='New Rules Again',label='2026',start=2026,end=2026,desc='New chassis and engine rules arrive together: active aerodynamics, a near-even split between combustion and electric power, and two new names on the grid, Audi and Cadillac.')],back=sorted([[P(next((x['position'] for x in r['grid'] if x['driverId']==w['driverId']),None)),y,r['round'],di(w['driverId'])] for y,S in D['seasons'].items() for r in S['races'] for w in r['res'] if w['position']==1 and isinstance(next((x['position'] for x in r['grid'] if x['driverId']==w['driverId']),None),int)],reverse=True)[:12])
open(OUT+'/data/core.js','w',encoding='utf-8').write('window.F1='+json.dumps(core,ensure_ascii=False,separators=(',',':'))+';F1.full={};\n')
print(len(races),len(drivers),len(teams),os.path.getsize(OUT+'/data/core.js')//1024,'KB core',sum(os.path.getsize(f'{OUT}/data/{y}.js') for y in seasons)//1024,'KB seasons')
tot=lambda k:sorted(((sum(r[k] for r in d[6]),d[1]) for d in drivers),reverse=True)[:6]
print('wins',tot(4));print('pod',tot(5));print('poles',tot(6));print('fl',tot(7));print('starts',tot(3)); T=collections.Counter(drivers[s['ds'][0][1]][1] for s in seasons.values()); print(T.most_common(6)); print('2026',[(drivers[a[1]][1],a[2]) for a in seasons[2026]['ds'][:4]],[(teams[a[1]][1],a[3]) for a in seasons[2026]['cs'][:3]],seasons[2026]['car'])
print('teams',sorted(((sum(r[3] for r in t[3]),t[1]) for t in teams),reverse=True)[:6]); print({y:len(FULL[y]['notes']) for y in list(seasons)[::5]}); print(collections.Counter(len(r[7]) for r in races),[ (r[0],r[2]) for r in races if not r[7]][:5])
print(races[0],FULL[1950]['r'][0]['rows'][:2])
