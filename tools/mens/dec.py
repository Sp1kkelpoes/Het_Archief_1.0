import bpy,numpy as np
d=np.load("full.npz");at,t,p=d["at"],d["t"],d["p"];tp=p[t[:,0]].copy()
# Skin is one sheet: 0, 1 and 2 belong together.
O=[];T=[];Pn=[];n=0
from collections import defaultdict
for group,ratio in (((0,1,2),.2),((3,),.2),((4,),.2),((5,),.5),((6,),.16)):
    f=t[np.isin(tp,group)];u=np.unique(f);m=np.full(len(at),-1);m[u]=np.arange(len(u))
    me=bpy.data.meshes.new("a");me.from_pydata(at[u].tolist(),[],m[f].tolist());ob=bpy.data.objects.new("a",me);bpy.context.collection.objects.link(ob)
    md=ob.modifiers.new("d","DECIMATE");md.ratio=ratio;ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();ev.calc_loop_triangles()
    q=np.array([v.co[:] for v in ev.vertices]);tt=np.array([l.vertices[:] for l in ev.loop_triangles])
    if len(group)>1:
        a=u;k=np.array([p[a[((at[a]-x)**2).sum(1).argmin()]] for x in q])
    else: k=np.full(len(q),group[0])
    O.append(q);T.append(tt+n);Pn.append(k);n+=len(q)
np.savez("less.npz",at=np.concatenate(O),t=np.concatenate(T),p=np.concatenate(Pn))
