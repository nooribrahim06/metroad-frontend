"""Render a transparent fallback from the current train's editable Blender source."""
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(root / 'docs/design/devatlas-train-v4.blend'))
scene = bpy.context.scene
scene.frame_set(1)
scene.render.resolution_x = 700
scene.render.resolution_y = 800
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
camera = scene.camera
camera.location = (-2.8, -11, 3)
camera.rotation_euler = (Vector((0, -.6, 1.5)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.lens = 52
scene.render.filepath = str(root / 'public/images/metro-train-v4.png')
bpy.ops.render.render(write_still=True)
