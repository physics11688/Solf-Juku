# 旋律に付ける和音のモデル 1：民謡など（ABCの旋律＋和音名）を読み、学習用と検証用に分ける
# データ：https://huggingface.co/datasets/sander-wood/irishman の train.json と validation.json（data/val.json）を data/ に置く
# 手順：python folk.py; python pop.py; python train.py 1000 128 5 m.pt; python export.py ../../js/chordnet.js m.pt（PyTorch、NumPy、mido が必要）
import json,re,sys,collections,pickle
from fractions import Fraction as F
from multiprocessing import Pool
MODE={'':0,'maj':0,'ion':0,'m':-3,'min':-3,'aeo':-3,'dor':-2,'mix':-1,'phr':-4,'lyd':1,'loc':-5}
ST='CDEFGAB';SEMI=[0,2,4,5,7,9,11];FIF={'F':-1,'C':0,'G':1,'D':2,'A':3,'E':4,'B':5}
def keyf(k):
    k=k.strip()
    if k.lower()=='none' or not k:return 0
    m=re.match(r'([A-G])([#b]?)\s*([A-Za-z]*)$',k.split(' clef')[0].strip())
    if not m:return None
    q=m[3].lower()[:3]
    if q not in MODE:return None
    f=FIF[m[1]]+{'#':7,'b':-7,'':0}[m[2]]+MODE[q]
    return f if -7<=f<=7 else None
TOK=re.compile(r'"([^"]*)"|(!.*?!)|(\{[^}]*\})|(\[[A-Za-z]:[^\]]*\])|(:*\|[\]:|]*\s*(?:\[?\d[\d,]*)?|::|\[\||\[\d[\d,]*)|\((\d)(?::(\d?))?(?::(\d?))?|(\[)|(\])|([_=^]*)([A-Ga-gzxZ])([,\']*)(\d*)(/*)(\d*)|([<>]+)|(-)|(.)',re.S)
CH=re.compile(r'^([A-G])([#b]?)(m(?!aj)|min|dim|o|°)?(.*?)(?:/([A-G][#b]?))?$')
def pcn(s):return (SEMI[ST.index(s[0])]+(s[1:]=='#')-(s[1:]=='b'))%12
def parse(t):
    r=one(t);return [r] if r else []
def split(t):
    # 本文の途中にある K: L: M: のところで切り、見出しを付けなおす
    hd={};parts=[];cur=[];body=False
    def flush():
        nonlocal cur
        if cur and 'K' in hd:parts.append('L:%s\nM:%s\nK:%s\n'%(hd.get('L','1/8'),hd.get('M','4/4'),hd['K'])+'\n'.join(cur))
        cur=[]
    for ln in t.split('\n'):
        if re.match(r'^[A-Za-z]:',ln) and ln[1]==':':
            k,v=ln[0],ln[2:].strip()
            if k=='V' and v[:1]!='1':return []
            if k in 'KLM':
                if v!=hd.get(k):flush();hd[k]=v
            continue
        for i,x in enumerate(re.split(r'\[([KLM]:[^\]]*)\]',ln)):
            if i%2:
                if x[2:].strip()!=hd.get(x[0]):flush();hd[x[0]]=x[2:].strip()
            elif x.strip():cur.append(x)
    flush();return [r for p in parts for r in parse(p)]
