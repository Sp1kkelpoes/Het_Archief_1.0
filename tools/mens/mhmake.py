from mhbuild import *
import subprocess,glob
def smooth(Q,F,it,k=.5,fix=None):
    M=nbr(len(Q),F);Q=Q.copy()
    for _ in range(it):
        d=(M@Q)-Q
        if fix is not None: d[fix]=0
        Q=Q+d*k
    return Q
def select(Q,F,keep): return [f for f in F if keep[f].any()]
tq=quads(["helper-tights"]);tP,tF,_=pack(tq,P)
def garment(keep,it,least,clips,deep=.012,sub=1,shape=lambda Q:Q):
    F=select(tP,tF,keep(tP));Q,F,_=pack(F,tP)
    for _ in range(sub): Q,F=subdivide(Q,F)
    Q=smooth(Q,F,it);Q=outside(Q,least(Q),2);Q=shape(Q);Q=smooth(Q,F,7,.45);Q=outside(Q,least(Q)*.8)
    for c in clips: Q,F=clip(Q,F,c);
    Q,F=weld(Q,F,.0016);Q,F,_=pack(F,Q);return lip(Q,F,deep)
aside=lambda Q:np.abs(Q[:,2])>.19+.6*np.clip(.4-Q[:,1],0,.2)
def armflag(Q): u,off,up,lo=armu(Q);return aside(Q)&(u>.03)&(Q[:,1]>-.2)&(off<.13)&((Q[:,1]>.22)|(np.abs(Q[:,2])>.26)),u
def boxy(Q):
    # A shirt hangs straight down from the chest.
    a,_=armflag(Q);k=sm(.42,.24,Q[:,1])*(~a)*(np.abs(Q[:,2])<.25);e=np.sqrt(((Q[:,0]-.028)/(.15+.022*sm(.3,-.04,Q[:,1])))**2+(Q[:,2]/(.19+.036*sm(.3,-.04,Q[:,1])))**2);f=np.where(e<1,1+(1/np.maximum(e,.3)-1)*k,1);Q=Q.copy();Q[:,0]=.028+(Q[:,0]-.028)*f;Q[:,2]*=f;return Q
shirt=garment(lambda Q:(Q[:,1]>SHIRT-.05)&(~armflag(Q)[0]|(armflag(Q)[1]<SLEEVE+.06)),7,
    lambda Q:.0085+.02*sm(.3,-.05,Q[:,1])*(1-armflag(Q)[0])+.013*sm(.03,.17,armu(Q)[0])*armflag(Q)[0],
    shape=boxy,clips=[lambda Q:SHIRT-Q[:,1]-1*(np.abs(Q[:,2])>.3),NECKF,lambda Q:np.where(armflag(Q)[0],armu(Q)[0]-SLEEVE,-1)])
shorts=garment(lambda Q:(Q[:,1]<.09)&(Q[:,1]>SHORTS-.09)&(np.abs(Q[:,2])<.3),4,
    lambda Q:.007+.036*sm(-.06,-.27,Q[:,1])*sm(.02,.12,np.abs(Q[:,2])),
    [lambda Q:Q[:,1]-.045,lambda Q:SHORTS-Q[:,1]],.016)
