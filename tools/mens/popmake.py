# The body for SNIJZAAL: one closed skin with shorts pressed out of it, a map of how deep every spot
# lies under that skin, and the points inside that carry the weight. Makes pop.bin.
import sys;sys.argv=["x"]
from mhmake import *
from scipy.spatial import cKDTree
K=1.08
face=0;Q=bP+FD[face][bI];N=normals(Q,bT);M=nbr(len(Q),bF)
# Shorts belong to the skin here: smooth what is under them, press it out, with a hem.
top,hem=.05,-.31
u_,off_,_,_=armu(Q);on=(Q[:,1]<top)&(Q[:,1]>hem)&(np.abs(Q[:,2])<.31)&~((off_<.1)&(u_>.05)&(np.abs(Q[:,2])>.2))
near=on.astype(float);S=Q.copy()
for _ in range(26): S+=((M@S)-S)*.55*near[:,None]
Ns=normals(S,bT);push=.006+.026*sm(-.05,-.28,S[:,1])*sm(.0,.1,np.abs(S[:,2]))
S=S+Ns*(push*near)[:,None]
for _ in range(3): S+=((M@S)-S)*.4*near[:,None]
Q=np.where(on[:,None],S,Q)
# Eyes: closed balls that sit in their sockets.
def ball(c,r,n=14,m=9):
    P2=[[0,0,1]];
    for i in range(1,m):
        a=np.pi*i/m
        for j in range(n): b=2*np.pi*j/n;P2.append([np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)])
    P2.append([0,0,-1]);P2=np.array(P2)[:,[2,1,0]];F=[];e=len(P2)-1
    for j in range(n):
        F.append([0,1+(j+1)%n,1+j]);F.append([e,1+(m-2)*n+j,1+(m-2)*n+(j+1)%n])
        for i in range(m-2): a=1+i*n+j;b=1+i*n+(j+1)%n;F.append([a,b,b+n,a+n])
    v=c+P2*r;t=tris(F);nn=normals(v,t)
    if ((v-c)*nn).sum()<0: F=[f[::-1] for f in F]
    return v,F
ex=EY[face];c=np.array(ex[:3]);r=ex[3]
parts=[(Q,bF,np.where(on,1,0),np.argmax(np.stack([np.where(bw[0]==b,bw[1],0).sum(1) for b in range(15)],1),1),cav)]
for s in(1,-1):
    v,F=ball(c*[1,1,s],r*.985);parts.append((v,F,np.full(len(v),2),np.full(len(v),2),np.full(len(v),.5)))
n=0;at=[];tr=[];pa=[];bo=[];dk=[];way=[]
for v,F,p,b,d in parts:
    t=tris(F);at.append(v);way.append(normals(v,t));tr.append(t+n);n+=len(v);pa.append(p);bo.append(b);dk.append(d)
at=np.concatenate(at)*K;way=np.concatenate(way);tr=np.concatenate(tr);pa=np.concatenate(pa);bo=np.concatenate(bo);dk=np.concatenate(dk)
B=bT;V3=Q*K
print("dicht",len(at),len(tr))
# How deep: distance to the skin, inside or out, from many samples of it.
step=.0115;lo_=V3.min(0)-.03;dim=np.ceil((V3.max(0)+.03-lo_)/step).astype(int)
g=np.stack(np.meshgrid(*[lo_[k]+np.arange(dim[k])*step for k in range(3)],indexing="ij"),-1).reshape(-1,3)
a,b_,c_=V3[B[:,0]],V3[B[:,1]],V3[B[:,2]];w=np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.05,.475,.475],[.475,.05,.475],[.475,.475,.05]])
sp=np.concatenate([a*x+b_*y+c_*z for x,y,z in w]);sn=np.cross(b_-a,c_-a);sn/=np.maximum(np.linalg.norm(sn,axis=1,keepdims=True),1e-12);sn=np.tile(sn,(len(w),1))
tr_=cKDTree(sp);d,i=tr_.query(g,k=6,workers=4);side=np.zeros(len(g))
for k in range(6): side+=((g-sp[i[:,k]])*sn[i[:,k]]).sum(1)/(d[:,k]**2+1e-6)
sdf=np.where(side<0,-1,1)*d[:,0];sdf=sdf.reshape(dim)
print("raster",dim,dim.prod(),"inhoud liter",(sdf<0).sum()*step**3*1000)
# Points: spread evenly, closer together where he is thin.
rng=np.random.default_rng(7);from scipy.interpolate import RegularGridInterpolator
f=RegularGridInterpolator([lo_[k]+np.arange(dim[k])*step for k in range(3)],sdf,bounds_error=False,fill_value=.05)
cand=rng.uniform(V3.min(0),V3.max(0),(900000,3));dd=f(cand);ok=dd<-.006;cand=cand[ok];dd=-dd[ok]
order=np.argsort(-dd+rng.uniform(0,.02,len(dd)));pts=[];rad=[];cell={}
for q in order:
    p=cand[q];r=float(np.clip(.037+dd[q]*.5,.037,.078))
    if abs(p[2])>.4 : r=max(.031,r*.85)
    key=tuple((p//.07).astype(int));bad=False
    for x in(-1,0,1):
        for y in(-1,0,1):
            for z in(-1,0,1):
                for k in cell.get((key[0]+x,key[1]+y,key[2]+z),()):
                    if np.sum((pts[k]-p)**2)<((r+rad[k])*.5)**2: bad=True;break
                if bad:break
            if bad:break
        if bad:break
    if bad: continue
    cell.setdefault(key,[]).append(len(pts));pts.append(p);rad.append(r)
pts=np.array(pts);rad=np.array(rad);pb=bo[:len(Q)][cKDTree(V3).query(pts,k=1)[1]]
print("punten",len(pts),"per bot",np.bincount(pb,minlength=15))
head={}
blob=b""
def put(a,ty):
    global blob
    a=np.ascontiguousarray(a.astype(ty));blob+=b"\0"*(-len(blob)%4);o=len(blob);blob+=a.tobytes();return [o,int(a.size)]
q16=lambda x:np.clip(np.round(x*25000),-32767,32767)
head.update(at=put(q16(at),"<i2"),way=put(np.round(way*127),"i1"),part=put(pa,"u1"),bone=put(bo,"u1"),dark=put(np.round(dk*255),"u1"),index=put(tr,"<u2"),
 depth=put(np.clip(np.round(128+sdf.transpose(2,1,0)*1000),0,255),"u1"),dim=[int(x) for x in dim],low=[round(float(x),5) for x in lo_],step=step,
 points=put(q16(pts),"<i2"),size=put(np.round(rad*2000),"u1"),home=put(pb,"u1"),
 joints={k:[round(float(x)*K,4) for x in v] for k,v in dict(hip=hip,knee=knee,ankle=ankle,toe=toe,shoulder=sho,elbow=elb,wrist=wri,neck=J("neck"),head=J("head")).items()},eye=[round(float(x)*K,4) for x in ex],scale=K)
h=json.dumps(head,separators=(",",":")).encode();h+=b" "*(-(len(h)+4)%4);out=len(h).to_bytes(4,"little")+h+blob
open("pop.bin","wb").write(out);import zlib;print("pop.bin",len(out)//1024,"kB, ingepakt",len(zlib.compress(out))//1024,"zool",at[:,1].min(),"kruin",at[:,1].max())
