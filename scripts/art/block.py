"""Blender 4.3: original, metre-scale game assets. Run from the repository root.
blender -b --factory-startup --python-exit-code 1 -P scripts/art/block.py
"""
import bpy, bmesh, os, random
from math import sin, cos, pi, atan2, acos, sqrt, exp, radians
from mathutils import Vector, Quaternion, Euler
from pathlib import Path

out=Path(os.environ.get('TW_ART_DIR','build/block'))
out.mkdir(exist_ok=True,parents=True)
scene=bpy.context.scene
scene.render.fps=30
random.seed(321)
tau=pi*2
def reset():
    global points,faces,slots,weights,uv,palette
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global scene
    scene=bpy.context.scene
    scene.render.fps=30
    points=[]; faces=[]; slots=[]; weights=[]; uv=[]; palette={}
def material(name,color,r=.75,m=0):
    mat=bpy.data.materials.new(name)
    palette[name]=mat
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    bs.inputs['Roughness'].default_value=r
    bs.inputs['Metallic'].default_value=m
    return name
def point(p,b):
    points.append((p[0],-p[1],p[2]))
    weights.append(b if not callable(b) else b(*p))
    return len(points)-1
def face(ix,mat,coords=None):
    faces.append(ix); slots.append(mat)
    uv.append(coords or [(points[i][0],points[i][1]) for i in ix])
def signed(x,e): return (-1 if x<0 else 1)*abs(x)**e
def loft(mat,b,rows,n=24,e=1,warp=None,xf=None):
    prev=None; v=0
    for j,(z,w,d,x,y) in enumerate(rows):
        ring=[]
        for i in range(n):
            a=tau*i/n
            p=(x+w*signed(cos(a),e),y+d*signed(sin(a),e),z)
            if warp:p=warp(*p,a,j)
            if xf:p=xf(p)
            ring.append(point(p,b))
        if prev:
            v2=v+abs(z-rows[j-1][0])
            for i in range(n):
                k=(i+1)%n
                l=i/n; h=(i+1)/n
                face([prev[i],prev[k],ring[k],ring[i]],mat,[(l,v),(h,v),(h,v2),(l,v2)])
            v=v2
        else: face(ring[::-1],mat)
        prev=ring
    face(prev,mat)
def transform(c,rot):
    R=Euler(rot).to_matrix()
    return lambda p: Vector(c)+R@Vector(p)
def oval(mat,b,c,r,n=12,k=8,rot=(0,0,0),e=1):
    rows=[]
    for i in range(k+1):
        a=(i/k-.5)*3.07
        rows.append((r[2]*signed(sin(a),e),r[0]*cos(a)**e,r[1]*cos(a)**e,0,0))
    loft(mat,b,rows,n,e,xf=transform(c,rot))
def box(mat,b,c,d,rot=(0,0,0),e=.18):
    oval(mat,b,c,[v/2 for v in d],12,6,rot,e)
def line(mat,b,path,r,n=6):
    prev=None
    for j,p in enumerate(path):
        t=(Vector(path[min(j+1,len(path)-1)])-Vector(path[max(0,j-1)])).normalized()
        if j==0: u=t.orthogonal().normalized()
        v=t.cross(u).normalized();u=v.cross(t).normalized()
        ring=[point(Vector(p)+r*(cos(i*tau/n)*u+sin(i*tau/n)*v),b) for i in range(n)]
        if prev:
            for i in range(n):
                k=(i+1)%n
                face([prev[i],prev[k],ring[k],ring[i]],mat)
        else:face(ring[::-1],mat)
        prev=ring
    face(prev,mat)
def occlusion(data,reach):
    """Bake short-range occlusion into linear vertex colors, no lightmap sampler."""
    from mathutils.bvhtree import BVHTree
    data.update()
    tree=BVHTree.FromPolygons(points,faces)
    colors=data.color_attributes.new(name='Contact',type='BYTE_COLOR',domain='POINT')
    # Cosine-weighted Fibonacci hemisphere.
    samples=20
    rays=[]
    for i in range(samples):
        q=(i+.5)/samples
        rays.append(Vector((sqrt(q)*cos(2.399963*i),sqrt(q)*sin(2.399963*i),sqrt(1-q))))
    for i,v in enumerate(data.vertices):
        n=v.normal
        orient=n.to_track_quat('Z','Y')
        origin=v.co+n*.001
        blocked=0.
        for ray in rays:
            distance=tree.ray_cast(origin,orient@ray,reach)[3]
            if distance is not None:blocked+=1-distance/reach
        factor=max(.25,1-.94*blocked/samples)
        colors.data[i].color=(factor,factor,factor,1)
