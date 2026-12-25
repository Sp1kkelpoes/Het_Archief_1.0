import numpy as np, os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),"mh")
def load():
    V=[];T=[];G={};g=None
    for l in open(os.path.join(D,"base.obj"),encoding="utf8"):
        if l[:2]=="v ": V.append([float(x) for x in l.split()[1:4]])
        elif l[:3]=="vt ": T.append([float(x) for x in l.split()[1:3]])
        elif l[:2]=="g ": g=l.split()[1]; G.setdefault(g,[])
        elif l[:2]=="f ": G[g].append([tuple(int(a)-1 for a in p.split("/")[:2]) for p in l.split()[1:]])
    return np.array(V),np.array(T),G
def target(n):
    i=[];d=[]
    for l in open(os.path.join(D,n+".target"),encoding="utf8"):
        p=l.split()
        if len(p)==4 and p[0]!="#": i.append(int(p[0]));d.append([float(x) for x in p[1:]])
    return np.array(i),np.array(d)
def mix(V,**w):
    o=V.copy()
    for n,k in w.items():
        i,d=target(n.replace("_","-"));o[i]+=d*k
    return o