socks=garment(lambda Q:(Q[:,1]<SOCK+.07)&(Q[:,1]>-.93),1,lambda Q:np.full(len(Q),.0045),[lambda Q:Q[:,1]-SOCK,lambda Q:-.9-Q[:,1]],.004,0)
bw=weights(bP,bF);bu,boff,up,lo=armu(bP)
ff=select(bP,bF,bP[:,1]<-.84);fP,fF,_=pack(ff,bP);fP=smooth(fP,fF,26,.6);fN=normals(fP,tris(fF));fP+=fN*.0125;fP[:,1]=np.where((fN[:,1]<-.35)|(fP[:,1]<-.945),-.9645,fP[:,1]);fP=smooth(fP,fF,1,.3)
bP2,bF2=clip(fP,fF,lambda Q:Q[:,1]+.855-.12*np.clip(Q[:,0]-.02,0,.1));bP2,bF2,_=pack(bF2,bP2);boots=lip(bP2,bF2,.006,.004)
arm=(bu>.05)&(np.abs(bP[:,2])>.19)&(boff<.14)|(np.abs(bP[:,2])>.33)
hid=np.where(arm,bu<SLEEVE-.03,((bP[:,1]>.0)&(NECKF(bP)<-.03))|((bP[:,1]<=.03)&(bP[:,1]>SHORTS+.04))|(bP[:,1]<SOCK-.02))
skinF=[f for f in bF if not hid[f].all()]
# Fists
def fist():
    D=np.zeros_like(bP);
    for sd,s in(("l",1),("r",-1)):
        A={(i,k):me(jm(f"{sd}-finger-{i}-{k}"))[0] for i in range(1,6) for k in range(1,5)};w=me(jm(sd+"-hand"))[0];s=np.sign(w[2])
        vs=np.where((bu>up+lo-.01)&(np.sign(bP[:,2])==s)&(np.abs(bP[:,2])>.4))[0];Q=bP[vs]
        best=np.full(len(vs),9.);seg=np.zeros((len(vs),2),int);par=np.zeros(len(vs))
        for i in range(1,6):
            for k in range(1,4):
                a,b=A[i,k],A[i,k+1];d=b-a;t=np.clip(((Q-a)@d)/(d@d),0,1);r=np.linalg.norm(Q-a-t[:,None]*d,axis=1);m=r<best;best[m]=r[m];seg[m]=[i,k];par[m]=t[m]
        fwd=A[3,1]-w;fwd/=np.linalg.norm(fwd);across=A[5,1]-A[2,1];n=np.cross(across,fwd);n/=np.linalg.norm(n)
        # Palm side: where the resting fingers already bend to.
        if (A[3,4]-A[3,1])@n<0: n=-n
        def rot(ax,an): ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(an)*K+(1-np.cos(an))*K@K
        X=[np.zeros((len(vs),16))][0];mats=[(np.eye(3),np.zeros(3))]
        order={}
        for i in range(1,6):
            R=np.eye(3);t=np.zeros(3);dr=A[i,2]-A[i,1];dr/=np.linalg.norm(dr)
            ax=np.cross(dr,n) if i>1 else np.cross(dr,n*.55+across/np.linalg.norm(across)*.9)
            for k,an in zip((1,2,3),(1.15,1.5,.95) if i>1 else (.35,.5,.7)):
                c=R@A[i,k]+t;R2=rot(R@ax,an);R=R2@R;t=R2@t+c-R2@c;order[i,k]=len(mats);mats.append((R,t))
        for j,(i,k) in enumerate(seg): X[j,order[i,k]]=1
        # The palm itself stays.
        for j in range(len(vs)):
            i,k=seg[j]
            if k==1 and par[j]<.04 and i>1 or i==1 and k==1 and par[j]<.25: X[j]=0;X[j,0]=1
        full=np.zeros((len(bP),16));full[:,0]=1;full[vs]=X;M=nbr(len(bP),bF)
        for _ in range(3): full=.5*full+.5*(M@full)
        Y=sum(full[:,[m]]*(bP@R.T+t) for m,(R,t) in enumerate(mats));D[vs]=(Y-bP)[vs]
    return D
FI=fist()
# Dark where the skin folds in.
M=nbr(len(bP),bF);cav=np.zeros(len(bP));Q=bP
for it,k in((0,1.),(3,1.4),(8,1.6)):
    S2=smooth(bP,bF,it) if it else bP;N2=normals(S2,bT);cav+=k*np.einsum("ij,ij->i",(M@S2)-S2,N2)/np.linalg.norm(S2[bT[:,0]]-S2[bT[:,1]],axis=1).mean()
cav=.5+.5*np.tanh(cav*2.2)
FACES=[dict(BODY,head_square=.7,eyebrows_trans_down=.5,chin_width_incr=.3),dict(BODY,caucasian_male_young=.1,african_male_young=.95,head_rectangular=.4),dict(BODY,caucasian_male_young=.2,asian_male_young=.85,head_fat_incr=.25),
 dict(BODY,head_rectangular=.6,nose_hump_incr=.7,head_fat_decr=.6,eyebrows_trans_down=.3),dict(BODY,caucasian_male_young=.5,african_male_young=.55,head_fat_incr=.5,chin_prominent_incr=.5),dict(BODY,caucasian_male_young=.75,asian_male_young=.3,nose_scale_vert_incr=.6,chin_prominent_incr=.7,head_fat_decr=.3)]
lashF=quads([g for g in G if "eyelashes" in g]);lP,lF,lI=pack(lashF,P)
def faces():
    out=[];eyes=[]
    for f in FACES:
        Wx=mix(V,**f);X=me(Wx);X=X-(me(jm("neck",Wx))[0]-J("neck"));d=X-P;k=sm(.5,.62,P[:,1])*(np.abs(P[:,2])<.14);out.append(d*k[:,None])
        c=[X[sorted({p[0] for q in G[f"helper-{s}-eye"] for p in q})] for s in "rl"];eyes.append([*(c[0].mean(0) if c[0].mean(0)[2]<0 else c[1].mean(0)),*[float((c[0].max(0)-c[0].min(0))[1]/2)]])
    return out,eyes
