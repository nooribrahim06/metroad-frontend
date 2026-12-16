"""Build the DevAtlas train in Blender; export a web GLB and editable source.
Run: blender --background --factory-startup --python scripts/build-train-v4.py
No network assets or generated-image textures are used.
"""
import math
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/models/devatlas-train-v4.glb'
SOURCE = ROOT / 'docs/design/devatlas-train-v4.blend'
PREVIEW = ROOT.parent / 'output/blender-train-review-v4'

# This script runs in a dedicated background Blender, never the user's live scene.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def linear(v):
    return v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4

def material(name, color, metal=0, rough=.3, coat=0, emit=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    rgb = tuple(linear(int(color[i:i+2], 16) / 255) for i in (0,2,4))
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if 'Coat Weight' in p.inputs:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = .16
    if emit:
        p.inputs['Emission Color'].default_value = (*rgb, 1)
        p.inputs['Emission Strength'].default_value = emit
    return m

ivory = material('IvoryEnamel', 'E3DAC9', .2, .31, .7)
burgundy = material('CabBurgundy', '681A31', .22, .29, .8)
line_accent = material('AccentLivery', '681A31', .22, .29, .8)
gold = material('ChampagneTrim', 'BE995E', .8, .26)
glass = material('SmokedCabGlass', '101E2A', .05, .23, .65)
rubber = material('RubberSeals', '202225', 0, .6)
steel = material('BrushedSteel', '9B9C99', .88, .32)
chassis = material('ChassisGraphite', '34383A', .5, .46)
lamp = material('HeadlightGlow', 'FFF0CE', 0, .2, .35, 3)
red = material('TailMarker', 'A52B3C', .2, .3, .2)
lens_glass = material('HeadlightLens', '6E7E83', .12, .2, .7)
seam = material('PanelSeam', '77766D', .15, .5)
led = material('LedMatrix', 'EED7AB', 0, .4, 0, .4)
objects = []

def register(obj, mat):
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    objects.append(obj)
    return obj

def mesh(name, verts, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return register(obj, mat)

def box(name, loc, size, mat, bevel=.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new('Manufactured edge radius', 'BEVEL')
        b.width = bevel
        b.segments = 3
        o.modifiers.new('Weighted panel normals', 'WEIGHTED_NORMAL')
    return register(o, mat)

def tube(name, pts, radius, mat):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = radius
    c.bevel_resolution = 3
    s = c.splines.new('POLY')
    s.points.add(len(pts)-1)
    for p, xyz in zip(s.points, pts): p.co = (*xyz, 1)
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o.select_set(False)
    return register(o, mat)

# Cross sections define the cab's continuous sculpted surface.
sections = [(.34,.82,-3.00),(.45,.99,-3.23),(.7,1.08,-3.48),(1.0,1.12,-3.48),(1.35,1.14,-3.24),(1.8,1.14,-2.96),(2.25,1.12,-2.66),(2.65,1.06,-2.39),(2.95,.91,-2.21),(3.12,.86,-2.13),(3.20,.75,-2.10),(3.23,.67,-2.09)]

def profile(z, col):
    for i,(a,b) in enumerate(zip(sections, sections[1:])):
        if a[0] <= z <= b[0]:
            t=(z-a[0])/(b[0]-a[0]); h=b[0]-a[0]
            prev=sections[max(0,i-1)]; nxt=sections[min(len(sections)-1,i+2)]
            ma=(b[col]-prev[col])/(b[0]-prev[0])
            mb=(nxt[col]-a[col])/(nxt[0]-a[0])
            return (2*t**3-3*t*t+1)*a[col]+(t**3-2*t*t+t)*h*ma+(-2*t**3+3*t*t)*b[col]+(t**3-t*t)*h*mb
    return sections[0 if z < sections[0][0] else -1][col]

def front_y(x,z):
    w=max(.025,profile(z,1))
    return profile(z,2)+.23*(x/w)**2

# Closed smooth carriage: curved nose, true sides and rounded rear.
verts=[]; faces=[]; nz=94; ns=88
for k in range(nz):
    z=.34+(3.23-.34)*k/(nz-1)
    w=profile(z,1)
    for i in range(ns):
        if i < ns//2:
            a=-math.pi/2+math.pi*i/(ns//2-1)
            x=w*math.sin(a); y=front_y(x,z)
        else:
            a=math.pi/2-math.pi*(i-ns//2)/(ns//2-1)
            x=w*math.sin(a); y=4.5+.18*math.cos(a)
        verts.append((x,y,z))
for k in range(nz-1):
    for i in range(ns):
        j=(i+1)%ns
        faces.append((k*ns+i,k*ns+j,(k+1)*ns+j,(k+1)*ns+i))
faces.extend([tuple(reversed(range(ns))),tuple((nz-1)*ns+i for i in range(ns))])
body=mesh('Continuous aerodynamic cab and carriage',verts,faces,ivory)

# Curved surface patches follow the actual cab, rather than intersecting it.
def patch(name,cx,cz,hw,hh,offset,mat,power=3.1):
    n=80; rings=15
    v=[(cx,front_y(cx,cz)-offset,cz)]; f=[]
    for r in range(1,rings+1):
        q=r/rings
        for i in range(n):
            a=2*math.pi*i/n
            x=cx+hw*q*math.copysign(abs(math.cos(a))**(2/power),math.cos(a))
            z=cz+hh*q*math.copysign(abs(math.sin(a))**(2/power),math.sin(a))
            v.append((x,front_y(x,z)-offset,z))
    for i in range(n): f.append((0,1+i,1+(i+1)%n))
    for r in range(rings-1):
        start=1+r*n; nxt=start+n
        for i in range(n):
            j=(i+1)%n; f.append((start+i,nxt+i,nxt+j,start+j))
    return mesh(name,v,f,mat)

patch('Cab champagne perimeter',0,2.12,.944,.87,.018,gold,2.7)
patch('Burgundy cab mask',0,2.12,.93,.856,.025,burgundy,2.7)
patch('Windshield rubber gasket',0,2.19,.796,.663,.036,rubber,3.1)
patch('Panoramic curved windshield',0,2.19,.777,.645,.045,glass,3.1)
patch('Lower bumper livery',0,.5,.91,.11,.025,burgundy,3.4)
# A curved lower trim follows the nose; no rectangular access panel.
tube('Lower nose chrome edge',[(x,front_y(x,.65)-.015,.65) for x in [i*.045 for i in range(-20,21)]],.009,gold)
# Wiper arm, hinge and blade, attached to curved glass.
for name,coords,r in [('Wiper arm',[(.35,1.6),(.08,1.98),(-.22,2.48)],.013),('Wiper blade',[(-.22,2.48),(-.43,2.76)],.021)]:
    tube(name,[(x,front_y(x,z)-.08,z) for x,z in coords],r,rubber)

# Twin headlights with recessed black housings, metal bezels and glass lenses.
def disc(name,x,z,radius,depth,mat,offset):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=radius,depth=depth,location=(x,front_y(x,z)-offset,z),rotation=(math.pi/2,0,0))
    dx=(front_y(x+.002,z)-front_y(x-.002,z))/.004
    dz=(front_y(x,z+.002)-front_y(x,z-.002))/.004
    bpy.context.object.rotation_euler=Vector((dx,-1,dz)).normalized().to_track_quat('Z','Y').to_euler()
    o=bpy.context.object;o.name=name
    b=o.modifiers.new('Lens edge','BEVEL');b.width=.009;b.segments=3
    return register(o,mat)
for side in [-1,1]:
    patch('Recessed lamp surround',side*.878,1.34,.158,.278,.044,rubber,3)
    for z in [1.2,1.45]:
        disc('Headlight chrome bezel',side*.875,z,.103,.018,gold,.049)
        disc('Headlight glass lens',side*.875,z,.085,.018,lens_glass,.065)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1,location=(side*.875,front_y(side*.875,z)-.082,z))
        bulb=bpy.context.object;bulb.name='Headlight projector';bulb.scale=(.046,.017,.046);register(bulb,lamp)
    disc('Running marker',side*.83,.82,.028,.022,red,.035)
disc('Crown headlight bezel',0,2.94,.079,.025,gold,.06)
disc('Crown headlight lens',0,2.94,.059,.03,lamp,.079)

# Individual side windows, paired doors, gold pinstripe and recessed chassis.
for side in [-1,1]:
    for i,y in enumerate([-.9,.1,1.1,3.45]):
        box('Side window seal', (side*1.137,y,1.97),(.031,.82,.75),rubber,.065)
        box('Smoked passenger window',(side*1.157,y,1.97),(.02,.76,.69),glass,.055)
    for dy in [-.32,.32]:
        box('Double door panel',(side*1.146,2.35+dy,1.48),(.028,.61,1.97),steel,.027)
        box('Door glass',(side*1.17,2.35+dy,1.96),(.026,.43,.69),glass,.045)
        box('Door recessed handle',(side*1.19,2.35+dy*.18,1.39),(.022,.026,.19),rubber,.01)
    box('Side burgundy belt',(side*1.153,.87,1.25),(.025,6.9,.19),line_accent,.01)
    box('Side champagne pinstripe',(side*1.168,.87,1.11),(.018,6.9,.025),gold,.008)
box('Recessed underbody',(0,.65,.36),(1.89,7.15,.29),chassis,.1)
box('Roof HVAC fairing',(0,.92,3.14),(1.15,1.8,.19),ivory,.09)
for i in range(14): box('HVAC grille',(0,.26+i*.09,3.242),(.82,.025,.012),chassis,.003)
# Each wheel is a separate named mesh, animated by rolling distance in the browser.
for bi,y in enumerate([-1.3,3.3]):
    box('Bogie frame',(0,y,.32),(1.66,1.35,.22),chassis,.04)
    for ai,dy in enumerate([-.45,.45]):
        for side in [-1,1]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.25,depth=.14,location=(side*.83,y+dy,.25),rotation=(0,math.pi/2,0))
            o=bpy.context.object;o.name=f'Wheel_{bi}_{ai}_{side}';register(o,steel)
            bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.13,depth=.15,location=(side*.835,y+dy,.25),rotation=(0,math.pi/2,0))
            o=bpy.context.object;o.name='Wheel hub';register(o,chassis)
        box('Axle',(0,y+dy,.25),(1.6,.07,.07),chassis,.025)

# Normal orientation matters for the PBR cab and glTF's one-sided surfaces.
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
root=bpy.data.objects.new('DevAtlasTrain',None)
bpy.context.collection.objects.link(root)
for obj in objects: obj.parent=root;obj.select_set(True)
root.select_set(True)
OUT.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',use_selection=True,export_yup=True,export_apply=True)

# Editable studio and physically linear approach, retained in the .blend source.
scene=bpy.context.scene
scene.world.color=(.16,.16,.16)
scene.render.resolution_x=960;scene.render.resolution_y=800;scene.render.resolution_percentage=100
scene.render.film_transparent=False
scene.world.use_nodes=True
bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
bg.inputs[0].default_value=(.83,.80,.76,1);bg.inputs[1].default_value=.45

def area(name,loc,power,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,-1,1.5))-o.location).to_track_quat('-Z','Y').to_euler()
area('Large warm softbox',(4,-7,7),1400,5,(1,.92,.8))
area('Cool glass reflection',(-4,-3,5),1100,4,(.76,.86,1))
area('Roof strip',(1,5,7),1600,4,(1,.96,.86))
bpy.ops.object.camera_add(location=(5,-11,4.6))
camera=bpy.context.object;camera.name='StudioCamera';scene.camera=camera
camera.rotation_euler=(Vector((0,-.5,1.5))-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.lens=52
scene.frame_start=1;scene.frame_end=120;scene.render.fps=30
root.location=(0,0,0);root.keyframe_insert(data_path='location',frame=1)
root.location=(0,-5,0);root.keyframe_insert(data_path='location',frame=120)
if root.animation_data and root.animation_data.action:
    action=root.animation_data.action
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for key in curve.keyframe_points:key.interpolation='LINEAR'
scene.frame_set(1)
SOURCE.parent.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE))
PREVIEW.mkdir(parents=True,exist_ok=True)
scene.render.filepath=str(PREVIEW/'three-quarter.png')
bpy.ops.render.render(write_still=True)
camera.location=(0,-10,2.4);camera.rotation_euler=(Vector((0,-1,1.6))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(PREVIEW/'front.png')
bpy.ops.render.render(write_still=True)
print('EXPORTED',OUT,'BYTES',OUT.stat().st_size,'MESHES',len(objects),'SOURCE',SOURCE)