def mesh(name,arm=None):
    data=bpy.data.meshes.new(name)
    data.from_pydata(points,[],faces); data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    for m in palette.values():data.materials.append(m)
    tex=data.uv_layers.new(name='Tailor')
    indices={m:i for i,m in enumerate(palette)}
    for poly,slot,coords in zip(data.polygons,slots,uv):
        poly.material_index=indices[slot];poly.use_smooth=True
        for i,p in zip(poly.loop_indices,coords):tex.data[i].uv=p
    bm=bmesh.new();bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(data);bm.free()
    occlusion(data,.115 if arm else .47)
    if arm:
        groups={bone.name:obj.vertex_groups.new(name=bone.name) for bone in arm.data.bones}
        for i,b in enumerate(weights):
            for joint,w in ({b:1} if isinstance(b,str) else b).items():
                if w>0:groups[joint].add([i],w,'REPLACE')
        obj.parent=arm
        obj.modifiers.new('Deform','ARMATURE').object=arm
    print(name,len(points),'vertices',len(faces),'faces')
    return obj
def save(name,anim=False):
    bpy.ops.export_scene.gltf(filepath=str((out/(name+'.glb')).resolve()),export_format='GLB',
        export_animations=anim,export_animation_mode='ACTIONS',export_force_sampling=True,
        export_skins=anim,export_vertex_color='ACTIVE',export_yup=True,export_texcoords=True,export_normals=True)
def blend(a,b,t):
    t=min(1,max(0,t));t=t*t*(3-2*t)
    return {a:1-t,b:t}
def skeleton():
    ad=bpy.data.armatures.new('StreetRig')
    arm=bpy.data.objects.new('StreetRig',ad);scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,parent,x,y,z):
        a=ad.edit_bones.new(name);a.head=(x,-y,z);a.tail=(x,-y,z+.1)
        if parent:a.parent=ad.edit_bones[parent]
    bone('Pelvis',None,0,0,.937)
    bone('Spine','Pelvis',0,0,1.08)
    bone('Head','Spine',0,0,1.535)
    for s,L in [(-1,'L'),(1,'R')]:
        bone('Thigh'+L,'Pelvis',s*.101,0,.937)
        bone('Shin'+L,'Thigh'+L,s*.108,.014,.506)
        bone('Foot'+L,'Shin'+L,s*.116,0,.085)
        bone('Arm'+L,'Spine',s*.205,0,1.447)
        bone('Elbow'+L,'Arm'+L,s*.263,-.038,1.154)
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm
def motion(arm):
    arm.animation_data_create()
    for name,N,pace in [('Idle',96,0),('Walk',30,1),('Run',20,2)]:
        action=bpy.data.actions.new(name)
        arm.animation_data.action=action
        scene.frame_start=0;scene.frame_end=N
        for f in range(N+1):
            a=tau*f/N
            def pose(b,x=0,y=0,z=0):
                p=arm.pose.bones[b]
                p.rotation_quaternion=Euler((x,z,-y)).to_quaternion()
                p.keyframe_insert(data_path='rotation_quaternion',frame=f)
            idle=pace==0;run=pace==2
            bob=.002*sin(a) if idle else (-.069 if run else -.039)-(.038 if run else .023)*cos(2*a)
            root=arm.pose.bones['Pelvis']
            root.location=(.006*sin(a) if idle else .017*sin(a),bob,0)
            root.keyframe_insert(data_path='location',frame=f)
            pose('Pelvis',z=(.012 if idle else .066)*cos(a))
            pose('Spine',(.018*sin(a) if idle else .19 if run else .043),.021*sin(a),(-.038 if idle else -.17)*cos(a))
            pose('Head',.013*cos(a)-(.14 if run else 0),0,.105*sin(a) if idle else .09*cos(a))
            for s,L in [(-1,'L'),(1,'R')]:
                q=a if s==1 else a+pi
                if idle:
                    pose('Thigh'+L);pose('Shin'+L);pose('Foot'+L)
                else:
                    # Two-link sagittal IK. Linear rearward stance and eased swing.
                    u=(q/tau)%1; stance=.365 if run else .5
                    length=.70 if run else .665
                    t=(u-stance)/(1-stance)
                    reach=length*(.5-u/stance if u<stance else t*t*(3-2*t)-.5)
                    lift=0 if u<stance else (.315 if run else .125)*sin(pi*t)**2*(1+.44*cos(pi*t))
                    down=.852+bob-lift
                    bend=acos(min(1,sqrt(reach**2+down**2)/.852))
                    thigh=-atan2(reach,down)-bend+.032
                    knee=2*bend-.065
                    pose('Thigh'+L,thigh);pose('Shin'+L,knee)
                    pitch=0 if u<stance else (.92 if run else .43)*sin(pi*t)**2*(1+cos(pi*t))
                    pose('Foot'+L,-thigh-knee+pitch)
                swing=.022*sin(q) if idle else (.63 if run else .34)*cos(q)
                pose('Arm'+L,swing+(.38 if run else .07),-s*.022)
                pose('Elbow'+L,-1.14 if run else -.18 if idle else -.29+.08*sin(q))
        for curve in action.fcurves:
            for k in curve.keyframe_points:k.interpolation='LINEAR'
    arm.animation_data.action=None
    for p in arm.pose.bones:p.matrix_basis.identity()
    scene.frame_set(0)