FD,EY=faces()
def assemble():
    parts=[];sP,sF,sI=pack(skinF,bP)
    part=np.where(sP[:,1]>.5,1,np.where(armu(sP)[0]>up+lo-.0,2,0))
    parts.append((sP,sF,part,bw[0][sI],bw[1][sI],FI[sI],cav[sI],[d[bI[sI]] for d in FD]))
    for (Q,F),n in((shirt,3),(shorts,4),(socks,5),(boots,6),((lP,lF),7)):
        i,w=weights(Q,F,3 if n!=3 else 5);z=np.zeros_like(Q)
        if n<7:
            # Cloth goes where the skin under it goes.
            dist,j=tree.query(Q,k=6);k=1/(dist+.004);k/=k.sum(1,keepdims=True);full=np.zeros((len(Q),27))
            for c in range(6):
                for b in range(4): np.add.at(full,(np.arange(len(Q)),bw[0][j[:,c],b]),bw[1][j[:,c],b]*k[:,c])
            Mx=nbr(len(Q),F)
            for _ in range(3): full=.5*full+.5*(Mx@full)
            i=np.argsort(-full,1)[:,:4];w=np.take_along_axis(full,i,1);w/=w.sum(1,keepdims=True)
        parts.append((Q,F,np.full(len(Q),n),i,w,z,np.full(len(Q),.5),[d[lI] if n==7 else z for d in FD]))
    return parts
def join(parts):
    n=0;o=[[] for _ in range(8)];T2=[]
    for Q,F,p,i,w,f,c,d in parts:
        t=tris(F);T2.append(t+n);n+=len(Q)
        for a,b in zip(o,(Q,normals(Q,t),p,i,w,f,c,np.stack(d))): a.append(b)
    return [np.concatenate(a,1 if k==7 else 0) for k,a in enumerate(o)]+[np.concatenate(T2)]

def far(A):
    # A lighter copy for everybody who is further away; Blender throws the least important corners out.
    p=A[2];np.savez("full.npz",at=A[0],t=A[8],p=p)
    exe=sorted(glob.glob("C:/Program Files/Blender Foundation/*/blender.exe"))[-1]
    subprocess.run([exe,"-b","--factory-startup","-P","dec.py"],check=True,stdout=subprocess.DEVNULL)
    d=np.load("less.npz");Q,t,pp=d["at"],d["t"],d["p"];src=np.zeros(len(Q),int)
    for k in range(8):
        a=np.where(p==k)[0];b=np.where(pp==k)[0]
        if len(b): src[b]=a[cKDTree(A[0][a]).query(Q[b])[1]]
    return [Q,normals(Q,t),pp,A[3][src],A[4][src],A[5][src],A[6][src],A[7][:,src],t]
def save(lods,name,extra):
    head=dict(extra,lods=[]);blob=b""
    def put(a,ty):
        nonlocal blob
        a=np.ascontiguousarray(a.astype(ty));blob+=b"\0"*(-len(blob)%4);o=len(blob);blob+=a.tobytes();return [o,int(a.size)]
    for A in lods:
        q=lambda x:np.clip(np.round(x*25000),-32767,32767);w=np.round(A[4]*255)
        moved=np.where(np.abs(A[7]).max((0,2))>2e-5)[0];fist=np.where(np.abs(A[5]).max(1)>2e-5)[0]
        head["lods"].append(dict(at=put(q(A[0]),"<i2"),way=put(np.round(A[1]*127),"i1"),part=put(A[2],"u1"),bones=put(A[3],"u1"),weights=put(w,"u1"),dark=put(np.round(A[6]*255),"u1"),arm=put(q(np.where(A[2]==7,-1,np.minimum(np.where(((armu(A[0])[1]<.14)&(np.abs(A[0][:,2])>.17)&(armu(A[0])[0]>.02)&(aside(A[0])|((A[2]!=3)&(A[0][:,1]>.22))))|(np.abs(A[0][:,2])>.33),armu(A[0])[0],-1),1.3))),"<i2"),fistOf=put(fist,"<u2"),fist=put(q(A[5][fist]),"<i2"),faceOf=put(moved,"<u2"),faces=[put(q(d[moved]),"<i2") for d in A[7]],index=put(A[8],"<u2")))
    h=json.dumps(head,separators=(",",":")).encode();h+=b" "*(-(len(h)+4)%4);open(name,"wb").write(len(h).to_bytes(4,"little")+h+blob);print(name,len(blob)//1024,"kB")
if __name__=="__main__":
    A=join(assemble());B=far(A);print("dichtbij",len(A[0]),len(A[8]),"ver",len(B[0]),len(B[8]))
    j={k:[round(float(x),4) for x in v] for k,v in dict(hip=hip,knee=knee,ankle=ankle,toe=toe,shoulder=sho,elbow=elb,wrist=wri,neck=J("neck"),head=J("head")).items()}
    save([A,B],"mens.bin",dict(joints=j,eyes=np.round(EY,4).tolist(),flesh=FLESH,hem=dict(sleeve=SLEEVE,shirt=SHIRT,shorts=SHORTS,sock=SOCK)))
