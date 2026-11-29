"""Build a real .blend, GLB and Babylon mesh from tracked saddle geometry.
Run: blender -b -t 2 --python-exit-code 1 -P assets/model-rural-kit.py -- --out /tmp/efg-assets
"""
import argparse, hashlib, json, math, sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

args=argparse.ArgumentParser()
args.add_argument("--out",required=True)
out=Path(args.parse_args(sys.argv[sys.argv.index("--")+1:]).out).resolve()
out.mkdir(parents=True,exist_ok=True)
source=Path(__file__).with_name("saddle.json")
raw=json.loads(source.read_text())
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
objects=[]
exported=[]
stats=[]
for p in raw["parts"]:
    # Babylon Y-up -> Blender Z-up via a proper rotation (no reflection).
    coords=[(x,-z,y) for x,y,z in zip(*[iter(p["positions"])]*3)]
    faces=list(zip(*[iter(p["indices"])]*3))
    mesh=bpy.data.meshes.new(p["name"]+" geometry")
    mesh.from_pydata(coords,[],faces)
    mesh.update()
    assert not mesh.validate(verbose=True), "Invalid mesh"
    bm=bmesh.new()
    bm.from_mesh(mesh)
    assert all(e.is_manifold for e in bm.edges), "Open/nonmanifold mesh"
    assert all(f.calc_area()>1e-9 for f in bm.faces), "Degenerate triangle"
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    uv=mesh.uv_layers.new(name="Saddle UV")
    for loop in mesh.loops:
        i=loop.vertex_index*2
        uv.data[loop.index].uv=p["uvs"][i:i+2]
    obj=bpy.data.objects.new(p["name"],mesh)
    bpy.context.collection.objects.link(obj)
    mat=bpy.data.materials.new(p["name"]+" material")
    mat.use_nodes=True
    rgb=[int(p["color"][i:i+2],16)/255 for i in (1,3,5)]
    rgba=(*[c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb],1)
    bsdf=mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=rgba
    bsdf.inputs["Roughness"].default_value=.76 if p["name"]=="blanket" else .52
    mat.diffuse_color=rgba
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth=True
    objects.append(obj)
    mesh.calc_loop_triangles()
    pos=[round(q,6) for v in mesh.vertices for q in (v.co.x,v.co.z,-v.co.y)]
    ids=[int(i) for tri in mesh.loop_triangles for i in tri.vertices]
    exported.append(dict(name=p["name"],color=p["color"],positions=pos,indices=ids,uvs=p["uvs"]))
    stats.append(dict(name=p["name"],vertices=len(mesh.vertices),triangles=len(ids)//3,manifold=True))
assert sum(s["triangles"] for s in stats)<=1500
(out/"saddle.json").write_text(json.dumps(dict(schema=1,parts=exported),separators=(",",":"))+"\n")
# Export only model geometry, excluding lights/camera.
bpy.ops.object.select_all(action='DESELECT')
for obj in objects: obj.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.export_scene.gltf(filepath=str(out/"saddle.glb"),export_format='GLB',use_selection=True,export_draco_mesh_compression_enable=False)
def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.1,-2.8,2.5))
cam=bpy.context.object
aim(cam,(0,0,1.1))
cam.data.type='ORTHO'
cam.data.ortho_scale=1.9
scene=bpy.context.scene
scene.camera=cam
for loc,power,size in [((2,-3,4),320,3),((-2,1,3),200,2),((0,3,4),140,2)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    light=bpy.context.object
    light.data.energy=power
    light.data.shape='DISK'
    light.data.size=size
    aim(light,(0,0,1.1))
scene.world.color=(.12,.12,.12)
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=12
scene.cycles.use_denoising=False
scene.render.resolution_x=512
scene.render.resolution_y=512
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(out/"saddle-preview.png")
bpy.ops.wm.save_as_mainfile(filepath=str(out/"saddle.blend"))
bpy.ops.render.render(write_still=True)
(out/"mesh-report.json").write_text(json.dumps(dict(blender=bpy.app.version_string,sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),parts=stats),indent=2)+"\n")
print("EFG_ASSET_OK",stats)