def outfit(role):
    hero=role=="courier"
    woman=role=="resident"
    reset(); arm=skeleton()
    skin=material('Skin','995e44',.55);hair=material('Hair','191616',.93)
    fabric=material('Shirt','333941',.84);rib=material('Rib','181b20',.92)
    pants=material('Pants','25282e',.87);sole=material('Ivory','dad4be',.64)
    gold=material('Brass','d9a456',.27,.7);bag=material('Canvas','514f42',.7)
    leather=material('Leather','17191b',.36); cap=material('Peak','14171e',.72)
    H='Head';T='Spine';P='Pelvis'
    # Neck, cranial vault and jaw, with eye sockets and cheek planes.
    loft(skin,T,[(1.42,.091,.08,0,0),(1.53,.063,.065,0,0),(1.64,.062,.06,0,.01)])
    def skull(x,y,z,a,j):
        front=max(0,sin(a))**3
        return x,y+front*(.006*cos(x*75)*exp(-((z-1.68)/.027)**2)-.006*exp(-((z-1.674)/.011)**2)),z
    loft(skin,H,[(z,w,d,0,y) for z,w,d,y in [
        (1.556,.025,.022,.083),(1.567,.047,.053,.059),(1.59,.063,.076,.032),(1.61,.072,.087,.019),
        (1.639,.077,.094,.011),(1.655,.081,.097,.006),(1.677,.079,.099,.003),
        (1.692,.081,.104,.003),(1.72,.084,.103,0),(1.748,.079,.09,-.006),
        (1.772,.063,.069,-.009),(1.786,.038,.048,-.011),(1.792,.005,.005,-.01)]],32,.9,skull)
    loft(skin,H,[(1.632,.016,.008,0,.109),(1.64,.019,.017,0,.115),(1.65,.013,.02,0,.113),(1.689,.009,.009,0,.101)],16)
    for s in (-1,1):
        oval(skin,H,(s*.081,-.002,1.645),(.015,.018,.031))
        oval(skin,H,(s*.093,-.002,1.646),(.005,.01,.019))
        oval(sole,H,(s*.033,.092,1.672),(.014,.006,.0048))
        oval(hair,H,(s*.033,.097,1.672),(.005,.003,.005))
        line(hair,H,[(s*.013,.105,1.684),(s*.04,.096,1.69),(s*.06,.079,1.685)],.004)
        if not woman:line(hair,H,[(s*.002,.111,1.619),(s*.024,.106,1.616),(s*.033,.098,1.601)],.005)
    line(hair,H,[(-.024,.106,1.606),(0,.111,1.603),(.024,.106,1.606)],.0018)
    if not woman:loft(hair,H,[(1.544,.02,.029,0,.08),(1.554,.048,.055,0,.059),(1.578,.065,.072,0,.041),(1.603,.076,.091,0,.015),(1.639,.081,.084,0,0)],28,.83,
        lambda x,y,z,a,j:(x,y,z-min(.056,.015*j)*max(0,sin(a))**.52))
    oval(hair,H,(0,-.013,1.699),(.086,.099,.092),24,12)
    if woman:
        oval(hair,H,(0,-.072,1.738),(.103,.112,.129),20,12)
        oval(hair,H,(0,-.148,1.816),(.072,.065,.062),18,10)
        for s in [-1,1]:
            for j in range(4):
                line(hair,H,[(s*.075,-.041,1.729),(s*(.072+j*.006),-.041+j*.012,1.648),(s*.085,.022+j*.011,1.571),(s*.076,.046+j*.01,1.541)],.009)
    elif role=="contact":
        oval(rib,H,(0,-.011,1.741),(.098,.121,.106),24,12,e=.81)
        loft(rib,H,[(1.677,.096,.119,0,-.01),(1.688,.103,.124,0,-.01),(1.735,.101,.124,0,-.01),(1.739,.097,.12,0,-.01)],32)
        box(gold,H,(0,.115,1.71),(.036,.004,.013))
    elif role=="local":
        oval(hair,H,(0,-.012,1.751),(.095,.113,.083),20,10,e=.84)
    else:
        loft(cap,H,[(1.699,.091,.114,0,-.002),(1.715,.094,.116,0,-.003),(1.755,.093,.112,0,-.004),(1.788,.079,.092,0,-.004),(1.804,.05,.064,0,0),(1.812,.004,.004,0,0)],32,.9)
        oval(cap,H,(0,.124,1.697),(.086,.068,.0055),24,6,(-.08,0,0),.74)
        oval(cap,H,(0,0,1.812),(.009,.009,.006))
        for a in range(6):
            q=a*pi/3
            line(rib,H,[(w*cos(q),d*sin(q)-.004,z) for w,d,z in [(.094,.117,1.71),(.094,.113,1.755),(.08,.093,1.788),(.05,.066,1.805),(0,0,1.813)]],.0017)
        box(leather,H,(0,-.119,1.71),(.089,.005,.015));box(gold,H,(.028,-.122,1.71),(.016,.005,.012))
        for x in (-.011,.011):line(sole,H,[(x-.011,.112,1.768),(x,.113,1.731),(x+.011,.113,1.768)],.0035)
    # Rib hem, cloth tension folds, kangaroo pocket, double hood and drawcords.
    trunk=lambda x,y,z:blend(P,T,(z-.967)/.192)
    def crease(x,y,z,a,j):
        g=.004*sin(a*7+z*22)+.003*cos(a*11-z*15)
        g+=.008*sin(z*112+2*sin(3*a+z*6))*exp(-((z-1.066)/.119)**2)
        return x+g*cos(a),y+g*sin(a),z+.008*sin(3*a+z*9)
    rows=[(.909,.2,.14),(.975,.197,.136),(1,.216,.151),(1.029,.222,.155),(1.05,.209,.144),(1.068,.222,.153),(1.084,.207,.14),(1.108,.217,.15),(1.126,.201,.141),(1.156,.207,.142),(1.19,.19,.138),(1.25,.193,.141),(1.31,.205,.148),(1.38,.219,.147),(1.425,.232,.13),(1.465,.234,.116),(1.492,.204,.103),(1.529,.094,.08)]
    loft(fabric,trunk,[(z,w,d,0,.001) for z,w,d in rows],40,.9,crease)
    loft(rib,P,[(z,.197,.139,0,0) for z in (.868,.898,.944)],32,.88)
    loft(fabric,trunk,[(.964,.155,.021,0,.131),(1.001,.161,.022,0,.134),(1.065,.133,.021,0,.14),(1.138,.081,.017,0,.138)],24,.49)
    if not hero:line(rib,T,[(0,.163,1.02),(0,.155,1.23),(0,.155,1.39),(0,.142,1.459)],.004)
    loft(fabric,T,[(1.282,.045,.024,0,-.156),(1.31,.112,.034,0,-.158),(1.38,.151,.06,0,-.163),(1.44,.166,.078,0,-.145),(1.473,.15,.077,0,-.134),(1.52,.125,.055,0,-.091),(1.554,.089,.042,0,-.072)],32,.83,crease)
    for j in range(3):
        line(fabric,T,[(.134*cos(i*pi/28),-.065-.135*sin(i*pi/28),1.521-.017*j-(.144+.007*j)*sin(i*pi/28)**3) for i in range(29)],.018)
    for s,L in [(-1,'L'),(1,'R')]:
        line(fabric,T,[(s*.13,-.11,1.501),(s*.127,0,1.519),(s*.082,.087,1.497),(s*.012,.119,1.44)],.028,12)
        line(rib,T,[(s*.061,.123,1.471),(s*.051,.159,1.391),(s*.055,.163,1.298+s*.016)],.004)
        line(gold,T,[(s*.055,.163,1.298+s*.016),(s*.055,.163,1.275+s*.016)],.0045)
        sleeve=lambda x,y,z:blend('Elbow'+L,'Arm'+L,(z-1.084)/.14)
        sleeveRows=[(.881,.043,.27,.039),(.93,.048,.272,.024),(.96,.066,.275,.017),(.976,.071,.277,.012),(.995,.061,.277,.005),(1.02,.072,.277,0),(1.055,.067,.278,-.012),(1.1,.076,.275,-.023),(1.137,.068,.269,-.032),(1.16,.081,.266,-.036),(1.18,.074,.265,-.032),(1.21,.085,.263,-.029),(1.25,.076,.26,-.026),(1.34,.087,.244,-.013),(1.4,.093,.228,-.009),(1.452,.085,.212,0),(1.484,.064,.201,0),(1.497,.03,.192,0)]
        loft(fabric,sleeve,[(z,r,r*1.04,s*x,y) for z,r,x,y in sleeveRows],20,1,crease)
        E='Elbow'+L
        loft(rib,E,[(.88,.044,.044,s*.27,.04),(.925,.055,.055,s*.272,.025),(.939,.054,.055,s*.272,.024)],18)
        oval(skin,E,(s*.27,.043,.837),(.028,.045,.068),14,8)
        for j in range(4):
            yy=.075-.021*j;l=[.066,.074,.067,.053][j]
            line(skin,E,[(s*.27,yy,.81),(s*.272,yy,.777),(s*.262,yy,.8-l),(s*.249,yy+.003,.792-l)],.0105,8)
        line(skin,E,[(s*.256,.057,.854),(s*.243,.08,.823),(s*.237,.086,.786)],.014,9)
        # Stacked denim, weighted across the knee and hip.
        def leg(x,y,z):
            if z>.819:return blend('Thigh'+L,P,(z-.819)/.171)
            return blend('Shin'+L,'Thigh'+L,(z-.438)/.144)
        jeans=[(.115,.068,.071),(.147,.076,.074),(.168,.073,.074),(.186,.084,.08),(.212,.068,.073),(.235,.079,.074),(.25,.073,.07),(.327,.076,.08),(.402,.077,.086),(.445,.076,.081),(.468,.085,.089),(.49,.079,.081),(.524,.09,.094),(.547,.079,.083),(.607,.089,.101),(.732,.095,.115),(.811,.098,.124),(.895,.1,.126),(.966,.092,.113)]
        loft(pants,leg,[(z,w,d,s*(.116-.019*z),.016*exp(-((z-.5)/.13)**2)) for z,w,d in jeans],20,.95,crease)
        line(rib,leg,[(s*(.116-.019*z+w),-.004,z) for z,w,d in jeans],.0025)
        F='Foot'+L;x=s*.116
        loft(sole,F,[(.004,.059,.142,x,.06),(.018,.064,.149,x,.06),(.047,.064,.148,x,.06)],20,.58)
        loft(leather,F,[(.046,.064,.148,x,.06),(.079,.062,.145,x,.058),(.097,.06,.126,x,.04),(.13,.059,.085,x,-.003),(.163,.056,.067,x,-.004)],24,.68)
        for j in range(5):line(sole,F,[(x-.035,.143-j*.013,.106+j*.008),(x+.035,.137-j*.013,.109+j*.008)],.0026)
        box(sole,F,(x,-.087,.077),(.069,.009,.022))
    oval(pants,P,(0,-.005,.91),(.188,.098,.073),24,10,e=.8)
    # Messenger bag slung from left shoulder to right hip.
    if hero:
        strap=[(-.187,-.052,1.479),(-.164,-.137,1.455),(-.082,-.213,1.371),(.024,-.217,1.255),(.185,-.134,1.057),(.204,-.025,1.047),(.171,.109,1.081),(.031,.168,1.258),(-.15,.125,1.434),(-.187,.042,1.487),(-.187,-.052,1.479)]
        for i in range(5):
            line(bag if i in [1,2,3] else leather,T,[(x+.008*(i-2),y,z+.007*(i-2)) for x,y,z in strap],.006,6)
        xf=transform((.062,-.182,1.196),(0,.7,0))
        for mat,c,d in [(bag,(0,0,0),(.225,.094,.295)),(leather,(0,-.062,-.023),(.206,.05,.198)),(gold,(0,-.089,.031),(.17,.005,.004)),(gold,(-.075,-.092,.017),(.008,.008,.03)),(bag,(0,-.089,-.047),(.093,.006,.038))]:
            box(mat,T,xf(c),d,(0,.7,0),.3)
        for x in [-.011,.011]:line(gold,T,[xf((x-.011,-.094,-.037)),xf((x,-.094,-.057)),xf((x+.011,-.094,-.037))],.002)
    if woman:
        for i,(x,y,z) in enumerate(points):
            width=.82+.175*exp(-((z-.94)/.16)**2) if z<1.525 else 1
            points[i]=(x*width,y*(.88 if z<1.5 else 1),z)
    for i,(x,y,z) in enumerate(points):
        if weights[i]=='Head':
            points[i]=(x*1.085,y*1.06,1.55+(z-1.55)*1.045)
        elif z>.71:
            width=1-(.054 if woman else .114)*min(1,(z-.71)/.26)
            points[i]=(x*width,y,z)
    mesh(role.title(),arm);motion(arm)
    save(role,True)
