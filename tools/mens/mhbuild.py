from mhlib import *
import json,sys
SC=.1005
V,T,G=load()
BODY=dict(caucasian_male_young=1,universal_male_young_maxmuscle_averageweight=.85,male_young_maxmuscle_averageweight_idealproportions=.7,buttocks_volume_incr=3.2)
W=mix(V,**BODY)
def jm(n,X=W): return X[sorted({p[0] for f in G["joint-"+n] for p in f})].mean(0)
O=jm("pelvis").copy();O[2]=jm("l-upper-leg")[2]
def me(P): P=(np.atleast_2d(P)-O)*SC; return np.stack([P[:,2],P[:,1],-P[:,0]],1)
P=me(W)
J=lambda n:me(jm(n))[0]
def pair(n): a=J("r-"+n);b=J("l-"+n);return a if a[2]>0 else b
hip,knee,ankle,toe=[pair(n) for n in("upper-leg","knee","ankle","toe-1-3")]
sho,elb,wri=[pair(n) for n in("shoulder","elbow","hand")]
print("joints",*[(n,v.round(3)) for n,v in dict(hip=hip,knee=knee,ankle=ankle,toe=toe,sho=sho,elb=elb,wri=wri,neck=J("neck"),head=J("head"),eye=pair("eye")).items()]);print("top",P[:13380,1].max(),"sole",P[:13380,1].min())
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def armu(Q):
    q=Q*[1,1,1];q=q.copy();q[:,2]=np.abs(q[:,2]);up=np.linalg.norm(elb-sho);d1=(elb-sho)/up;lo=np.linalg.norm(wri-elb);d2=(wri-elb)/lo
    u1=(q-sho)@d1;u2=(q-elb)@d2;bis=(d1+d2)/np.linalg.norm(d1+d2);low=(q-elb)@bis>0
    u=np.where(low,up+np.maximum(u2,(q-elb)@bis),np.minimum(u1,up+(q-elb)@bis));off=np.where(low,np.linalg.norm(q-elb-np.outer(u2,d2),axis=1),np.linalg.norm(q-sho-np.outer(u1,d1),axis=1));return u,off,up,lo
BON=["pelvis","chest","head","armL","armR","foreL","foreR","fistL","fistR","thighL","thighR","shinL","shinR","footL","footR"]
FLESH=[[.085,.1,0,.08,.6,0],[-.13,-.045,-.085,.095,1.25,0],[-.13,-.045,.085,.095,1.25,0],[.1,.36,-.08,.058,.6,1],[.1,.36,.08,.058,.6,1],[.02,-.22,-.12,.085,.75,9],[.02,-.22,.12,.085,.75,10],[-.05,-.58,-.15,.06,.7,11],[-.05,-.58,.15,.06,.7,12],[.02,.36,-.27,.05,.6,3],[.02,.36,.27,.05,.6,4],[.09,.64,0,.045,.4,2]]
def nbr(n,faces):
    e=set()
    for f in faces:
        for a,b in zip(f,f[1:]+f[:1]): e.add((a,b));e.add((b,a))
    e=np.array(list(e));from scipy.sparse import csr_matrix;m=csr_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n));d=np.maximum(np.asarray(m.sum(1)).ravel(),1);return m.multiply(1/d[:,None]).tocsr()
def weights(Q,faces,it=6):
    n=len(Q);x,y,z=Q.T;w=np.zeros((n,15));s=(z>0).astype(int);wide=np.abs(z);u,off,up,lo=armu(Q);r=np.arange(n)
    onarm=sm(-.05,.05,u)*sm(.17,.11,np.where(u>.15,0,off))*sm(.1,.17,wide)*(y>-.35)*(1-(y<.12)*(wide<.24))
    lowr=sm(up-.04,up+.04,u);fist=sm(up+lo-.03,up+lo+.02,u)
    w[r,3+s]=onarm*(1-lowr);w[r,5+s]=onarm*lowr*(1-fist);w[r,7+s]=onarm*lowr*fist;rest=1-onarm
    h=sm(.53,.63,y)*(wide<.13);chest=sm(.05,.28,y);th=(1-chest)*sm(.03,-.13,y)*(sm(-.01,.05,wide)*(1-sm(-.1,-.18,y))+sm(-.1,-.18,y));sh=sm(knee[1]+.05,knee[1]-.05,y);so=sm(ankle[1]+.03,ankle[1]-.02,y)
    w[:,2]+=rest*h;w[:,1]+=rest*(1-h)*chest;w[:,0]+=rest*(1-h)*(1-chest-th);w[r,9+s]+=rest*(1-h)*th*(1-sh);w[r,11+s]+=rest*(1-h)*th*sh*(1-so);w[r,13+s]+=rest*(1-h)*th*sh*so
    if len(faces):
        M=nbr(n,faces)
        for _ in range(it): w=.5*w+.5*(M@w)
    fl=np.zeros((n,len(FLESH)))
    hand=u>up+lo-.02
    for k,(a,b,c,wd,lo_,bn) in enumerate(FLESH):
        d=((x-a)**2+(y-b)**2+(z-c)**2)/wd**2;fl[:,k]=np.where((d<5)&~(hand&(wide>.3)),np.exp(-d*.75)*lo_,0)
    t=fl.sum(1);kf=np.where(t>.85,.85/np.maximum(t,1e-6),1);fl*=kf[:,None];a=np.concatenate([w*(1-t*kf)[:,None],fl],1)
    idx=np.argsort(-a,1)[:,:4];v=np.take_along_axis(a,idx,1);v/=v.sum(1,keepdims=True);return idx,v