def one(t):
    L=F(1,8);M=None;f=None;body=[]
    for ln in t.split('\n'):
        if re.match(r'^[A-Za-z]:',ln):
            k,v=ln[0],ln[2:].strip()
            if body:
                if k in 'KMLV':return None
                continue
            if k=='L':
                try:L=F(v)
                except:return None
            elif k=='M':
                v={'C':'4/4','C|':'2/2'}.get(v,v)
                if not re.match(r'^\d+/\d+$',v):return None
                M=F(v);Mt=v
            elif k=='K':f=keyf(v)
            elif k=='V' and v[:1]!='1':return None
        elif ln.strip() and ln[0]!='%':body.append(ln)
    if f is None or M is None:return None
    sharp={}
    for i in range(abs(f)):sharp['FCGDAEB'[i] if f>0 else 'BEADGCF'[i]]=1 if f>0 else -1
    notes=[];chords=[];bars=[F(0)];now=F(0);acc={};tup=None;br=None;tie=False;grp=None
    for m in TOK.finditer(' '.join(body)):
        g=m.groups()
        if g[0] is not None:
            c=CH.match(g[0].strip())
            if c and re.match(r'^(7|maj7|M7|6|9|sus4?|sus2|add9|aug|\+|5|11|13|69|7sus4|)$',c[4]):
                q='d' if c[3] in('dim','o','°') else 'm' if c[3] else 'M';sev=c[4] in('7','9','11','13','7sus4')
                chords.append((now,pcn(c[1]+c[2]),q+('7' if sev and q!='d' else ''),pcn(c[5]) if c[5] else None))
        elif g[3]:
            if g[3][1] in 'KMLV':return None
        elif g[4]:
            if '|' in g[4] or ':' in g[4]:
                if now>bars[-1]:bars.append(now)
                acc={}
        elif g[5]:
            p=int(g[5]);q=int(g[6]) if g[6] else {2:3,3:2,4:3,6:2,8:3}.get(p,2);r=int(g[7]) if g[7] else p;tup=[F(q,p),r]
        elif g[8]:grp=len(notes),now
        elif g[9]:
            if grp:now=grp[1]+(notes[grp[0]][1] if len(notes)>grp[0] else 0);notes[grp[0]:]=[max(notes[grp[0]:],key=lambda n:n[2])] if len(notes)>grp[0] else [];grp=None
        elif g[11]:
            n=g[11];d=L*(int(g[13]) if g[13] else 1)
            if g[14]:d/=int(g[15]) if g[15] else 2**len(g[14])
            elif g[15]:return None
            if n=='Z':d=M*(int(g[13]) if g[13] else 1)
            if tup and not (grp and len(notes)>grp[0]):
                d*=tup[0];tup[1]-=1
            elif tup:d*=tup[0]
            if tup and tup[1]<=0 and not grp:tup=None
            if br:d*=br;br=None
            if n in 'zxZ':now+=d if not grp else 0;tie=False;continue
            o=n.upper();oc=(12 if n.islower() else 0)+12*(g[12].count("'")-g[12].count(','))
            if g[10]:acc[(o,oc)]=g[10].count('^')-g[10].count('_')
            p=60+SEMI[ST.index(o)]+oc+acc.get((o,oc),sharp.get(o,0))
            if grp:notes.append([grp[1],d,p])
            else:
                if tie and notes and notes[-1][2]==p:notes[-1][1]+=d
                else:notes.append([now,d,p])
                now+=d
            tie=False
        elif g[16]:
            k=len(g[16]);a,b=(2-F(1,2**k),F(1,2**k))
            if g[16][0]=='<':a,b=b,a
            if not notes:return None
            old=notes[-1][1];notes[-1][1]=old*a;now+=old*a-old;br=b
        elif g[17]:tie=True
    if now>bars[-1]:bars.append(now)
    if len(chords)<6 or len(notes)<16 or len(bars)<5:return None
    k=f*7%12;q4=lambda x:float(x*4)
    bl=[b-a for a,b in zip(bars,bars[1:])]
    if sum(x==M for x in bl)<.8*len(bl):return None
    return dict(f=f,key=k,M=Mt,bars=[q4(b) for b in bars],notes=[(q4(a),q4(d),p) for a,d,p in notes],chords=[(q4(a),(r-k)%12,q,None if b is None else (b-k)%12) for a,r,q,b in chords])
if __name__=='__main__':
    T=[x['abc notation'] for f in('train','val') for x in json.load(open(f'data/{f}.json'))]
    T=[t for t in T if len(re.findall(r'"[A-G]',t))>=6]
    with Pool(4) as p:R=[r for r in p.imap(split,T,200) for r in r]
    grams=lambda r:{tuple(b[2]-a[2] for a,b in zip(r['notes'][i:],r['notes'][i+1:i+9])) for i in range(0,len(r['notes'])-9)}
    import random;random.Random(1).shuffle(R);G=[grams(r) for r in R];used=set();old=[];ids=set()
    for i,r in enumerate(R):
        if len(old)>=500:break
        if sum(x in used for x in G[i])<3:old.append(r);ids.add(i);used|=G[i]
    # 検証用の曲と似た旋律は学習に使わない
    tr=[r for i,(r,g) in enumerate(zip(R,G)) if i not in ids and len(g)>4 and sum(x in used for x in g)<=.1*len(g)]
    print('読めた',len(R),'学習',len(tr));pickle.dump((tr,old),open('data/folk.pkl','wb'))