for role in ['courier','contact','local','resident']:outfit(role)

def safehouse():
    reset()
    oak=material('Oak','694637',.47)
    seal=material('Oiled','34231d',.39)
    iron=material('Blackened','222224',.35,.59)
    piping=material('Piping','ad9068',.62)
    brass=material('Fittings','c19860',.28,.72)
    hide=material('Hide','362d29',.57)
    cloth=material('Quilt','4e6256',.92)
    throw=material('Throw','a38262',.96)
    paper=material('Linen','cfbda0',.88)
    slate=material('Slate','343a45',.82)
    def slab(m,x,y,z,w,d,h,rot=0,e=.16):box(m,None,(x,y,z),(w,d,h),(0,0,rot),e)
    def wire(m,pts,r):line(m,None,pts,r,8)
    # Bed dimensions and foot clearance follow the game collision hull.
    slab(seal,-2.7,2,.365,2.2,2.9,.25)
    slab(paper,-2.7,2,.592,2.13,2.84,.265,e=.27)
    slab(seal,-2.7,.485,.806,2.25,.125,1.055)
    for i in range(7):
        slab(hide,-3.634+.311*i,.581,1.02,.302,.116,.54,e=.28)
        for z in [.82,1.22]:oval(brass,None,(-3.634+.311*i,.644,z),(.011,.007,.011),8,4)
    for x in [-3.64,-1.76]:
        for y in [.73,3.27]:slab(seal,x,y,.22,.13,.13,.14)
    for i in range(4):
        oval([paper,paper,slate,cloth][i],None,(-2.7+(-1 if i%2==0 else 1)*(.49 if i<2 else .435),.9+i*.112,.914-i*.012),
            (.474 if i<2 else .397,.291,.127),32,14,(-.55+i*.08,.05*(-1)**i,.12*(-1)**i),.61)
    def drape(x,y):
        ripple=.012*sin(15*x+5*y)+.009*cos(8*x-17*y)+.017*sin(6*x+3*y)
        rise=.067*exp(-((y-1.64-.062*cos(5*x))/.106)**2)
        fall=max(0,abs(x)-1.059); foot=max(0,y-3.422)
        return (-2.7+x-(1 if x>0 else -1)*fall*.66,min(y,3.422)+foot*.34,
            .818+ripple+rise-.97*(fall**2+foot**2)**.5)
    def sheet(m,nu,nv,fn):
        prev=None
        for j in range(nv+1):
            row=[point(fn(i/nu,j/nv),None) for i in range(nu+1)]
            if prev:
                for i in range(nu):
                    face([prev[i],prev[i+1],row[i+1],row[i]],m,[(i/nu,(j-1)/nv),((i+1)/nu,(j-1)/nv),((i+1)/nu,j/nv),(i/nu,j/nv)])
            prev=row
    def duvet(u,v):
        x=2.76*u-1.38
        return drape(x,1.443+.071*cos(5*x)*(1-v)+2.31*v)
    sheet(cloth,72,66,duvet)
    for v in [.006,.039,.951,.993]:wire(piping,[duvet(i/72,v) for i in range(73)],.006)
    def runner(u,v):
        p=drape(2.724*u-1.362,2.56+.548*v+.2*u)
        return (p[0],p[1]+.006,p[2]+.029+.012*sin(v*24+u*9))
    sheet(throw,70,20,runner)
    for v in [.07,.11,.87,.93]:wire(seal,[runner(i/70,v) for i in range(71)],.006)
    # Nightstand and aged brass hardware.
    slab(seal,-4.34,.97,.432,.77,.74,.55)
    slab(oak,-4.34,.97,.715,.79,.76,.03)
    for z in [.329,.565]:
        slab(oak,-4.34,1.344,z,.713,.036,.218)
        wire(brass,[(-4.45,1.36,z),(-4.45,1.4,z),(-4.23,1.4,z),(-4.23,1.36,z)],.012)
    loft(brass,None,[(z,r,r,-4.34,.97) for z,r in [(.73,.138),(.77,.131),(.785,.06),(.815,.041),(.907,.078),(.984,.022),(1.075,.019)]])
    for z,r in [(1.053,.251),(1.366,.152)]:wire(seal,[(-4.34+r*cos(i*tau/40),.97+r*sin(i*tau/40),z) for i in range(41)],.007)
    # Drapes and curtain rod.
    wire(brass,[(-3.98,.218,3.208),(-.659,.218,3.208)],.021)
    for sign in (-1,1):
        def curtain(u,v):
            return (-2.3+sign*(1.195+u*.412+.065*sin(4*v)),.238+.049*sin(28*u+v)+.013*sin(v*8+u),1.16+2.04*v+.02*cos(u*18))
        sheet(slate,44,24,curtain)
        for i in range(6):
            x,y,z=curtain(i/5,1)
            wire(brass,[(x,.218+.036*sin(tau*j/12),3.192+.048*cos(tau*j/12)) for j in range(13)],.005)
    # Desk, rolling chair, books, mug and equipment.
    slab(oak,2.8,.65,.89,2.4,1,.08)
    for x in [1.7,3.9]:
        wire(iron,[(x,.22,.87),(x,.22,.182),(x,1.058,.182),(x,1.058,.87)],.034)
        wire(iron,[(x,.22,.25),(x,1.058,.83)],.016)
    slab(hide,2.8,1.53,.595,.56,.55,.123,e=.35)
    for i in range(4):
        slab(hide,2.8,1.756+.026*i,.714+.134*i,.568,.106,.153,e=.4)
    wire(iron,[(2.8,1.53,.22),(2.8,1.53,.566)],.043)
    for i in range(5):
        x=2.8+.326*cos(i*tau/5);y=1.53+.326*sin(i*tau/5)
        wire(iron,[(2.8,1.53,.32),(x,y,.224)],.022)
        oval(iron,None,(x,y,.201),(.045,.042,.051),10,6)
    for x in [2.51,3.09]:
        wire(iron,[(x,1.61,.55),(x,1.61,.846)],.016)
        slab(hide,x,1.514,.845,.071,.305,.044,e=.45)
    for i in range(4):
        slab([slate,seal,paper,cloth][i],3.705,.402,.95+.049*i,.307,.372,.048,.035*i)
    loft(paper,None,[(z,r,r,1.847,.86) for z,r in [(.93,.06),(1.11,.07),(1.11,.062),(1.048,.057)]],16)
    wire(paper,[(1.79,.86,1.087),(1.727,.86,1.074),(1.729,.86,.995),(1.79,.86,.976)],.01)
    wire(iron,[(2.002,.589,.955),(1.974,.278,.934),(2.105,.199,.932),(2.894,.181,.932),(3.17,.428,.94)],.006)
    for x in [1.823,3.783]:
        slab(iron,x,.301,1.164,.25,.201,.465,e=.25)
        for z,r in [(1.079,.089),(1.294,.047)]:
            oval(slate,None,(x,.409,z),(r,.02,r),16,8)
            oval(iron,None,(x,.427,z),(r*.47,.012,r*.47),16,8)
    for row in range(5):
        for col in range(12):
            # One quad per key.
            x=2.069+col*.042;y=.447+row*.042
            face([point((x+dx,y+dy,.965),None) for dx,dy in [(0,0),(.037,0),(.037,.036),(0,.036)]],iron)
    # Sideboard and a compact hi-fi stack against the back wall.
    slab(seal,.195,.451,.602,2.13,.753,.856)
    slab(oak,.195,.451,1.042,2.18,.786,.074)
    for x in [-.314,.708]:
        for j in range(3):
            z=.337+.257*j
            slab(oak,x,.84,z,.993,.046,.232)
            wire(brass,[(x-.118,.86,z),(x-.118,.915,z),(x+.118,.915,z),(x+.118,.86,z)],.014)
    slab(iron,.14,.446,1.169,.81,.399,.18)
    for x in [-.169,.44]:oval(brass,None,(x,.66,1.17),(.053,.022,.053))
    for i in range(7):slab([slate,cloth,throw,seal][i%4],.786+.054*i,.463,1.272,.048,.323,.389)
    for x in [.391,2.824]:
        slab(seal,x,.006,2.105,1.196,.024,1.498)
    mesh('Room')
    save('room')