def normals(Q,tri):
    n=np.zeros_like(Q);c=np.cross(Q[tri[:,1]]-Q[tri[:,0]],Q[tri[:,2]]-Q[tri[:,0]])
    for k in range(3): np.add.at(n,tri[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def tris(faces): return np.array([t for f in faces for t in ([(f[0],f[i],f[i+1]) for i in range(1,len(f)-1)])])
# The map from their axes to ours keeps the winding.
def quads(names): return [[p[0] for p in f] for n in names for f in G[n]]
def pack(faces,Q):
    u=sorted({i for f in faces for i in f});m={v:i for i,v in enumerate(u)};return Q[u].copy(),[[m[i] for i in f] for f in faces],np.array(u)
def subdivide(Q,F):
    e={};cnt={};mids=[];n=len(Q);fc=np.array([Q[f].mean(0) for f in F]);efs={}
    for k,f in enumerate(F):
        for a,b in zip(f,f[1:]+f[:1]): efs.setdefault((min(a,b),max(a,b)),[]).append(k)
    E=list(efs);ei={q:i for i,q in enumerate(E)};ep=np.array([(Q[a]+Q[b]+sum(fc[k] for k in efs[(a,b)]))/(2+len(efs[(a,b)])) if len(efs[(a,b)])==2 else (Q[a]+Q[b])/2 for a,b in E])
    new=Q.copy();acc=np.zeros((n,3));fa=np.zeros((n,3));fn=np.zeros(n);en=np.zeros(n);ba=np.zeros((n,3));bn=np.zeros(n)
    for (a,b),ks in efs.items():
        m=(Q[a]+Q[b])/2
        for v in(a,b):
            acc[v]+=m;en[v]+=1
            if len(ks)==1: ba[v]+=m;bn[v]+=1
    for k,f in enumerate(F):
        for v in f: fa[v]+=fc[k];fn[v]+=1
    for v in range(n):
        if bn[v]: new[v]=Q[v]*.5+ba[v]/bn[v]*.5
        elif fn[v]: N=fn[v];new[v]=(fa[v]/N+2*acc[v]/en[v]+(N-3)*Q[v])/N
    R=np.concatenate([new,ep,fc]);FF=[]
    for k,f in enumerate(F):
        for i,v in enumerate(f):
            a=f[i-1];b=f[(i+1)%len(f)];FF.append([v,n+ei[(min(v,b),max(v,b))],n+len(E)+k,n+ei[(min(v,a),max(v,a))]])
    return R,FF
def clip(Q,F,fn):
    d=fn(Q);R=list(Q);out=[];made={}
    def cutp(a,b):
        k=(min(a,b),max(a,b))
        if k not in made: t=d[a]/(d[a]-d[b]);made[k]=len(R);R.append(Q[a]+(Q[b]-Q[a])*t)
        return made[k]
    for f in F:
        g=[]
        for a,b in zip(f,f[1:]+f[:1]):
            if d[a]<=0: g.append(a)
            if (d[a]<=0)!=(d[b]<=0): g.append(cutp(a,b))
        if len(g)>2: out.append(g)
    return np.array(R),out
def weld(Q,F,eps=2e-5):
    k=np.round(Q/eps).astype(np.int64);_,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();FF=[]
    for f in F:
        g=[]
        for v in f:
            if not g or g[-1]!=inv[v]: g.append(int(inv[v]))
        if len(g)>1 and g[0]==g[-1]: g.pop()
        if len(set(g))>2: FF.append(g)
    return Q[i],FF
def edge(F):
    c={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): c[(a,b)]=1
    return [(a,b) for a,b in c if (b,a) not in c]
from scipy.spatial import cKDTree
bodyF=quads(["body"]);bP,bF,bI=pack(bodyF,P);bT=tris(bF);bN=normals(bP,bT)
tree=cKDTree(bP)
def outside(Q,least,it=1):
    # Never closer to the skin than this.
    for _ in range(it):
        _,i=tree.query(Q,k=4);dd=np.einsum("ijk,ijk->ij",Q[:,None]-bP[i],bN[i]).mean(1);n=bN[i].mean(1);n/=np.linalg.norm(n,axis=1,keepdims=True);Q=Q+n*np.maximum(least-dd,0)[:,None]
    return Q
def lip(Q,F,deep=.012,thin=.005):
    e=edge(F);vs=sorted({a for x in e for a in x});at={v:i for i,v in enumerate(vs)};L=nbr(len(vs),[[at[a],at[b]] for a,b in e]);Q=Q.copy()
    for _ in range(3): Q[vs]=.5*Q[vs]+.5*(L@Q[vs])
    N=normals(Q,tris(F));e=edge(F);vs=sorted({a for x in e for a in x});M=nbr(len(Q),F);inn=(M@Q)-Q;m={v:len(Q)+i for i,v in enumerate(vs)};inn=inn[vs];inn-=N[vs]*np.einsum("ij,ij->i",inn,N[vs])[:,None];
    # Along the hem everything points the same way as next door.
    at={v:i for i,v in enumerate(vs)};L=nbr(len(vs),[[at[a],at[b]] for a,b in e])
    for _ in range(12): inn=.5*inn/np.maximum(np.linalg.norm(inn,axis=1,keepdims=True),1e-9)+.5*(L@inn)
    inn/=np.maximum(np.linalg.norm(inn,axis=1,keepdims=True),1e-9)
    return np.concatenate([Q,Q[vs]-N[vs]*thin+inn*deep]),F+[[b,a,m[a],m[b]] for a,b in e]
SLEEVE,SHIRT,SHORTS,SOCK=.165,-.035,-.27,-.5
NECKF=lambda Q:np.where(np.abs(Q[:,2])<.13,Q[:,1]-(.563-.62*Q[:,0]+.9*np.maximum(0,np.abs(Q[:,2])-.03)),-1)
