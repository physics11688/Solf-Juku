"""お手本で鳴らす楽器の音（assets/tones/*.mp3 と js/tones.js）を作る。
使い方: python3 scripts/build_tones.py <作業フォルダー>   （ffmpeg と numpy が必要。録音約190MBを取得する）
録音：University of Iowa Electronic Music Studios, Musical Instrument Samples（Lawrence Fritts）。用途の制限なく使える。
1音ずつに切り、波形がよく重なる区間を探して、切れ目なくくり返せるようにする。高さ・立ち上がりの時間も測って書き出す。"""
import numpy as np,subprocess,glob,json,sys,os,re,urllib.parse
from concurrent.futures import ThreadPoolExecutor
SR=32000
R=dict(flute=(60,94),oboe=(58,86),bassoon=(34,70),ebcl=(55,88),bbcl=(50,86),bcl=(37,72),ssax=(56,85),asax=(49,79),tpt=(52,82),horn=(36,76),tbn=(40,72),tuba=(26,60),bass=(28,54))
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').astype(float)
def f0(x,lo=25,hi=2200):
    n=len(x);X=np.fft.rfft(x*np.hanning(n),4*n);ac=np.fft.irfft(abs(X)**2);ac/=ac[0];w=np.fft.irfft(abs(np.fft.rfft(np.hanning(n),4*n))**2);ac=ac/(w/w[0]+1e-9)
    a,b=int(SR/hi),min(int(SR/lo),n//2);r=ac[a:b];pk=[i for i in range(1,len(r)-1) if r[i]>r[i-1] and r[i]>=r[i+1]]
    if not pk:return 0
    m=max(r[i] for i in pk);i=next(i for i in pk if r[i]>m*.93);t=i+a
    # 何周期も先の山で細かく
    k=1
    for q in (2,4,8,16):
        c=t*q
        if c+5>=n//2:break
        s=max(3,int(t/q*.3)) if q>2 else max(3,int(t*.1));z=int(round(c));seg=ac[z-s:z+s+1];j=int(np.argmax(seg))+z-s
        d=ac[j-1]-2*ac[j]+ac[j+1];t=(j+(.5*(ac[j-1]-ac[j+1])/d if d else 0))/q
    return SR/t
midi=lambda f:69+12*np.log2(f/440)
def notes(x,want=0):
    if want:
        return min((notes2(x,c) for c in (.03,.06,.1,.15,.2)),key=lambda n:abs(len(n)-want))
    return notes2(x,.03)
def notes2(x,c):
    h=SR//50;e=np.sqrt(np.convolve(x**2,np.ones(h)/h,'same')[::h]);T=e.max()*c;on=e>T;out=[];i=0
    while i<len(on):
        if on[i]:
            j=i
            while j<len(on) and on[j]:j+=1
            if j-i>34:out.append((i*h,j*h))
            i=j
        else:i+=1
    return out
def one(x,a,b):
    """立ち上がり＋なめらかに回る区間を作る。区間の位置と長さをいくつも試し、波形がいちばんよく重なるものを採る"""
    y=x[max(0,a-SR//100):b].copy();L=len(y);e=np.sqrt(np.convolve(y**2,np.ones(SR//25)/(SR//25),'same'));M=int(.12*SR);X=int(.16*SR);best=None
    for lo,hi in ((.8,1.5),(.4,.8)):
        for s in range(int(.3*SR),L-int((lo+.1)*SR)-X-M,int(.06*SR)):
            z=y[s+int(lo*SR):min(L-int(.12*SR),s+int(hi*SR)+X)]
            if len(z)<=X+10:break
            ref=y[s-X//2:s+X//2];z=y[s+int(lo*SR)-X//2:s+int(lo*SR)-X//2+len(z)];n=len(z)+X;c=np.fft.irfft(np.fft.rfft(z,2*n)*np.conj(np.fft.rfft(ref,2*n)))[:len(z)-X]
            E=np.cumsum(np.r_[0,z**2]);c=c/np.sqrt((ref**2).sum()*(E[X:X+len(c)]-E[:len(c)])+1e-12);q=int(np.argmax(c));Q=q+int(lo*SR)
            g=20*np.log10(e[s:s+Q:400]+1e-9);v=c[q]-.03*g.std()-.02*s/SR
            if s+Q+M<L and (best is None or v>best[0]):best=(v,s,Q,c[q],g.std())
        if best and best[3]>.9:break
    if best is None:return None
    v,s,q,cor,sd=best;f=f0(y[s:s+min(q,int(.9*SR))]);o=y[:s+q+M+1].copy()
    F=min(X,s-int(.02*SR));w=np.sin(np.linspace(0,np.pi/2,F))**2;o[s+q-F:s+q]=y[s+q-F:s+q]*(1-w)+y[s-F:s]*w;o[s+q:s+q+M]=y[s:s+M]
    o[-SR//100-1:]*=np.linspace(1,0,SR//100+1);o/=np.sqrt((y[s:s+q]**2).mean())
    return dict(y=o[:s+q+M],s=s,q=q,f=f,cor=cor,std=sd)
NM=dict(C=0,Db=1,D=2,Eb=3,E=4,F=5,Gb=6,G=7,Ab=8,A=9,Bb=10,B=11)
def onset(y):
    h=int(.012*SR);e=np.sqrt(np.convolve(y[:SR]**2,np.ones(h)/h,'same'));return round(float(np.argmax(e>.5))/SR,3)
def build(k):
    N={}
    for f in sorted(glob.glob(f'raw/{k}__*')):
        v=[NM[a]+12*(int(b)+1) for a,b in re.findall(r'([A-G]b?)(\d)',f.split('.')[-2])]
        x=load(f);ns=notes(x,v[-1]-v[0]+1)
        for a,b in ns:
            r=one(x,a,b)
            if r:
                m=midi(r['f'])
                if not v[0]-.6<m<v[-1]+.6: continue
                on=onset(r['y']);N.setdefault(int(round(m)),[]).append((r['cor']-.02*r['std']-2*max(0,on-.1)-(.1 if on<.004 else 0),r,m))
    lo,hi=R[k];have=sorted(N);sel=[];t=lo
    while t<=hi+2:
        c=[h for h in have if abs(h-t)<=1.5 and h not in [z[0] for z in sel]]
        if c:
            b=max(c,key=lambda h:max(N[h],key=lambda z:z[0])[0]);r=max(N[b],key=lambda z:z[0]);sel.append((b,r[1],r[2]))
        t+=4
    pre=np.zeros(int(.2*SR));pre[int(.05*SR)]=.9;out=[pre];pos=len(pre);meta=[]
    for b,r,m in sel:
        y=r['y']*.13;pk=abs(y).max()
        if pk>.95:y=y*.95/pk
        meta.append([round(m,3),round(pos/SR,4),round((pos+r['s']+.05*SR)/SR,4),round(r['q']/SR,5),round((pos+len(y))/SR,4),onset(r['y'])]);out+=[y,np.zeros(int(.08*SR))];pos+=len(y)+int(.08*SR)
    z=np.concatenate(out).astype('f4');os.makedirs('out',exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','64k',f'out/{k}.mp3'],input=z.tobytes())
    return k,meta,[(b,float(round(r['cor'],2)),round(r['q']/SR,2)) for b,r,m in sel],(have[0],have[-1],len(have)) if have else None,os.path.getsize(f'out/{k}.mp3')
def download():
    B='https://theremin.music.uiowa.edu/'
    P=dict(flute=('MISflute.html','nonvib.mf'),oboe=('MISoboe.html','.mf'),bassoon=('MISbassoon.html','.mf'),ebcl=('MISEbclarinet.html','.mf'),bbcl=('MISBbclarinet.html','.mf'),bcl=('MISbassclarinet.html','.mf'),ssax=('MISsopranosaxophone.html','NoVib.mf'),asax=('MISaltosaxophone.html','NoVib.mf'),tpt=('MISBbtrumpet.html','novib.mf'),horn=('MISFrenchhorn.html','Horn'),tbn=('MIStenortrombone.html','.mf'),tuba=('MIStuba.html','.mf'),bass=('MISdoublebass.html','Bass.arco.mf'))
    J=[]
    for k,(p,w) in P.items():
        h=subprocess.run(['curl','-s','--max-time','30',B+p],capture_output=True,text=True,errors='replace').stdout
        for x in dict.fromkeys(re.findall(r'href="([^"]*\.aiff?)"',h)):
            n=x.split('/')[-1]
            if w in n and (k!='horn' or 'mf' in n or 'C3' in n): J.append((k,x,n.replace(' ','')))
    def g(j):
        k,x,n=j; o=f'raw/{k}__{n}'
        if not os.path.exists(o) or os.path.getsize(o)<9999: subprocess.run(['curl','-s','-f','--max-time','80','--retry','2','-o',o,B+urllib.parse.quote(x)])
        return o,os.path.getsize(o) if os.path.exists(o) else 0
    os.makedirs('raw',exist_ok=True)
    with ThreadPoolExecutor(6) as e: bad=[o for o,s in e.map(g,J) if s<9999]
    if bad: sys.exit('取得できません：'+' '.join(bad))
if __name__=='__main__':
    from multiprocessing import Pool
    root=os.path.abspath(os.path.join(os.path.dirname(__file__),'..')); os.makedirs(sys.argv[1],exist_ok=True); os.chdir(sys.argv[1]); download()
    with Pool(4) as p: M={r[0]:r[1] for r in p.imap_unordered(build,R)}
    os.makedirs(root+'/assets/tones',exist_ok=True)
    for k in R: open(f'{root}/assets/tones/{k}.mp3','wb').write(open(f'out/{k}.mp3','rb').read())
    rows=',\n'.join(f"  {k}: {json.dumps(M[k],separators=(',',':'))}" for k in R)
    open(root+'/js/tones.js','w').write("// scripts/build_tones.py が作る。1音 = [高さ（440Hz基準のMIDI番号）, 始まり, くり返しの始まり, くり返しの長さ, 終わり, 立ち上がりの時間]（秒）\nglobalThis.SJ = globalThis.SJ || {};\nSJ.HORNS = {\n"+rows+"\n};\n")
    for k in R: print(k,[(round(m[0]),m[5]) for m in M[k]])
