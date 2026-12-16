"""Build a streamlined 3D DevAtlas metro train and export it as public/models/devatlas-train.glb."""

import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector


OUTPUT_PATH = Path(__file__).resolve().parents[1] / "public" / "models" / "devatlas-train.glb"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, color, roughness=0.35, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def rounded_profile(half_w, z_bottom, z_top, crown_taper=0.22, chine_taper=0.14, segments=20):
    """Generate a smooth closed 2D cross-section (X, Z) for a modern metro car."""
    mid_z = (z_bottom + z_top) * 0.5
    half_h = (z_top - z_bottom) * 0.5
    pts = []
    for i in range(segments):
        angle = (2.0 * math.pi * i) / segments
        ca = math.cos(angle)
        sa = math.sin(angle)
        # Superellipse-like rounded rectangle with subtle aerodynamic roof taper
        sx = math.copysign(abs(ca) ** 0.42, ca)
        sz = math.copysign(abs(sa) ** 0.48, sa)
        taper = 1.0
        if sz > 0.2:
            taper -= crown_taper * ((sz - 0.2) / 0.8) ** 1.6
        elif sz < -0.35:
            taper -= chine_taper * ((-sz - 0.35) / 0.65) ** 1.4
        pts.append((sx * half_w * taper, mid_z + sz * half_h))
    return pts


