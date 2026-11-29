"""Rebuild the original mining mesh with blender -b -P model-outcrop.py."""
import json
import math
from pathlib import Path

import bpy

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
mesh = bpy.context.object.data
positions = []
uvs = []
indices = []
for face in mesh.polygons:
    for index in face.vertices:
        x, y, z = mesh.vertices[index].co
        radius = 0.89 + 0.09 * math.sin(5*x + 3*y) + 0.04 * math.cos(7*z - y)
        # Z-up Blender to Babylon Y-up, with an uneven crown and buried base.
        positions.extend(round(v, 5) for v in (x*radius, max(-0.77, z*radius), y*radius))
        uvs.extend((round((x+1)/2, 5), round((z+y+2)/4, 5)))
        indices.append(len(indices))
out = Path(__file__).with_name("outcrop.json")
out.write_text(json.dumps(dict(positions=positions, indices=indices, uvs=uvs), separators=(",", ":")) + "\n")
