import yaml,os,glob,json,pickle,re
R=__import__('os').environ.get('F1DB','f1db')+'/src/data/'; L=yaml.CSafeLoader
Y=lambda p:yaml.load(open(R+p,encoding='utf-8'),L) if os.path.exists(R+p) else None
ids=lambda k:{os.path.basename(f)[:-4]:yaml.load(open(f,encoding='utf-8'),L) for f in glob.glob(R+k+'/*.yml')}
def build():
    D={k:ids(k) for k in('drivers','constructors','circuits','grands-prix','countries','engine-manufacturers','chassis','engines')}; D['seasons']={}
    for y in range(1950,2027):
        s=f'seasons/{y}/'; r=[]
        for d in sorted(os.listdir(R+s+'races')): 
            p=s+'races/'+d+'/'; r.append(dict(Y(p+'race.yml'),slug=d,res=Y(p+'race-results.yml') or [],grid=Y(p+'starting-grid-positions.yml') or [],fl=Y(p+'fastest-laps.yml') or [],q=Y(p+'qualifying-results.yml') or [],sprint=Y(p+'sprint-race-results.yml') or []))
        D['seasons'][y]=dict(ds=Y(s+'driver-standings.yml'),cs=Y(s+'constructor-standings.yml'),ent=Y(s+'entrants.yml'),races=r)
    return D
if __name__=='__main__': pickle.dump(build(),open('d.pkl','wb'))
