# 和音のモデル 2：ポップス（POP909-CL、和音つきMIDI）を folk.py と同じ形にする。調や拍子が変わるところで区切る
# データ：https://huggingface.co/datasets/Itsuki-music/POP909-CL-Dataset の POP909_processed.zip を pop/proc/ に開く
import mido,glob,re,collections,pickle
PC=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
pcn=lambda s:(PC[s[0]]+s.count('#')-s[1:].count('b'))%12
MAJ={'C':0,'G':1,'D':2,'A':3,'E':4,'B':5,'F#':6,'C#':7,'F':-1,'Bb':-2,'Eb':-3,'Ab':-4,'Db':-5,'Gb':-6,'Cb':-7}
def fif(k):
    if k[-1]=='m':
        f=MAJ.get(k[:-1]);return None if f is None else f-3 if f-3>=-7 else f+9
    return MAJ.get(k)
def load(p):
    m=mido.MidiFile(p);q=m.ticks_per_beat;T={t.name:t for t in m.tracks};ev=[];x=0
    for e in m.tracks[0]:x+=e.time;ev.append((x/q,e))
    ks=[(t,fif(e.key)) for t,e in ev if e.type=='key_signature'];ts=[(t,4*e.numerator/e.denominator,f'{e.numerator}/{e.denominator}') for t,e in ev if e.type=='time_signature']
    ch=[]
    for t,e in ev:
        if e.type=='marker':
            g=re.match(r'^([A-G][#b]?):([^/]+)(?:/(.*))?$',e.text)
            if not g:continue
            a=g[2];Q='d' if a.startswith(('dim','hdim','o','/o')) else 'm' if re.match(r'm(?!aj)',a) else 'M';ch.append((t,pcn(g[1]),Q+('7' if a in('7','D7','9') else ''),None))
    n=[];on={};x=0
    for e in T['MELODY']:
        x+=e.time
        if e.type=='note_on' and e.velocity:on[e.note]=x
        elif e.type in('note_off','note_on') and e.note in on:n.append((on[e.note]/q,(x-on.pop(e.note))/q,e.note))
    n.sort();n=[(a,min(d,n[i+1][0]-a) if i+1<len(n) else d,p) for i,(a,d,p) in enumerate(n)];n=[z for z in n if z[1]>.05]
    end=max(a+d for a,d,_ in n);cut=sorted({t for t,*_ in ks}|{t for t,*_ in ts}|{0})+[end+8];out=[]
    for a,b in zip(cut,cut[1:]):
        f=[k for t,k in ks if t<=a];l=[z for z in ts if z[0]<=a]
        if not f or f[-1] is None or not l or l[-1][1] not in(2,3,4,6):continue
        f=f[-1];L=l[-1][1];k=f*7%12;N=[(s-a,d,p) for s,d,p in n if a<=s<b]
        if len(N)<16:continue
        b=min(b,a+L*int((N[-1][0]+N[-1][1])/L+.999));nb=int((b-a)/L+.01);C=[c for c in ch if a<=c[0]<b];p=[c for c in ch if c[0]<a]
        if p and (not C or C[0][0]>a):C.insert(0,(a,)+p[-1][1:])
        out.append(dict(f=f,key=k,M=l[-1][2],bars=[i*L for i in range(nb+1)],notes=N,chords=[(t-a,(r-k)%12,Q,None) for t,r,Q,_ in C],pop=1))
    return out
F=sorted(glob.glob('pop/proc/**/*.mid',recursive=True));R=[];bad=0
for p in F:
    try:R.append(load(p))
    except Exception as e:bad+=1;err=repr(e)
print(len(F),'失敗',bad,err if bad else '','区間',sum(map(len,R)))
import random;random.Random(2).shuffle(R);te=[t for r in R[:130] for t in r];tr=[t for r in R[130:] for t in r]
pickle.dump((tr,te),open('data/pop.pkl','wb'));print(len(tr),len(te),collections.Counter((c[1],c[2]) for t in tr for c in t['chords']).most_common(16))