def build_lofted_shell(name, stations, mat, cap_ends=True):
    """Loft a smooth 3D mesh through [(y, half_w, z_bot, z_top, crown_taper)] stations."""
    bm = bmesh.new()
    rings = []
    segs = 24
    for y, hw, zb, zt, taper in stations:
        prof = rounded_profile(hw, zb, zt, crown_taper=taper, segments=segs)
        ring = [bm.verts.new((x, y, z)) for (x, z) in prof]
        rings.append(ring)

    for r_idx in range(len(rings) - 1):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def add_box(name, size, loc, mat, bevel=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 3
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def add_cylinder(name, radius, depth, loc, rot, mat, segs=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def build_bogie(name_prefix, y_center, dark_metal, steel):
    objs = []
    objs.append(add_box(f"{name_prefix}_Frame", (1.62, 1.35, 0.22), (0, y_center, 0.34), dark_metal, bevel=0.025))
    for dy in (-0.48, 0.48):
        objs.append(add_cylinder(f"{name_prefix}_Axle_{dy}", 0.06, 1.56, (0, y_center + dy, 0.26), (0, math.pi / 2, 0), dark_metal, segs=16))
        for side in (-0.72, 0.72):
            objs.append(add_cylinder(f"{name_prefix}_Wheel_{side}_{dy}", 0.24, 0.11, (side, y_center + dy, 0.26), (0, math.pi / 2, 0), steel, segs=24))
    return objs


def build_pantograph(y_center, dark_metal, gold_trim):
    # Base insulators
    for x in (-0.42, 0.42):
        add_cylinder(f"PantoBase_{x}", 0.06, 0.14, (x, y_center, 2.52), (0, 0, 0), dark_metal, segs=12)
    # Lower arms & upper arms in sleek Z-frame
    add_box("PantoLowerArm", (0.86, 0.08, 0.06), (0, y_center + 0.16, 2.66), dark_metal, bevel=0.015, rot=(0.45, 0, 0))
    add_box("PantoUpperArm", (0.76, 0.07, 0.05), (0, y_center - 0.08, 2.90), dark_metal, bevel=0.015, rot=(-0.42, 0, 0))
    add_box("PantoCollectorShoe", (1.18, 0.11, 0.04), (0, y_center - 0.22, 3.04), gold_trim, bevel=0.01)


def main():
    clear_scene()

    # Materials matched to DevAtlas palette
    ivory_body = make_material("IvoryBody", (0.96, 0.94, 0.92), roughness=0.22, metallic=0.06)
    dark_chassis = make_material("DarkChassis", (0.09, 0.05, 0.07), roughness=0.55, metallic=0.25)
    steel_metal = make_material("SteelMetal", (0.58, 0.56, 0.58), roughness=0.28, metallic=0.88)
    gold_trim = make_material("GoldTrim", (0.91, 0.69, 0.35), roughness=0.24, metallic=0.88)
    accent_livery = make_material("AccentLivery", (0.09, 0.40, 0.36), roughness=0.26, metallic=0.18)
    dark_glass = make_material("DarkGlass", (0.04, 0.03, 0.05), roughness=0.05, metallic=0.20)
    headlight_glow = make_material(
        "HeadlightGlow",
        (1.0, 0.96, 0.84),
        roughness=0.1,
        metallic=0.0,
        emission=(1.0, 0.94, 0.72),
        emission_strength=6.5,
    )
    led_sign = make_material(
        "LedMatrix",
        (0.08, 0.04, 0.06),
        roughness=0.18,
        metallic=0.1,
        emission=(0.98, 0.80, 0.42),
        emission_strength=3.2,
    )
    tail_glow = make_material(
        "TailMarker",
        (0.75, 0.14, 0.22),
        roughness=0.2,
        emission=(0.95, 0.18, 0.28),
        emission_strength=2.4,
    )

    # 1. Streamlined Lead Locomotive Shell (facing -Y -> +Z in glTF)
    lead_stations = [
        (-2.86, 0.42, 0.56, 0.96, 0.10),   # nose bumper tip
        (-2.72, 0.72, 0.48, 1.18, 0.18),   # rounded nose curve
        (-2.45, 0.92, 0.42, 1.52, 0.22),   # headlight & lower nose plane
        (-2.02, 1.04, 0.40, 1.98, 0.24),   # windshield slope mid
        (-1.52, 1.08, 0.40, 2.38, 0.22),   # brow / destination header
        (-1.05, 1.09, 0.40, 2.48, 0.20),   # cab full roof
        (0.40, 1.09, 0.40, 2.48, 0.20),    # mid lead body
        (1.90, 1.09, 0.40, 2.48, 0.20),    # rear of lead car
    ]
    lead_obj = build_lofted_shell("LeadCarBody", lead_stations, ivory_body)
    sub = lead_obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    # Lower dark aerodynamic skirt & cowcatcher
    skirt_stations = [
        (-2.88, 0.44, 0.36, 0.58, 0.05),
        (-2.62, 0.82, 0.32, 0.56, 0.08),
        (-2.10, 1.03, 0.30, 0.54, 0.08),
        (1.90, 1.06, 0.30, 0.52, 0.06),
    ]
    build_lofted_shell("LeadSkirt", skirt_stations, dark_chassis)

    # Curved Panoramic Windshield + Surround Frame
    windshield_stations = [
        (-2.38, 0.82, 1.24, 1.50, 0.16),
        (-1.98, 0.92, 1.44, 1.94, 0.18),
        (-1.56, 0.94, 1.84, 2.26, 0.18),
    ]
    build_lofted_shell("WindshieldFrame", windshield_stations, accent_livery)
    windshield_glass_stations = [
        (-2.40, 0.74, 1.28, 1.48, 0.16),
        (-2.00, 0.84, 1.48, 1.90, 0.18),
        (-1.58, 0.86, 1.88, 2.20, 0.18),
    ]
    build_lofted_shell("WindshieldGlass", windshield_glass_stations, dark_glass)

    # Destination LED matrix above windshield
    add_box("DestinationDisplay", (0.98, 0.16, 0.17), (0, -1.56, 2.31), led_sign, bevel=0.03, rot=(0.24, 0, 0))

    # Signature Accent Livery Belt wrapping front nose and sides
    add_box("SideLivery_L", (0.06, 3.85, 0.24), (-1.08, 0.0, 1.05), accent_livery, bevel=0.015)
    add_box("SideLivery_R", (0.06, 3.85, 0.24), (1.08, 0.0, 1.05), accent_livery, bevel=0.015)
    add_box("GoldPinStripe_L", (0.07, 3.84, 0.05), (-1.085, 0.0, 0.91), gold_trim, bevel=0.01)
    add_box("GoldPinStripe_R", (0.07, 3.84, 0.05), (1.085, 0.0, 0.91), gold_trim, bevel=0.01)

    # Nose Chevron Livery & Gold Trim
    nose_livery_stations = [
        (-2.87, 0.45, 0.68, 0.86, 0.10),
        (-2.68, 0.78, 0.76, 0.96, 0.12),
        (-2.38, 0.98, 0.88, 1.12, 0.14),
    ]
    build_lofted_shell("NoseLiveryStripe", nose_livery_stations, accent_livery)
    add_box("NoseGoldEmblem", (0.48, 0.12, 0.07), (0, -2.84, 0.78), gold_trim, bevel=0.02)

    # Paired Warm Headlights + Chrome Rings
    for side in (-0.54, 0.54):
        rot = (math.pi / 2 - 0.18, 0, side * -0.22)
        add_cylinder(f"HeadlightBezel_{side}", 0.145, 0.14, (side, -2.56, 0.92), rot, steel_metal, segs=24)
        add_cylinder(f"HeadlightLens_{side}", 0.115, 0.16, (side, -2.58, 0.92), rot, headlight_glow, segs=24)
        # Small red marker light below headlight
        add_cylinder(f"MarkerLight_{side}", 0.045, 0.08, (side * 1.18, -2.52, 0.66), rot, tail_glow, segs=16)

    # Side Cabin Windows & Doors (Lead Car)
    for y_win in (-0.55, 0.45, 1.32):
        add_box(f"LeadSideWindow_{y_win}", (2.21, 0.74, 0.56), (0, y_win, 1.62), dark_glass, bevel=0.02)

    # Roof HVAC pod & Pantograph
    add_box("LeadRoofPod", (1.26, 1.65, 0.18), (0, 0.35, 2.52), steel_metal, bevel=0.05)
    build_pantograph(1.45, dark_chassis, gold_trim)

    # Lead Bogies & Wheels
    build_bogie("LeadBogieFront", -1.45, dark_chassis, steel_metal)
    build_bogie("LeadBogieRear", 1.15, dark_chassis, steel_metal)

    # 2. Flexible Gangway Bellows between Lead & Car 2
    add_box("GangwayBellows", (1.68, 0.36, 1.88), (0, 2.08, 1.42), dark_chassis, bevel=0.06)

    # 3. Trailing Coach Car 2 (gives true multi-car depth into the tunnel)
    car2_stations = [
        (2.26, 1.09, 0.40, 2.48, 0.20),
        (4.50, 1.09, 0.40, 2.48, 0.20),
        (6.60, 1.09, 0.40, 2.48, 0.20),
    ]
    car2_obj = build_lofted_shell("Coach2Body", car2_stations, ivory_body)
    car2_sub = car2_obj.modifiers.new("Subsurf", "SUBSURF")
    car2_sub.levels = 1
    car2_sub.render_levels = 1

    add_box("Coach2Skirt", (2.10, 4.30, 0.22), (0, 4.43, 0.40), dark_chassis, bevel=0.02)
    add_box("Coach2Livery_L", (0.06, 4.28, 0.24), (-1.08, 4.43, 1.05), accent_livery, bevel=0.015)
    add_box("Coach2Livery_R", (0.06, 4.28, 0.24), (1.08, 4.43, 1.05), accent_livery, bevel=0.015)
    add_box("Coach2Gold_L", (0.07, 4.26, 0.05), (-1.085, 4.43, 0.91), gold_trim, bevel=0.01)
    add_box("Coach2Gold_R", (0.07, 4.26, 0.05), (1.085, 4.43, 0.91), gold_trim, bevel=0.01)

    for y_win in (2.85, 3.85, 4.85, 5.85):
        add_box(f"Coach2Window_{y_win}", (2.21, 0.74, 0.56), (0, y_win, 1.62), dark_glass, bevel=0.02)

    add_box("Coach2RoofPod", (1.26, 2.2, 0.18), (0, 4.45, 2.52), steel_metal, bevel=0.05)
    build_bogie("Coach2BogieFront", 3.15, dark_chassis, steel_metal)
    build_bogie("Coach2BogieRear", 5.75, dark_chassis, steel_metal)

    # Export clean GLB
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_PATH),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    print(f"Exported DevAtlas 3D metro train to: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
