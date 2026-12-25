import pdfplumber,re,json,glob,collections,sys
def segs(page):
    W=page.extract_words(extra_attrs=['fontname','size'],keep_blank_chars=False,use_text_flow=False,x_tolerance=1.5)
    W=[w for w in W if w['bottom']<page.height-38]; W.sort(key=lambda w:(round(w['bottom']),w['x0'])); L=[]
    for w in W:   # linhas por base
        for l in reversed(L[-14:]):
            if abs(l[-1]['bottom']-w['bottom'])<2.2 and abs(l[-1]['size']-w['size'])<2.6: l.append(w); break
        else: L.append([w])
    S=[]
    for l in L:
        l.sort(key=lambda w:w['x0']); cur=[l[0]]
        for w in l[1:]:
            if w['x0']-cur[-1]['x1']>max(9,cur[-1]['size']*1.05): S.append(cur); cur=[w]
            else: cur.append(w)
        S.append(cur)
    out=[]
    for s in S:
        t=' '.join(w['text'] for w in s); b=sum('Bold' in w['fontname'] or 'Black' in w['fontname'] or 'bold' in w['fontname'].lower() for w in s)/len(s); out.append(dict(x0=s[0]['x0'],x1=s[-1]['x1'],top=min(w['top'] for w in s),bot=max(w['bottom'] for w in s),t=t,b=b>.6,sz=round(s[0]['size'],1),page=page.page_number))
    return sorted(out,key=lambda s:(s['top'],s['x0']))
def blocos(S):
    """junta linhas da mesma coluna em parágrafos"""
    B=[]
    for s in S:
        best=None
        for b in B:
            u=b['l'][-1]; gap=s['top']-u['bot']
            if abs(u['x0']-s['x0'])<14 and -2<gap<s['sz']*1.15 and u['b']==s['b'] and abs(u['sz']-s['sz'])<.6 and (best is None or gap<best[0]): best=(gap,b)
        if best: best[1]['l'].append(s)
        else: B.append(dict(l=[s]))
    for b in B:
        l=b['l']; b.update(x0=min(s['x0'] for s in l),x1=max(s['x1'] for s in l),top=l[0]['top'],bot=l[-1]['bot'],b=l[0]['b'],sz=l[0]['sz'],n=len(l),t=re.sub(r'(\w)- (?=[a-z])',r'\1-',' '.join(s['t'] for s in l)))
    return B
def ordem(B):
    """faixas horizontais; dentro de cada faixa, coluna a coluna"""
    B=sorted(B,key=lambda b:b['top']); F=[]
    for b in B:
        if F and b['top']<F[-1]['bot']-1: F[-1]['i'].append(b); F[-1]['bot']=max(F[-1]['bot'],b['bot'])
        else: F.append(dict(i=[b],bot=b['bot']))
    R=[]
    for f in F: R.append(f['i'])
    return R
if __name__=='__main__':
    y=sys.argv[1]
    with pdfplumber.open(f'pdf/{y}_F1_Championship.pdf') as p:
        for pg in p.pages:
            print('=== page',pg.page_number)
            for f in ordem(blocos(segs(pg))):
                print('--',len(f)); [print(f"   [{b['x0']:.0f}-{b['x1']:.0f} {b['top']:.0f} {'B' if b['b'] else ' '} {b['sz']} n{b['n']}] {b['t'][:110]}") for b in f]
