# 和音のモデル 3：前後の旋律から和音の並びを選ぶ。使い方: python train.py <秒数> <幅> <種> <保存先>
import pickle,json,torch,torch.nn as nn,random,time,sys,os,numpy as np
from multiprocessing import Pool
C=[(0,'M'),(7,'M'),(7,'M7'),(5,'M'),(9,'m'),(2,'m'),(4,'m'),(4,'M'),(4,'M7'),(2,'M'),(2,'M7'),(0,'M7'),(10,'M'),(9,'M'),(9,'M7'),(7,'m'),(0,'m'),(5,'m'),(3,'M'),(8,'M'),(11,'m')];IX={c:i for i,c in enumerate(C)}
def spans(t):
    o=[]
    for a,e in zip(t['bars'],t['bars'][1:]):
        L=e-a;st=3 if L in(3,6) else 2;x=a
        while e-x>.01:
            b=e if e-x-st<1 else x+st;o.append((x,b,x==a,L));x=b
    return o
def crf(net,E,H,Y,M):
    def fwd(E):
        a=E[:,0]
        for i in range(1,E.shape[1]):
            T=net.tr[H[:,i].long()];b=torch.logsumexp(a[:,:,None]+T,1)+E[:,i];a=torch.where(M[:,i,None]>0,b,a)
        return torch.logsumexp(a,1)
    K=(Y[...,None]>=0)&(torch.arange(len(C))!=Y[...,None])
    return (fwd(E)-fwd(E.masked_fill(K,-1e4))).sum()/M.sum()
NF=5*12+12+6;DIL=[1,2,4,8,1,2]
def feat(t):
    S=spans(t);X=np.zeros((len(S),NF),'f');Y=np.full(len(S),-1);N=t['notes'];pc=lambda n:(n[2]-t['key'])%12;q=0;L=t['chords']+[(1e9,)];c0=0
    for i,(a,b,h,Ln) in enumerate(S):
        while q<len(N) and N[q][0]+N[q][1]<=a:q+=1
        w=(b-a)/4
        for n in N[q:]:
            if n[0]>=b:break
            p=pc(n)
            for k in range(4):
                o=min(a+k*w+w,n[0]+n[1])-max(a+k*w,n[0])
                if o>0:X[i,k*12+p]+=o/w
            if n[0]>=a-.01:X[i,48+p]+=.5
            if abs(n[0]-a)<.01:X[i,60+p]=1
        X[i,72:]=[h,(b-a)==3,i==0,i==len(S)-1,b-a<1.5,Ln<=2]
        while L[c0+1][0]<=a+1e-6 if c0+1<len(L) else False:c0+=1
        best={};j=c0
        while j<len(L)-1 and L[j][0]<b:
            o=min(b,L[j+1][0])-max(a,L[j][0])
            if o>0:
                Q=L[j][2];Q='m' if Q=='m7' else Q;r=L[j][1]
                if Q=='d':r,Q=(r-4)%12,'M7'
                best[(r,Q)]=best.get((r,Q),0)+o
            j+=1
        if best:Y[i]=IX.get(max(best,key=best.get),-1)
    g=np.zeros(24,'f')
    for n in N:g[pc(n)]+=n[1]
    g[:12]/=g[:12].sum();g[12+pc(N[-1])]=1
    return X,g,Y
class Net(nn.Module):
    def __init__(s,h):
        super().__init__();s.inp=nn.Linear(NF+24,h);s.c=nn.ModuleList(nn.Conv1d(h,h,5 if d<8 else 3,padding=(2 if d<8 else 1)*d,dilation=d) for d in DIL);s.out=nn.Linear(h,len(C));s.tr=nn.Parameter(torch.zeros(2,len(C),len(C)));s.d=nn.Dropout(.25)
    def forward(s,X,G,M):
        m=M[...,None];x=torch.relu(s.inp(s.d(torch.cat([X,G[:,None].expand(-1,X.shape[1],-1)],-1))))*m
        for c in s.c:x=x+s.d(torch.relu(c(x.transpose(1,2)).transpose(1,2)))*m
        return s.out(x)