safehouse()

def fastback():
    reset()
    paint=material('Enamel','93282a',.215,.54)
    rubber=material('Rubber','15161a',.81)
    trim=material('Trim','222429',.33,.38)
    alloy=material('Alloy','a4a6ac',.28,.74)
    glass=material('Tint','132131',.125,.52)
    head=material('LED','f8f4dd',.15)
    tail=material('Brake','ff1b0a',.17)
    def beam(m,points,r):line(m,None,points,r,8)
    def block(m,c,d):box(m,None,c,d,e=.22)
    # Sections along the wheelbase. Roof and shoulders taper independently.
    def body(m,sections,e):
        loft(m,None,[(x,w,(top-base)*.5,0,(top+base)*.5) for x,w,base,top in sections],32,e,xf=lambda p:(p[2],p[0],p[1]))
    body(paint,[(-2.22,.68,.32,.78),(-2.179,.846,.254,.868),(-2.06,.9,.218,.919),(-1.53,.94,.203,.972),(-1.27,.938,.2,.978),(-.91,.908,.197,.956),(-.15,.90,.19,.911),(.8,.916,.19,.891),(1.32,.941,.202,.873),(1.567,.933,.206,.84),(1.928,.894,.219,.768),(2.14,.856,.235,.687),(2.23,.743,.277,.581)],.37)
    body(glass,[(-1.65,.782,.911,.975),(-1.33,.801,.91,1.108),(-.91,.78,.865,1.304),(-.627,.783,.862,1.37),(.237,.781,.847,1.353),(.521,.795,.813,1.226),(1.044,.812,.81,.899)],.49)
    body(paint,[(-1.002,.56,1.26,1.284),(-.776,.675,1.298,1.377),(-.58,.704,1.35,1.417),(-.24,.704,1.357,1.43),(.209,.685,1.34,1.401),(.345,.656,1.288,1.34)],.42)
    for side in (-1,1):
        def rail(m,path,r):beam(m,[(x,side*y,z) for x,y,z in path],r)
        rail(paint,[(-1.64,.777,.936),(-1.132,.736,1.177),(-.756,.663,1.34),(-.58,.658,1.379),(.227,.648,1.365),(.45,.697,1.281),(1.059,.789,.877)],.034)
        rail(trim,[(-.45,.793,.906),(-.505,.772,1.168),(-.573,.683,1.342)],.046)
        rail(alloy,[(-1.496,.809,.966),(-.521,.824,.92),(.521,.824,.897),(1.026,.829,.856)],.01)
        rail(trim,[(-.748,.905,.785),(-.757,.915,.343),(-.704,.906,.303),(.73,.909,.309),(.847,.926,.765)],.008)
        rail(paint,[(-.52,.907,.732),(-.343,.914,.734)],.02)
        rail(trim,[(-1,.919,.204),(.96,.919,.204)],.041)
        rail(trim,[(.681,.802,.951),(.633,1,.988)],.038)
        oval(paint,None,(.654,side*1.026,1.019),(.108,.128,.058),14,8)
        rail(trim,[(2.208,.379,.611),(2.193,.615,.614),(2.081,.799,.639),(1.849,.879,.699)],.069)
        rail(head,[(2.224,.392,.638),(2.214,.626,.64),(2.102,.835,.673),(1.85,.9,.721)],.025)
        rail(head,[(2.22,.494,.588),(2.193,.655,.582),(2.086,.845,.618)],.012)
        rail(tail,[(-2.224,.063,.733),(-2.22,.698,.746),(-2.118,.859,.762),(-1.972,.906,.786)],.027)
        rail(tail,[(-2.222,.412,.666),(-2.212,.732,.685),(-2.123,.851,.71)],.019)
        for x in [-1.396,1.389]:
            rail(trim,[(x+.382*cos(i*pi/24),.928,.348+.382*sin(i*pi/24)) for i in range(25)],.024)
            # Wheel wells sit proud of the fenders to avoid intersecting bodywork.
            for m,r,w,y in [(rubber,.353,.228,.855),(trim,.256,.029,.971),(alloy,.222,.021,.983),(trim,.198,.018,.991),(alloy,.052,.029,1.015)]:
                loft(m,None,[(-w/2,r*.946,r*.946,0,0),(-w*.29,r,r,0,0),(w*.29,r,r,0,0),(w/2,r*.946,r*.946,0,0)],32,xf=lambda p:(p[0]+x,(y+p[2])*side,.353+p[1]))
        rail(alloy,[(-2.189,.623,.308),(-2.257,.623,.308)],.074)
    block(trim,(2.212,0,.457),(.064,1.105,.245))
    for i in range(4):block(alloy,(2.247,0,.383+i*.044),(.011,.952,.009))
    block(trim,(2.126,0,.23),(.175,1.672,.057))
    block(trim,(-2.137,0,.921),(.14,1.754,.041))
    block(trim,(-2.204,0,.348),(.107,1.656,.112))
    block(alloy,(-2.235,0,.53),(.024,.321,.136))
    mesh('Fastback')
    save('fastback')
fastback()
