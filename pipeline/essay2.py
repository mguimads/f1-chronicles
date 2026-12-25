from essay import *
import pdfplumber
def juntar(S):
    """texto justificado: volta a unir pedaços da mesma linha quando a linha vizinha atravessa a falha"""
    mud=True
    while mud:
        mud=False; S.sort(key=lambda s:(round(s['bot']),s['x0']))
        for i in range(len(S)-1):
            a,b=S[i],S[i+1]
            if abs(a['bot']-b['bot'])>2.2 or a['b']!=b['b'] or abs(a['sz']-b['sz'])>.6: continue
            for c in S:
                if c is a or c is b or c['b']!=a['b'] or abs(c['sz']-a['sz'])>.6: continue
                d=min(abs(c['top']-a['bot']),abs(a['top']-c['bot']))
                if d<a['sz']*1.3 and c['x0']<=a['x1']-2 and c['x1']>=b['x0']+2 and abs(c['x0']-a['x0'])<14:
                    S[i]=dict(a,x1=b['x1'],t=a['t']+' '+b['t'],top=min(a['top'],b['top']),bot=max(a['bot'],b['bot'])); del S[i+1]; mud=True; break
            if mud: break
    return sorted(S,key=lambda s:(s['top'],s['x0']))
SKIP=re.compile(r'STANDING|CLASSIFICATION|CONSTRUCTORS.? CHAMPIONSHIP SUMMARY|CONSTRUCTOR.*(TABLE|SUMMARY)|FINAL.*TABLE|POINTS TABLE',re.I)
def ler(y):
    out=[];skip=False;start=False;pend=None
    with pdfplumber.open(f'pdf/{y}_F1_Championship.pdf') as p:
        for pg in p.pages:
            for f in ordem(blocos(juntar(segs(pg)))):
                f=sorted(f,key=lambda b:b['x0']); paras=[b for b in f if b['n']>=2 and not b['b'] and len(b['t'])>90]
                if len(f)==1:
                    b=f[0]
                    if b['b'] and len(b['t'])<150:
                        if pg.page_number==1 and (b['sz']>=20 or b['top']<pg.height*.16 and not start and b['sz']>=8.9 and b['top']<118): continue
                        start=True; skip=bool(SKIP.search(b['t'])); 
                        if not skip: out.append(['h',b['t'],b['sz']])
                        pend=None; continue
                    if not start or skip: 
                        if len(b['t'])>160 and start: skip=False
                        else: continue
                    if len(b['t'])>70: out.append(['p',b['t']])
                    continue
                if not start: continue
                # várias colunas
                if all(b['b'] or b['n']==1 for b in f) and not paras:
                    heads=[b for b in f if b['b']]
                    if heads and len(heads)==len(f) and not skip: pend=[dict(x=b['x0'],h=b['t'],p='') for b in f]; out.append(['c',pend])
                    elif pend and not any(b['b'] for b in f): [min(pend,key=lambda c:abs(c['x']-b['x0'])).__setitem__('s',b['t']) for b in f]
                    continue
                if pend and paras:
                    for b in f:
                        c=min(pend,key=lambda c:abs(c['x']-b['x0'])); 
                        if b['b'] and c['p']=='' : c['h']+=' '+b['t']
                        elif not b['b']: c['p']+=(' ' if c['p'] else '')+b['t']
                elif paras: 
                    for b in paras: out.append(['p',b['t']])
    return out
if __name__=='__main__':
    R={}; 
    for y in range(1950,2026): R[y]=ler(y)
    json.dump(R,open('essays.json','w'),ensure_ascii=False)
    for y,r in R.items():
        k=collections.Counter(x[0] for x in r); w=sum(len(x[1].split()) for x in r if x[0]!='c')+sum(len(c['p'].split()) for x in r if x[0]=='c' for c in x[1]); raw=0
        with pdfplumber.open(f'pdf/{y}_F1_Championship.pdf') as p: raw=sum(len((g.extract_text() or '').split()) for g in p.pages)
        empt=sum(1 for x in r if x[0]=='c' for c in x[1] if not c['p'])
        print(y,dict(k),w,raw,f'{w/raw:.0%}','EMPTY%d'%empt if empt else '')
