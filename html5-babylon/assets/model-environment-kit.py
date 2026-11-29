"""Generate mobile environment models in Blender 4.x."""
import bpy, math, json, sys, random
from pathlib import Path
out=Path(sys.argv[sys.argv.index("--")+1]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
parts={}
def save(obj,key,scale,color):
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    obj.name=key;obj.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mesh=obj.data;mesh.calc_loop_triangles()
    mat=bpy.data.materials.new(key);mat.diffuse_color=(*color,1);mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=.72
    mesh.materials.append(mat)
    for poly in mesh.polygons:poly.use_smooth=True
    pos=[round(q,6) for v in mesh.vertices for q in (v.co.x,v.co.z,-v.co.y)]
    idx=[int(j) for tri in mesh.loop_triangles for j in tri.vertices]
    assert idx and len(idx)//3<=240 and max(idx)<len(pos)//3
    parts[key]={'positions':pos,'indices':idx}
    obj.location.x=len(parts)*2.3
def ell(key,scale,color,segments=10,rings=5,shape=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,radius=1)
    obj=bpy.context.object
    if shape:
        for v in obj.data.vertices:v.co=shape(*v.co)
    save(obj,key,scale,color)
def blade(key,tuft,steps=4):
    verts=[];faces=[]
    for j in range(3 if tuft else 1):
        ang=j*2.094;start=len(verts)
        for i in range(steps+1):
            t=i/steps;width=(.11 if tuft else .21)*math.sin(math.pi*t*.91+.15)*(1-.65*t)
            for side in [-1,1]:
                x=side*width;y=-.42*t*t;z=t-.5
                verts.append((x*math.cos(ang)-y*math.sin(ang),x*math.sin(ang)+y*math.cos(ang),z))
        for i in range(steps):
            q=start+i*2;faces.append((q,q+1,q+3,q+2))
    mesh=bpy.data.meshes.new(key);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(key,mesh);bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    mod=obj.modifiers.new('plant thickness','SOLIDIFY');mod.thickness=.012;bpy.ops.object.modifier_apply(modifier=mod.name)
    save(obj,key,(1,1,1),(.24,.46,.10))
blade('leaf',False);blade('grass',True);blade('grass_far',True,1)
ell('petal',(.43,.85,.15),(.8,.25,.36),8,4)
ell('fruit',(.85,.78,.9),(.75,.16,.05))
ell('root',(.48,.48,1),(.73,.29,.08),8,5,lambda x,y,z:(x*(.52+.45*z),y*(.52+.45*z),z))
ell('grain',(.40,.32,.95),(.79,.58,.21),8,4)
ell('fish',(.35,1,.48),(.40,.51,.34),12,6)
ell('hair',(.98,.96,.62),(.19,.09,.045),12,7,lambda x,y,z:(x,y,z+.18*math.cos(x*5)*math.cos(y*4)))
ell('hair_curly',(.98,.96,.75),(.19,.09,.045),12,7,lambda x,y,z:(x*(1+.10*math.sin(z*18+y*12)),y*(1+.10*math.sin(x*18)),z+.11*math.sin(x*16)*math.cos(y*15)))
ell('hair_long',(.98,1.04,.85),(.19,.09,.045),12,7,lambda x,y,z:(x,y+.15*(1-z),z-.28*max(0,y)))
ell('hair_wavy',(.99,.97,.72),(.19,.09,.045),12,7,lambda x,y,z:(x+.06*math.cos(z*9),y,z+.13*math.sin(x*7+y*4)))
ell('animal_body',(1,1,1),(.45,.30,.20),12,6,lambda x,y,z:(x*(1-.11*y),y,z*(1-.08*y)))
ell('cushion',(1,1,.37),(.26,.41,.18),12,6,lambda x,y,z:(math.copysign(abs(x)**.45,x),math.copysign(abs(y)**.45,y),math.copysign(abs(z)**.7,z)))
ell('stone',(1,.8,.7),(.44,.41,.35),10,6,lambda x,y,z:(x*(.94+.10*math.sin(y*9+z*4)),y*(.92+.1*math.cos(x*7)),z*(.9+.1*math.sin(x*8+y*5))))
textures={}
for key in ['soil','grass','fabric','stone']:
    size=64;rng=random.Random(97+len(key));image=bpy.data.images.new(key+' tile',width=size,height=size);pixels=[];values=[]
    for y in range(size):
        for x in range(size):
            wave=math.sin(2*math.pi*x/size)*math.cos(4*math.pi*y/size)
            detail=math.cos(x*math.pi)*math.cos(y*math.pi) if key=='fabric' else rng.uniform(-1,1)
            shade=max(.55,min(.98,.83+.055*wave+.075*detail))
            values.append(round(shade*255));pixels.extend([shade,shade,shade,1])
    image.pixels.foreach_set(pixels);image.filepath_raw=str(out/(key+'.png'));image.file_format='PNG';image.save();image.pack()
    textures[key]={'size':size,'pixels':values}
(out/'rural-kit.json').write_text(json.dumps({'schema':1,'parts':parts,'textures':textures},separators=(',',':'))+'\n')
bpy.ops.object.select_all(action='SELECT');bpy.ops.wm.save_as_mainfile(filepath=str(out/'rural-kit.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'rural-kit.glb'),export_format='GLB',export_draco_mesh_compression_enable=False)
print('EFG_RURAL_KIT_OK',[(k,len(v['indices'])//3) for k,v in parts.items()])