def vit(E,T,H):
    a=E[0];P=[]
    for i in range(1,len(E)):m=a[:,None]+T[int(H[i])];P.append(m.argmax(0));a=m.max(0)+E[i]
    p=[int(a.argmax())]
    for q in P[::-1]:p.append(int(q[p[-1]]))
    return p[::-1]
tones=lambda r,q:{r,(r+(3 if q[0]=='m' else 4))%12,(r+7)%12}
def score(nets,T,D):
    n=b=s=0
    for t,(X,g,Y) in zip(T,D):
        with torch.no_grad():E=sum(z(torch.tensor(X)[None],torch.tensor(g)[None],torch.ones(1,len(X)))[0].log_softmax(-1).numpy() if len(nets)>1 else z(torch.tensor(X)[None],torch.tensor(g)[None],torch.ones(1,len(X)))[0].numpy() for z in nets)/len(nets)
        p=vit(E,sum(z.tr.detach().numpy() for z in nets)/len(nets),X[:,72]);S=spans(t);L=t['chords'];j=0;k=-1;x=.5
        while x<t['bars'][-1]:
            while j<len(S)-1 and S[j+1][0]<=x+1e-6:j+=1
            while k<len(L)-1 and L[k+1][0]<=x+1e-6:k+=1
            if k>=0 and L[k][2][0]!='d':
                c=C[p[j]];n+=1;e=c[0]==L[k][1] and c[1][0]==L[k][2][0];b+=e;s+=len(tones(*c)&tones(L[k][1],L[k][2]))>=2
            x+=1
    return '一致 %.1f%%  同じか、2音が共通の代わりの和音 %.1f%%'%(b/n*100,s/n*100)
def batch(D):
    n=max(len(d[0]) for d in D);X=torch.zeros(len(D),n,NF);Y=torch.full((len(D),n),-1);M=torch.zeros(len(D),n)
    for i,d in enumerate(D):l=len(d[0]);X[i,:l]=torch.tensor(d[0]);Y[i,:l]=torch.tensor(d[2]);M[i,:l]=1
    return X,torch.tensor(np.stack([d[1] for d in D])),Y,M
def data():
    if not os.path.exists('data/feat.pkl'):
        a,b=pickle.load(open('data/folk.pkl','rb'));c,d=pickle.load(open('data/pop.pkl','rb'))
        with Pool(4) as p:f=[p.map(feat,x,60) for x in(a,b,c,d)]
        pickle.dump((f,b,d),open('data/feat.pkl','wb'))
    return pickle.load(open('data/feat.pkl','rb'))
if __name__=='__main__':
    lim,h,seed,out=float(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];(F,fo,pt)=data();torch.set_num_threads(2);torch.manual_seed(seed);random.seed(seed)
    cut=lambda d:[d] if len(d[0])<=96 else [(d[0][i:i+96],d[1],d[2][i:i+96]) for i in range(0,len(d[0])-16,96)]
    A=[x for d in F[0] for x in cut(d)];P=[x for d in F[2] for x in cut(d)];print('学習',len(A),len(P),flush=True)
    net=Net(h);print('値の数',sum(x.numel() for x in net.parameters()));op=torch.optim.AdamW(net.parameters(),2e-3,weight_decay=.02);t0=time.time();step=0;ep=0
    while time.time()-t0<lim:
        D=A+P*4;random.shuffle(D);D.sort(key=lambda d:len(d[0])+random.random()*8);B=[D[i:i+32] for i in range(0,len(D),32)];random.shuffle(B);ep+=1
        for b in B:
            f=(time.time()-t0)/lim
            if f>=1:break
            for g in op.param_groups:g['lr']=2e-3*min(1,(step+1)/100)*(1-f)+1e-5
            X,G,Y,M=batch(b);l=crf(net,net(X,G,M),X[...,72],Y,M);op.zero_grad();l.backward();nn.utils.clip_grad_norm_(net.parameters(),1);op.step();step+=1
    net.eval();torch.save([net.state_dict(),h],out);print(h,seed,'回',ep,step);print('民謡',score([net],fo[:250],F[1][:250]),'\nポップス',score([net],pt,F[3]),flush=True)
