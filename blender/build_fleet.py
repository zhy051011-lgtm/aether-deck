import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = r"C:\Users\小赵\.gemini\antigravity\scratch\aether-deck\assets\ships"
BLEND_OUT = r"C:\Users\小赵\.gemini\antigravity\scratch\aether-deck\blender\aether_fleet.blend"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)

# ---------------------------------------------------------------------------
# Blender 5.3 Studio Engine, World & Rich Sci-Fi PBR Shaders
# ---------------------------------------------------------------------------

def clear_scene():
    bpy.ops.wm.read_homefile(use_empty=True)

def setup_render(scene, width=680, height=460, samples=44):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 3
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.sample_clamp_direct = 8.0
    scene.cycles.sample_clamp_indirect = 3.5

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'

    # Filmic High Contrast keeps deep saturated neon colors crisp without washing to pastel pink/white!
    try:
        scene.view_settings.view_transform = 'Filmic'
        for look in ('Filmic - High Contrast', 'Filmic - Medium High Contrast', 'None'):
            try:
                scene.view_settings.look = look
                break
            except Exception:
                pass
    except Exception:
        pass
    scene.view_settings.exposure = 0.35

def setup_world(scene):
    world = bpy.data.worlds.new("SpaceStudioWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    # Studio reflection dome (invisible due to film_transparent, creates glossy aerospace reflections!)
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.04, 0.06, 0.14, 1.0)
    ramp.color_ramp.elements[1].position = 0.50
    ramp.color_ramp.elements[1].color = (0.08, 0.15, 0.28, 1.0)
    e2 = ramp.color_ramp.elements.new(0.84)
    e2.color = (0.32, 0.44, 0.65, 1.0)

    bg.inputs["Strength"].default_value = 1.45
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

def set_in(node, names, val):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = val
            return

def make_armor_mat(name, base_col, dark_col=None, metallic=0.84, roughness=0.26, coat=0.35, panel_scale=4.5):
    """Procedural aerospace sci-fi armor with staggered panel seams, AO crevice darkening & brushed metal sheen."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()

    if dark_col is None:
        dark_col = tuple(max(0.01, c * 0.42) for c in base_col)

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_in(bsdf, ["Metallic"], metallic)
    set_in(bsdf, ["Coat Weight", "Clearcoat"], coat)
    set_in(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.12)

    tc = nt.nodes.new("ShaderNodeTexCoord")

    # Staggered hull plating pattern via Brick texture (creates clean rectangular panel tiles + recessed mortar lines!)
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = panel_scale
    brick.inputs["Mortar Size"].default_value = 0.022
    brick.inputs["Mortar Smooth"].default_value = 0.12
    brick.inputs["Color1"].default_value = (*base_col, 1.0)
    brick.inputs["Color2"].default_value = (*(min(1.0, c * 1.18) for c in base_col), 1.0)
    brick.inputs["Mortar"].default_value = (*dark_col, 1.0)
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])

    # Ambient Occlusion crevice darkening so stacked armor layers look deeply bolted & grounded
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.55
    nt.links.new(brick.outputs["Color"], ao.inputs["Color"])

    ao_mix = nt.nodes.new("ShaderNodeMix")
    ao_mix.data_type = 'RGBA'
    ao_mix.blend_type = 'MULTIPLY'
    ao_mix.inputs["Factor"].default_value = 0.72
    nt.links.new(brick.outputs["Color"], ao_mix.inputs["A"])
    nt.links.new(ao.outputs["AO"], ao_mix.inputs["B"])
    nt.links.new(ao_mix.outputs["Result"], bsdf.inputs["Base Color"])

    # Subtle metallic micro-grain roughness + panel groove bump
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 26.0
    noise.inputs["Detail"].default_value = 5.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["From Min"].default_value = 0.3
    rmap.inputs["From Max"].default_value = 0.7
    rmap.inputs["To Min"].default_value = max(0.10, roughness - 0.08)
    rmap.inputs["To Max"].default_value = min(0.75, roughness + 0.10)
    nt.links.new(noise.outputs["Fac"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])

    # Combine brick mortar groove with subtle brushed surface bump
    bump_brick = nt.nodes.new("ShaderNodeBump")
    bump_brick.inputs["Strength"].default_value = 0.32
    bump_brick.inputs["Distance"].default_value = 0.015
    bump_brick.invert = True
    nt.links.new(brick.outputs["Fac"], bump_brick.inputs["Height"])

    bump_fine = nt.nodes.new("ShaderNodeBump")
    bump_fine.inputs["Strength"].default_value = 0.045
    bump_fine.inputs["Distance"].default_value = 0.01
    nt.links.new(noise.outputs["Fac"], bump_fine.inputs["Height"])
    nt.links.new(bump_brick.outputs["Normal"], bump_fine.inputs["Normal"])
    nt.links.new(bump_fine.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat

def make_canopy_mat(name, base_col=(0.01, 0.08, 0.18), glow_col=(0.05, 0.55, 1.0), glow_str=0.85):
    """Dark glossy metallic-tinted armored cockpit glass with crisp reflections & subtle inner HUD sheen."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_in(bsdf, ["Base Color"], (*base_col, 1.0))
    set_in(bsdf, ["Metallic"], 0.45)
    set_in(bsdf, ["Roughness"], 0.035)
    set_in(bsdf, ["IOR"], 1.65)
    set_in(bsdf, ["Coat Weight", "Clearcoat"], 1.0)
    set_in(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.02)

    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*glow_col, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    set_in(bsdf, ["Emission Strength"], glow_str)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat

def make_neon_mat(name, core_col, edge_col, strength=5.2):
    """Rich saturated sci-fi neon: bright core fading into deep neon edge (never washes out flat white!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.45
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*core_col, 1.0)
    ramp.color_ramp.elements[1].position = 0.65
    ramp.color_ramp.elements[1].color = (*edge_col, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat

def make_plume_mat(name, color, strength=4.5):
    """Soft translucent glowing engine exhaust plasma plume (fades out at tip & rim via Fresnel)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    trans = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength

    # Fade softly along object local Z (cone axis) and at glancing angles
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    grad = nt.nodes.new("ShaderNodeMapRange")
    grad.inputs["From Min"].default_value = -0.5
    grad.inputs["From Max"].default_value = 0.5
    grad.inputs["To Min"].default_value = 0.0
    grad.inputs["To Max"].default_value = 0.85

    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1.0
    mult = nt.nodes.new("ShaderNodeMath")
    mult.operation = 'MULTIPLY'

    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], grad.inputs["Value"])
    nt.links.new(lw.outputs["Facing"], inv.inputs[1])
    nt.links.new(grad.outputs["Result"], mult.inputs[0])
    nt.links.new(inv.outputs["Value"], mult.inputs[1])
    nt.links.new(mult.outputs["Value"], mix.inputs["Fac"])
    nt.links.new(trans.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat

# ---------------------------------------------------------------------------
# High-Detail Hard-Surface Architectural Primitives
# ---------------------------------------------------------------------------

def link_obj(col, obj):
    col.objects.link(obj)
    return obj

def apply_bevel(obj, width=0.025, segments=2):
    if width > 0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = width
        bev.segments = segments
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(28)

def add_loft(col, name, sections, mat, bevel=0.024, smooth=False, mirror_y=False):
    bm = bmesh.new()
    rings = []
    for x, pts in sections:
        rings.append([bm.verts.new((x, y, z)) for (y, z) in pts])
    n = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons: p.use_smooth = True
    else:
        apply_bevel(obj, bevel, 2)
    if mirror_y:
        m = obj.modifiers.new("Mirror", 'MIRROR')
        m.use_axis = (False, True, False)
    return link_obj(col, obj)

def add_wing(col, name, root_pts, tip_pts, mat, mirror_y=True, bevel=0.02):
    bm = bmesh.new()
    r = [bm.verts.new(p) for p in root_pts]
    t = [bm.verts.new(p) for p in tip_pts]
    n = len(r)
    for i in range(n):
        inext = (i + 1) % n
        bm.faces.new((r[i], r[inext], t[inext], t[i]))
    bm.faces.new(list(reversed(r)))
    bm.faces.new(t)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    apply_bevel(obj, bevel, 2)
    if mirror_y:
        m = obj.modifiers.new("Mirror", 'MIRROR')
        m.use_axis = (False, True, False)
    return link_obj(col, obj)

def add_tapered_block(col, name, loc, size, mat, top_scale=(0.72, 0.72), rot=(0, 0, 0), mirror_y=False, bevel=0.025):
    """Sculpted chamfered trapezoidal armor block (never a boring raw cube!)."""
    lx, ly, lz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    tx, ty = lx * top_scale[0], ly * top_scale[1]
    bm = bmesh.new()
    v_bot = [bm.verts.new((-lx, -ly, -lz)), bm.verts.new((lx, -ly, -lz)), bm.verts.new((lx, ly, -lz)), bm.verts.new((-lx, ly, -lz))]
    v_top = [bm.verts.new((-tx, -ty, lz)),  bm.verts.new((tx, -ty, lz)),  bm.verts.new((tx, ty, lz)),  bm.verts.new((-tx, ty, lz))]
    bm.faces.new(list(reversed(v_bot)))
    bm.faces.new(v_top)
    for i in range(4):
        inext = (i + 1) % 4
        bm.faces.new((v_bot[i], v_bot[inext], v_top[inext], v_top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    apply_bevel(obj, bevel, 2)
    if mirror_y:
        m = obj.modifiers.new("Mirror", 'MIRROR')
        m.use_axis = (False, True, False)
    return link_obj(col, obj)

def add_cyl(col, name, loc, r1, r2, depth, mat, rot=(0, math.pi / 2, 0), segs=24, mirror_y=False, bevel=0.015):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth = True
    apply_bevel(obj, bevel, 2)
    if mirror_y:
        m = obj.modifiers.new("Mirror", 'MIRROR')
        m.use_axis = (False, True, False)
    return link_obj(col, obj)

def add_sphere(col, name, loc, scale, mat, segs=28, rings=18, mirror_y=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.scale = scale
    obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth = True
    if mirror_y:
        m = obj.modifiers.new("Mirror", 'MIRROR')
        m.use_axis = (False, True, False)
    return link_obj(col, obj)

def add_torus(col, name, loc, major_r, minor_r, mat, rot=(0, 0, 0), segs=44, minor_segs=14):
    bm = bmesh.new()
    ring_verts = []
    for i in range(segs):
        theta = (i / segs) * math.tau
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_segs):
            phi = (j / minor_segs) * math.tau
            r = major_r + minor_r * math.cos(phi)
            z = minor_r * math.sin(phi)
            ring.append(bm.verts.new((r * ct, r * st, z)))
        ring_verts.append(ring)
    for i in range(segs):
        r0, r1 = ring_verts[i], ring_verts[(i + 1) % segs]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth = True
    return link_obj(col, obj)

def add_recessed_vent(col, name, loc, length, width, height, mat_frame, mat_glow, rot=(0, 0, 0), ribs=4, mirror_y=True):
    """Recessed armored energy radiator bay with louver ribs (replaces flat floating glow sticks!)."""
    # Outer dark chamfered frame
    add_tapered_block(col, f"{name}_frm", loc, (length, width, height), mat_frame, top_scale=(0.9, 0.85), rot=rot, mirror_y=mirror_y, bevel=0.01)
    # Recessed glowing core inset slightly inside
    gl = add_tapered_block(col, f"{name}_glw", (loc[0], loc[1], loc[2] + height * 0.14), (length * 0.86, width * 0.56, height * 0.72), mat_glow, top_scale=(0.95, 0.95), rot=rot, mirror_y=mirror_y, bevel=0.004)
    # Transverse dark armor louver ribs straddling the glow channel
    rot_m = Euler(rot, 'XYZ').to_matrix()
    for i in range(ribs):
        t = ((i + 1) / (ribs + 1) - 0.5) * length * 0.78
        offset = rot_m @ Vector((t, 0, height * 0.30))
        add_tapered_block(col, f"{name}_r{i}", (loc[0] + offset.x, loc[1] + offset.y, loc[2] + offset.z),
                          (length * 0.055, width * 0.78, height * 0.45), mat_frame, top_scale=(0.8, 0.8), rot=rot, mirror_y=mirror_y, bevel=0.004)

def add_sloped_bridge(col, name, loc, scale, mat_main, mat_trim, mat_glow):
    """Multi-tiered raked starship command bridge tower with recessed visor & sensor mast."""
    sx, sy, sz = scale
    # Sloped base superstructure
    add_tapered_block(col, f"{name}_b1", loc, (sx, sy, sz * 0.58), mat_main, top_scale=(0.76, 0.78), bevel=0.03)
    # Upper raked bridge deck
    top_z = loc[2] + sz * 0.48
    add_tapered_block(col, f"{name}_b2", (loc[0] - sx * 0.08, loc[1], top_z), (sx * 0.68, sy * 0.72, sz * 0.45), mat_trim, top_scale=(0.74, 0.72), bevel=0.025)
    # Armored visor brow hood + recessed glowing bridge viewport
    add_tapered_block(col, f"{name}_brow", (loc[0] + sx * 0.16, loc[1], top_z + sz * 0.12), (sx * 0.34, sy * 0.58, sz * 0.10), mat_main, top_scale=(0.85, 0.85), bevel=0.01)
    add_tapered_block(col, f"{name}_vis", (loc[0] + sx * 0.19, loc[1], top_z + sz * 0.02), (sx * 0.24, sy * 0.50, sz * 0.12), mat_glow, top_scale=(0.95, 0.95), bevel=0.005)
    # Twin comms/sensor antennas
    add_cyl(col, f"{name}_ant", (loc[0] - sx * 0.22, loc[1] + sy * 0.22, top_z + sz * 0.42), 0.028, 0.012, sz * 0.55, mat_trim, rot=(0, -0.22, 0), mirror_y=True, bevel=0)

def add_sculpted_canopy(col, name, loc, length, width, height, mat_glass, mat_frame):
    """Faceted angular starfighter cockpit canopy (replaces jellybean spheres!)."""
    sections = [
        (loc[0] - length * 0.55, [(width * 0.35, 0), (width * 0.5, -height * 0.1), (-width * 0.5, -height * 0.1), (-width * 0.35, 0)]),
        (loc[0] - length * 0.15, [(width * 0.42, height * 0.95), (width * 0.98, 0.0), (-width * 0.98, 0.0), (-width * 0.42, height * 0.95)]),
        (loc[0] + length * 0.25, [(width * 0.34, height * 0.72), (width * 0.82, 0.0), (-width * 0.82, 0.0), (-width * 0.34, height * 0.72)]),
        (loc[0] + length * 0.62, [(width * 0.12, height * 0.12), (width * 0.36, -height * 0.05), (-width * 0.36, -height * 0.05), (-width * 0.12, height * 0.12)]),
    ]
    can = add_loft(col, f"{name}_gls", sections, mat_glass, bevel=0.015)
    can.location.z = loc[2]
    # Sleek armored windshield arch & canopy frame collar
    add_tapered_block(col, f"{name}_arch", (loc[0] - length * 0.12, 0, loc[2] + height * 0.62), (length * 0.10, width * 1.48, height * 0.55), mat_frame, top_scale=(0.65, 0.58), rot=(0, -0.35, 0), bevel=0.008)

def add_heavy_turret(col, name, loc, scale, mat_body, mat_dark, mat_glow):
    """Detailed armored twin-barrel naval cannon turret with muzzle collars."""
    add_tapered_block(col, f"{name}_base", loc, (0.72 * scale, 0.58 * scale, 0.30 * scale), mat_body, top_scale=(0.75, 0.72), bevel=0.02)
    add_cyl(col, f"{name}_brl", (loc[0] + 0.58 * scale, loc[1] + 0.14 * scale, loc[2] + 0.04 * scale), 0.065 * scale, 0.05 * scale, 1.05 * scale, mat_dark, mirror_y=True)
    add_cyl(col, f"{name}_shd", (loc[0] + 0.42 * scale, loc[1] + 0.14 * scale, loc[2] + 0.04 * scale), 0.09 * scale, 0.085 * scale, 0.42 * scale, mat_body, mirror_y=True)
    add_cyl(col, f"{name}_tip", (loc[0] + 1.10 * scale, loc[1] + 0.14 * scale, loc[2] + 0.04 * scale), 0.052 * scale, 0.042 * scale, 0.12 * scale, mat_glow, mirror_y=True, bevel=0)

def add_thruster_with_plume(col, name, loc, radius, length, mat_body, mat_dark, mat_glow, mat_plume, mirror_y=True):
    """Segmented engine nacelle + glowing inner reactor ring + translucent roaring plasma exhaust cone!"""
    add_cyl(col, f"{name}_cowl", loc, radius, radius * 0.88, length, mat_body, mirror_y=mirror_y, bevel=0.018)
    add_cyl(col, f"{name}_ring", (loc[0] + length * 0.25, loc[1], loc[2]), radius * 1.08, radius * 1.08, length * 0.18, mat_dark, mirror_y=mirror_y, bevel=0.01)
    add_cyl(col, f"{name}_noz", (loc[0] - length * 0.54, loc[1], loc[2]), radius * 0.74, radius * 0.90, length * 0.28, mat_dark, mirror_y=mirror_y, bevel=0.012)
    add_cyl(col, f"{name}_core", (loc[0] - length * 0.64, loc[1], loc[2]), radius * 0.58, radius * 0.58, length * 0.12, mat_glow, mirror_y=mirror_y, bevel=0)
    # Translucent plasma exhaust plume tapering behind the nozzle (-X)
    plume_len = length * 1.45
    pl = add_cyl(col, f"{name}_plume", (loc[0] - length * 0.64 - plume_len * 0.45, loc[1], loc[2]),
                 radius * 0.04, radius * 0.56, plume_len, mat_plume, rot=(0, math.pi / 2, 0), segs=20, mirror_y=mirror_y, bevel=0)
    pl.visible_shadow = False

def hex_ring(w, h, top_b=0.58, bot_b=0.58):
    return [
        (w * top_b, h), (w, h * 0.24), (w, -h * 0.34), (w * bot_b, -h),
        (-w * bot_b, -h), (-w, -h * 0.34), (-w, h * 0.24), (-w * top_b, h),
    ]

# ---------------------------------------------------------------------------
# Rich PBR Materials Registry
# ---------------------------------------------------------------------------

def build_materials():
    return {
        "hull_titanium": make_armor_mat("HullTitanium", (0.48, 0.55, 0.66), (0.12, 0.16, 0.24), metallic=0.82, roughness=0.25, coat=0.45, panel_scale=4.2),
        "hull_cobalt":   make_armor_mat("HullCobalt",   (0.08, 0.26, 0.56), (0.02, 0.07, 0.18), metallic=0.84, roughness=0.24, coat=0.45, panel_scale=5.0),
        "hull_dark":     make_armor_mat("HullDark",     (0.09, 0.11, 0.16), (0.02, 0.03, 0.05), metallic=0.88, roughness=0.28, coat=0.25, panel_scale=5.5),
        "hull_gunmetal": make_armor_mat("HullGunmetal", (0.20, 0.25, 0.33), (0.05, 0.07, 0.11), metallic=0.88, roughness=0.26, coat=0.35, panel_scale=4.6),
        "hull_obsidian": make_armor_mat("HullObsidian", (0.06, 0.06, 0.11), (0.01, 0.01, 0.03), metallic=0.85, roughness=0.22, coat=0.55, panel_scale=4.8),
        "hull_crimson":  make_armor_mat("HullCrimson",  (0.54, 0.05, 0.10), (0.14, 0.01, 0.03), metallic=0.80, roughness=0.23, coat=0.50, panel_scale=4.5),
        "hull_copper":   make_armor_mat("HullCopper",   (0.68, 0.24, 0.06), (0.18, 0.05, 0.01), metallic=0.86, roughness=0.24, coat=0.40, panel_scale=4.6),
        "hull_teal":     make_armor_mat("HullTeal",     (0.07, 0.42, 0.48), (0.02, 0.12, 0.16), metallic=0.82, roughness=0.25, coat=0.45, panel_scale=4.2),
        "hull_violet":   make_armor_mat("HullViolet",   (0.24, 0.08, 0.46), (0.06, 0.02, 0.14), metallic=0.82, roughness=0.23, coat=0.55, panel_scale=4.8),
        "hull_gold":     make_armor_mat("HullGold",     (0.80, 0.56, 0.12), (0.26, 0.16, 0.03), metallic=0.95, roughness=0.20, coat=0.45, panel_scale=5.0),

        "canopy_cyan":   make_canopy_mat("CanopyCyan",   (0.01, 0.10, 0.24), (0.08, 0.72, 1.0), 1.0),
        "canopy_amber":  make_canopy_mat("CanopyAmber",  (0.16, 0.05, 0.01), (1.0, 0.45, 0.05), 1.1),
        "canopy_red":    make_canopy_mat("CanopyRed",    (0.18, 0.01, 0.04), (1.0, 0.10, 0.22), 1.2),
        "canopy_violet": make_canopy_mat("CanopyViolet", (0.10, 0.02, 0.20), (0.78, 0.18, 1.0), 1.2),

        # Deep saturated neon glows (core -> rich edge, never blown-out milky white!)
        "glow_cyan":   make_neon_mat("NeonCyan",   (0.55, 0.96, 1.0), (0.02, 0.58, 1.0), 5.6),
        "glow_blue":   make_neon_mat("NeonBlue",   (0.45, 0.75, 1.0), (0.05, 0.28, 1.0), 5.2),
        "glow_orange": make_neon_mat("NeonOrange", (1.0, 0.78, 0.28), (1.0, 0.22, 0.02), 6.2),
        "glow_gold":   make_neon_mat("NeonGold",   (1.0, 0.92, 0.45), (0.98, 0.52, 0.04), 5.6),
        "glow_teal":   make_neon_mat("NeonTeal",   (0.48, 1.0, 0.90), (0.02, 0.78, 0.65), 5.4),
        "glow_red":    make_neon_mat("NeonRed",    (1.0, 0.36, 0.36), (0.98, 0.02, 0.12), 6.2),
        "glow_violet": make_neon_mat("NeonViolet", (0.92, 0.45, 1.0), (0.55, 0.04, 1.0), 6.0),

        # Translucent glowing thruster plumes
        "plume_cyan":   make_plume_mat("PlumeCyan",   (0.08, 0.75, 1.0), 4.8),
        "plume_orange": make_plume_mat("PlumeOrange", (1.0, 0.38, 0.05), 5.4),
        "plume_teal":   make_plume_mat("PlumeTeal",   (0.08, 0.95, 0.78), 4.8),
        "plume_red":    make_plume_mat("PlumeRed",    (1.0, 0.10, 0.22), 5.2),
        "plume_violet": make_plume_mat("PlumeViolet", (0.72, 0.14, 1.0), 5.2),
    }

# ---------------------------------------------------------------------------
# 13 REFINED, SCULPTED, SHOWCASE-QUALITY 3D STARSHIPS
# ---------------------------------------------------------------------------

def build_aegis(col, M):
    """AEGIS-IX: High-precision aerospace stealth interceptor (Titanium + Sapphire Cobalt + Cyan Vents)."""
    # Sculpted tapered needle fuselage
    add_loft(col, "Aegis_Hull", [
        (-2.25, hex_ring(0.58, 0.36)),
        (-0.85, hex_ring(0.76, 0.44)),
        (0.55,  hex_ring(0.58, 0.38)),
        (1.85,  hex_ring(0.32, 0.20)),
        (2.90,  hex_ring(0.10, 0.06)),
    ], M["hull_titanium"], bevel=0.022)

    # Recessed dark fuselage nose chin & side air intakes
    add_tapered_block(col, "Aegis_Intake", (0.55, 0.62, -0.02), (1.35, 0.32, 0.28), M["hull_dark"], top_scale=(0.82, 0.75), mirror_y=True, bevel=0.018)
    add_tapered_block(col, "Aegis_IntakeRim", (1.22, 0.62, -0.02), (0.14, 0.26, 0.20), M["glow_cyan"], top_scale=(0.95, 0.95), mirror_y=True, bevel=0.005)

    # Dorsal sculpted cobalt armor spine
    add_loft(col, "Aegis_Spine", [
        (-2.1, hex_ring(0.34, 0.18)),
        (-0.4, hex_ring(0.40, 0.25)),
        (0.45, hex_ring(0.30, 0.16)),
    ], M["hull_cobalt"], bevel=0.018).location.z = 0.36

    # Faceted starfighter glass canopy with dark frame arch
    add_sculpted_canopy(col, "Aegis_Canopy", (0.75, 0, 0.28), 1.48, 0.34, 0.34, M["canopy_cyan"], M["hull_dark"])

    # Swept primary delta wings + layered armor trim + recessed glowing cyan heat trenches
    add_wing(col, "Aegis_Wing",
        [(0.80, 0.52, 0.08), (-1.95, 0.62, 0.10), (-2.15, 0.62, -0.08), (0.45, 0.52, -0.08)],
        [(-0.75, 2.55, -0.04), (-2.05, 2.58, -0.02), (-2.15, 2.58, -0.10), (-0.88, 2.55, -0.11)],
        M["hull_titanium"], mirror_y=True)
    add_wing(col, "Aegis_WingArmor",
        [(0.35, 0.70, 0.13), (-1.55, 0.78, 0.15), (-1.65, 0.78, 0.04), (0.15, 0.70, 0.04)],
        [(-0.65, 2.02, 0.02), (-1.65, 2.06, 0.03), (-1.70, 2.06, -0.03), (-0.75, 2.02, -0.03)],
        M["hull_cobalt"], mirror_y=True)

    # Recessed louvered cyan energy vents embedded into wings!
    add_recessed_vent(col, "Aegis_Vent", (-0.65, 1.38, 0.10), 1.15, 0.22, 0.08, M["hull_dark"], M["glow_cyan"], rot=(0.06, 0.02, -0.62), ribs=5, mirror_y=True)

    # Forward swept canards & canted vertical tail stabilizers
    add_wing(col, "Aegis_Canard",
        [(1.95, 0.26, 0.02), (1.10, 0.38, 0.04), (1.05, 0.38, -0.04), (1.85, 0.26, -0.04)],
        [(1.35, 1.12, -0.02), (0.85, 1.14, -0.02), (0.82, 1.14, -0.06), (1.28, 1.12, -0.06)],
        M["hull_cobalt"], mirror_y=True)
    add_wing(col, "Aegis_TailFin",
        [(-0.85, 0.56, 0.18), (-2.15, 0.58, 0.16), (-2.15, 0.44, 0.16), (-0.85, 0.44, 0.18)],
        [(-1.75, 1.24, 1.02), (-2.42, 1.28, 1.00), (-2.42, 1.20, 1.00), (-1.75, 1.16, 1.02)],
        M["hull_cobalt"], mirror_y=True)

    # Wingtip shrouded twin railguns
    add_cyl(col, "Aegis_GunPod", (-1.15, 2.52, -0.06), 0.11, 0.09, 0.95, M["hull_dark"], mirror_y=True)
    add_cyl(col, "Aegis_GunBrl", (-0.32, 2.52, -0.06), 0.055, 0.045, 1.05, M["hull_gunmetal"], mirror_y=True)
    add_cyl(col, "Aegis_GunTip", (0.24, 2.52, -0.06), 0.045, 0.038, 0.14, M["glow_cyan"], mirror_y=True, bevel=0)

    # Quad roaring plasma thrusters
    add_thruster_with_plume(col, "Aegis_Eng1", (-1.85, 0.52, 0.16), 0.23, 1.05, M["hull_gunmetal"], M["hull_dark"], M["glow_cyan"], M["plume_cyan"], mirror_y=True)
    add_thruster_with_plume(col, "Aegis_Eng2", (-1.92, 0.42, -0.22), 0.19, 0.92, M["hull_gunmetal"], M["hull_dark"], M["glow_blue"], M["plume_cyan"], mirror_y=True)

def build_helios(col, M):
    """HELIOS-V: Obsidian & molten-copper heavy plasma assault striker with dorsal fusion turbine."""
    add_loft(col, "Helios_Hull", [
        (-2.15, hex_ring(0.84, 0.46)),
        (-0.45, hex_ring(0.98, 0.54)),
        (1.05,  hex_ring(0.74, 0.40)),
        (2.15,  hex_ring(0.38, 0.22)),
        (2.72,  hex_ring(0.15, 0.09)),
    ], M["hull_obsidian"], bevel=0.026)

    add_loft(col, "Helios_Hood", [
        (-1.6, hex_ring(0.62, 0.18)),
        (0.25, hex_ring(0.70, 0.24)),
        (1.55, hex_ring(0.42, 0.16)),
    ], M["hull_copper"], bevel=0.02).location.z = 0.42

    # Angular faceted amber predatory canopy
    add_sculpted_canopy(col, "Helios_Canopy", (0.95, 0, 0.36), 1.35, 0.36, 0.30, M["canopy_amber"], M["hull_obsidian"])

    # Detailed dorsal plasma turbine reactor with armored cooling fins
    add_cyl(col, "Helios_CoreHousing", (-0.72, 0.0, 0.56), 0.48, 0.42, 0.24, M["hull_dark"], rot=(0, 0, 0))
    add_torus(col, "Helios_CoreRing", (-0.72, 0.0, 0.66), 0.38, 0.06, M["hull_copper"], rot=(0, 0, 0))
    add_cyl(col, "Helios_CoreGlow", (-0.72, 0.0, 0.62), 0.32, 0.32, 0.14, M["glow_orange"], rot=(0, 0, 0), bevel=0)
    for i in range(6):
        a = i * math.tau / 6
        add_tapered_block(col, f"Helios_Fin{i}", (-0.72 + math.cos(a) * 0.42, math.sin(a) * 0.42, 0.64),
                          (0.18, 0.08, 0.16), M["hull_gunmetal"], top_scale=(0.7, 0.7), rot=(0, 0, a), bevel=0.006)

    # Aggressive forward-swept predator wings
    add_wing(col, "Helios_Wing",
        [(0.65, 0.80, 0.12), (-1.55, 0.84, 0.18), (-1.65, 0.84, -0.10), (0.45, 0.80, -0.10)],
        [(1.88, 2.38, -0.02), (0.18, 2.46, 0.02), (0.08, 2.46, -0.14), (1.76, 2.38, -0.12)],
        M["hull_copper"], mirror_y=True)
    add_wing(col, "Helios_SubWing",
        [(0.95, 0.72, 0.18), (-0.85, 0.76, 0.20), (-0.95, 0.76, 0.05), (0.75, 0.72, 0.05)],
        [(1.48, 1.88, 0.09), (0.38, 1.94, 0.11), (0.28, 1.94, 0.01), (1.38, 1.88, 0.01)],
        M["hull_obsidian"], mirror_y=True)

    # Recessed glowing magma radiator vents
    add_recessed_vent(col, "Helios_Vent", (0.72, 1.56, 0.12), 1.02, 0.22, 0.09, M["hull_dark"], M["glow_orange"], rot=(-0.05, 0.02, 0.46), ribs=4, mirror_y=True)

    # Triple heavy plasma cannons with armored shrouds
    add_cyl(col, "Helios_GunShd", (1.28, 2.32, -0.07), 0.17, 0.15, 0.95, M["hull_obsidian"], mirror_y=True)
    add_cyl(col, "Helios_GunBrl", (2.02, 2.32, -0.07), 0.10, 0.08, 1.15, M["hull_gunmetal"], mirror_y=True)
    add_cyl(col, "Helios_GunTip", (2.58, 2.32, -0.07), 0.08, 0.07, 0.16, M["glow_orange"], mirror_y=True, bevel=0)
    add_cyl(col, "Helios_ChinGun", (1.92, 0.0, -0.30), 0.14, 0.11, 1.35, M["hull_gunmetal"])
    add_cyl(col, "Helios_ChinTip", (2.58, 0.0, -0.30), 0.09, 0.08, 0.14, M["glow_gold"], bevel=0)

    # Swept crimson dorsal tail fins
    add_wing(col, "Helios_RearFin",
        [(-1.05, 0.68, 0.20), (-2.12, 0.68, 0.20), (-2.12, 0.54, 0.20), (-1.05, 0.54, 0.20)],
        [(-1.68, 1.56, 0.88), (-2.42, 1.60, 0.86), (-2.42, 1.50, 0.86), (-1.68, 1.46, 0.88)],
        M["hull_crimson"], mirror_y=True)

    add_thruster_with_plume(col, "Helios_Eng", (-1.88, 0.72, 0.0), 0.36, 1.35, M["hull_gunmetal"], M["hull_dark"], M["glow_orange"], M["plume_orange"], mirror_y=True)

def build_bastion(col, M):
    """BASTION-II: COMPLETELY REBUILT Armored UNSC/Hiigaran Heavy Cruiser with twin angled shield rams & sloped bridge!"""
    # Sculpted armored main citadel hull with angled bow & broadside bevels
    add_loft(col, "Bastion_Hull", [
        (-2.40, hex_ring(0.92, 0.54)),
        (-0.80, hex_ring(1.12, 0.66)),
        (0.95,  hex_ring(0.96, 0.56)),
        (2.10,  hex_ring(0.62, 0.38)),
        (2.55,  hex_ring(0.32, 0.22)),
    ], M["hull_gunmetal"], bevel=0.03)

    # Sloped upper armored deck carapace
    add_loft(col, "Bastion_Deck", [
        (-2.1, hex_ring(0.72, 0.22)),
        (0.2,  hex_ring(0.82, 0.26)),
        (1.65, hex_ring(0.55, 0.18)),
    ], M["hull_teal"], bevel=0.024).location.z = 0.52

    # Multi-tiered raked starship command bridge (NO stacked cubes!)
    add_sloped_bridge(col, "Bastion_Bridge", (-0.95, 0.0, 0.86), (1.38, 0.92, 0.74), M["hull_gunmetal"], M["hull_teal"], M["glow_cyan"])

    # Sculpted dorsal twin-barrel naval defensive turret
    add_heavy_turret(col, "Bastion_Turret", (0.78, 0.0, 0.78), 0.92, M["hull_teal"], M["hull_dark"], M["glow_teal"])

    # Heavy angled armored twin catamaran bow-shield pontoons (sleek faceted prows!)
    add_loft(col, "Bastion_Pontoon", [
        (-2.05, [(1.12, 0.32), (1.92, 0.16), (1.92, -0.22), (1.12, -0.34), (1.00, 0.0)]),
        (0.20,  [(1.18, 0.42), (2.15, 0.22), (2.15, -0.28), (1.18, -0.44), (1.02, 0.0)]),
        (1.95,  [(1.08, 0.36), (1.96, 0.18), (1.96, -0.24), (1.08, -0.36), (0.94, 0.0)]),
        (2.72,  [(1.18, 0.16), (1.65, 0.08), (1.65, -0.14), (1.18, -0.18), (1.10, 0.0)]),
    ], M["hull_teal"], bevel=0.025, mirror_y=True)

    # Angled armored wing sponsons bridging hull and pontoons
    add_wing(col, "Bastion_Sponson",
        [(1.25, 0.88, 0.20), (-1.75, 0.96, 0.24), (-1.85, 0.96, -0.24), (1.10, 0.88, -0.22)],
        [(1.55, 1.32, 0.22), (-1.55, 1.32, 0.24), (-1.65, 1.32, -0.24), (1.42, 1.32, -0.22)],
        M["hull_dark"], mirror_y=True)

    # Recessed teal forcefield generator bays on dorsal pontoon decks!
    add_recessed_vent(col, "Bastion_ShieldBay", (0.35, 1.56, 0.36), 1.95, 0.34, 0.12, M["hull_dark"], M["glow_teal"], ribs=6, mirror_y=True)
    # Recessed bow shield emitter slits
    add_recessed_vent(col, "Bastion_BowEmit", (2.32, 1.48, 0.14), 0.72, 0.24, 0.10, M["hull_dark"], M["glow_cyan"], rot=(0, 0.22, -0.14), ribs=3, mirror_y=True)

    # Quad heavy armored thrusters with teal plumes
    add_thruster_with_plume(col, "Bastion_EngOut", (-2.05, 1.52, -0.02), 0.34, 1.15, M["hull_dark"], M["hull_gunmetal"], M["glow_teal"], M["plume_teal"], mirror_y=True)
    add_thruster_with_plume(col, "Bastion_EngIn",  (-2.32, 0.50,  0.00), 0.30, 1.00, M["hull_gunmetal"], M["hull_dark"], M["glow_cyan"], M["plume_cyan"], mirror_y=True)

# === ENEMIES (All built facing +X; camera mirrors to face LEFT cleanly!) ===

def build_scout_drone(col, M):
    """Sleek crimson-obsidian hunter dart with hooded optical sensor & twin swept blades."""
    add_loft(col, "Scout_Hull", [
        (-1.65, hex_ring(0.46, 0.30)),
        (-0.10, hex_ring(0.64, 0.42)),
        (1.45,  hex_ring(0.28, 0.20)),
        (2.05,  hex_ring(0.08, 0.06)),
    ], M["hull_gunmetal"], bevel=0.02)
    add_tapered_block(col, "Scout_Hood", (0.25, 0.0, 0.34), (1.35, 0.62, 0.22), M["hull_crimson"], top_scale=(0.68, 0.62), bevel=0.018)
    # Hooded glowing crimson optic sensor eye
    add_cyl(col, "Scout_OpticRing", (1.25, 0.0, 0.18), 0.20, 0.16, 0.22, M["hull_dark"])
    add_sphere(col, "Scout_Eye", (1.32, 0.0, 0.18), (0.14, 0.15, 0.13), M["glow_red"])
    add_wing(col, "Scout_Blade",
        [(0.65, 0.46, 0.08), (-1.15, 0.50, 0.10), (-1.25, 0.50, -0.08), (0.45, 0.46, -0.08)],
        [(-0.75, 2.02, 0.24), (-1.75, 2.08, 0.26), (-1.80, 2.08, 0.16), (-0.85, 2.02, 0.16)],
        M["hull_crimson"], mirror_y=True)
    add_recessed_vent(col, "Scout_Vent", (-0.52, 1.15, 0.14), 0.78, 0.16, 0.07, M["hull_dark"], M["glow_red"], rot=(0.12, 0, -0.62), ribs=3, mirror_y=True)
    add_thruster_with_plume(col, "Scout_Eng", (-1.58, 0.0, 0.0), 0.25, 0.85, M["hull_dark"], M["hull_gunmetal"], M["glow_red"], M["plume_red"], mirror_y=False)

def build_corsair_raider(col, M):
    """Twin-pronged copper pirate raider with angular cockpit, gatling pods & recessed flame vents."""
    add_loft(col, "Corsair_Core", [
        (-1.95, hex_ring(0.66, 0.38)),
        (0.25,  hex_ring(0.78, 0.44)),
        (1.45,  hex_ring(0.44, 0.26)),
    ], M["hull_gunmetal"], bevel=0.022)
    add_sculpted_canopy(col, "Corsair_Canopy", (0.65, 0, 0.32), 1.18, 0.34, 0.28, M["canopy_amber"], M["hull_dark"])
    # Twin beveled forward armored mandibles
    add_wing(col, "Corsair_Fang",
        [(1.25, 0.42, 0.18), (0.10, 0.65, 0.20), (0.05, 0.65, -0.18), (1.15, 0.42, -0.16)],
        [(2.55, 0.82, 0.08), (1.35, 0.96, 0.12), (1.30, 0.96, -0.12), (2.48, 0.82, -0.08)],
        M["hull_copper"], mirror_y=True)
    add_wing(col, "Corsair_Wing",
        [(0.42, 0.68, 0.08), (-1.52, 0.72, 0.10), (-1.62, 0.72, -0.08), (0.22, 0.68, -0.08)],
        [(-0.28, 2.15, -0.18), (-1.72, 2.20, -0.16), (-1.78, 2.20, -0.28), (-0.38, 2.15, -0.28)],
        M["hull_copper"], mirror_y=True)
    add_recessed_vent(col, "Corsair_Vent", (-0.52, 1.38, -0.02), 0.95, 0.20, 0.08, M["hull_dark"], M["glow_orange"], rot=(-0.12, 0, -0.35), ribs=4, mirror_y=True)
    add_cyl(col, "Corsair_Gun", (2.05, 0.92, -0.04), 0.08, 0.06, 1.35, M["hull_dark"], mirror_y=True)
    add_cyl(col, "Corsair_GunTip", (2.72, 0.92, -0.04), 0.06, 0.05, 0.12, M["glow_orange"], mirror_y=True, bevel=0)
    add_thruster_with_plume(col, "Corsair_Eng", (-1.88, 0.56, 0.02), 0.28, 1.08, M["hull_dark"], M["hull_gunmetal"], M["glow_orange"], M["plume_orange"], mirror_y=True)

def build_shield_sentinel(col, M):
    """REBUILT: Armored cobalt frigate with curved chevron shield emitter wings linked by hydraulic struts!"""
    add_loft(col, "Sent_Hull", [
        (-1.90, hex_ring(0.76, 0.52)),
        (0.35,  hex_ring(0.92, 0.60)),
        (1.85,  hex_ring(0.58, 0.38)),
        (2.45,  hex_ring(0.24, 0.18)),
    ], M["hull_gunmetal"], bevel=0.028)
    add_sloped_bridge(col, "Sent_Bridge", (-0.45, 0.0, 0.76), (1.15, 0.72, 0.56), M["hull_cobalt"], M["hull_dark"], M["glow_cyan"])

    # Armored hydraulic struts out to twin angled chevron shield wings (NO floating brick!)
    add_tapered_block(col, "Sent_Strut", (0.15, 1.15, 0.0), (0.78, 0.85, 0.24), M["hull_dark"], top_scale=(0.8, 0.8), mirror_y=True, bevel=0.015)
    add_loft(col, "Sent_ShieldWing", [
        (-1.25, [(1.52, 0.42), (1.88, 0.24), (1.88, -0.24), (1.52, -0.42), (1.42, 0.0)]),
        (0.45,  [(1.62, 0.62), (2.06, 0.34), (2.06, -0.34), (1.62, -0.62), (1.48, 0.0)]),
        (1.85,  [(1.48, 0.34), (1.80, 0.18), (1.80, -0.18), (1.48, -0.34), (1.38, 0.0)]),
    ], M["hull_cobalt"], bevel=0.024, mirror_y=True)
    # Recessed cyan energy emitter trenches inside the shield wings
    add_recessed_vent(col, "Sent_Emit", (0.35, 1.98, 0.0), 1.68, 0.24, 0.14, M["hull_dark"], M["glow_cyan"], rot=(math.pi / 2, 0, 0), ribs=5, mirror_y=True)
    add_thruster_with_plume(col, "Sent_Eng", (-1.92, 0.54, 0.0), 0.30, 1.02, M["hull_dark"], M["hull_gunmetal"], M["glow_blue"], M["plume_cyan"], mirror_y=True)

def build_jammer_probe(col, M):
    """REBUILT: Directional alien-tech ECM emitter craft with forward parabolic sensor jaws & violet gyro rings!"""
    add_sphere(col, "Jam_Core", (0, 0, 0), (0.88, 0.78, 0.78), M["hull_obsidian"])
    # Forward armored emitter hood & glaring directional violet lens (unmistakably faces forward!)
    add_cyl(col, "Jam_Hood", (0.72, 0, 0), 0.62, 0.42, 0.68, M["hull_violet"])
    add_sphere(col, "Jam_Eye", (0.98, 0, 0), (0.28, 0.36, 0.36), M["glow_violet"])
    # 3 forward-jutting ECM focusing prongs
    for i in range(3):
        a = i * math.tau / 3 + math.pi / 6
        y, z = math.cos(a) * 0.68, math.sin(a) * 0.68
        add_tapered_block(col, f"Jam_Prong{i}", (1.35, y, z), (1.35, 0.16, 0.22), M["hull_gunmetal"], top_scale=(0.55, 0.65), rot=(a, 0, -0.18), bevel=0.012)
        add_cyl(col, f"Jam_ProngTip{i}", (1.98, y * 0.85, z * 0.85), 0.06, 0.03, 0.24, M["glow_violet"], bevel=0)
    # Tilted gyroscopic rings
    add_torus(col, "Jam_Ring1", (-0.15, 0, 0), 1.48, 0.10, M["hull_violet"], rot=(0.42, 0.48, 0))
    add_torus(col, "Jam_Ring2", (-0.15, 0, 0), 1.76, 0.08, M["glow_violet"], rot=(-0.55, 0.78, 0.25))
    # Rear stabilizer fin + thruster so direction reads instantly!
    add_wing(col, "Jam_Tail", [(-0.4, 0.12, 0.45), (-1.45, 0.10, 0.25), (-1.45, -0.10, 0.25), (-0.4, -0.12, 0.45)],
             [(-1.2, 0.05, 1.35), (-1.9, 0.04, 1.25), (-1.9, -0.04, 1.25), (-1.2, -0.05, 1.35)], M["hull_dark"], mirror_y=False)
    add_thruster_with_plume(col, "Jam_Eng", (-1.15, 0, 0), 0.34, 0.78, M["hull_dark"], M["hull_violet"], M["glow_violet"], M["plume_violet"], mirror_y=False)

def build_plasma_destroyer(col, M):
    """Heavy twin-hull crimson artillery destroyer with sculpted dorsal plasma battery & louvered wing vents."""
    add_loft(col, "Dest_Hull", [
        (-2.35, hex_ring(1.06, 0.56)),
        (0.05,  hex_ring(1.22, 0.66)),
        (1.75,  hex_ring(0.88, 0.48)),
        (2.68,  hex_ring(0.42, 0.24)),
    ], M["hull_crimson"], bevel=0.03)
    add_sloped_bridge(col, "Dest_Bridge", (-1.15, 0.0, 0.80), (1.18, 0.88, 0.62), M["hull_obsidian"], M["hull_crimson"], M["glow_orange"])
    # Heavy twin-barrel sculpted dorsal plasma mortar turret
    add_heavy_turret(col, "Dest_Mortar", (0.55, 0.0, 0.74), 1.35, M["hull_obsidian"], M["hull_gunmetal"], M["glow_orange"])
    add_wing(col, "Dest_Wing",
        [(1.25, 1.02, 0.16), (-1.75, 1.08, 0.22), (-1.85, 1.08, -0.18), (1.05, 1.02, -0.16)],
        [(0.45, 2.32, -0.04), (-1.85, 2.38, -0.02), (-1.95, 2.38, -0.22), (0.25, 2.32, -0.22)],
        M["hull_obsidian"], mirror_y=True)
    add_recessed_vent(col, "Dest_Vent", (-0.35, 1.68, 0.10), 1.48, 0.28, 0.10, M["hull_dark"], M["glow_red"], rot=(0.06, 0, -0.28), ribs=5, mirror_y=True)
    add_thruster_with_plume(col, "Dest_Eng", (-2.28, 0.72, 0.0), 0.38, 1.35, M["hull_dark"], M["hull_gunmetal"], M["glow_orange"], M["plume_orange"], mirror_y=True)

def build_phantom_assassin(col, M):
    """Sleek carbon-violet crescent stealth striker with recessed magenta plasma blade channels."""
    add_loft(col, "Phan_Body", [
        (-1.85, hex_ring(0.48, 0.30)),
        (0.20,  hex_ring(0.66, 0.38)),
        (2.35,  hex_ring(0.14, 0.09)),
    ], M["hull_obsidian"], bevel=0.02)
    add_sculpted_canopy(col, "Phan_Canopy", (0.72, 0, 0.26), 1.25, 0.28, 0.24, M["canopy_violet"], M["hull_violet"])
    add_wing(col, "Phan_Scythe",
        [(0.72, 0.46, 0.07), (-1.25, 0.50, 0.09), (-1.35, 0.50, -0.05), (0.52, 0.46, -0.05)],
        [(2.18, 2.48, 0.02), (0.98, 2.60, 0.04), (0.92, 2.60, -0.04), (2.08, 2.48, -0.04)],
        M["hull_violet"], mirror_y=True)
    add_recessed_vent(col, "Phan_BladeGlow", (1.28, 1.52, 0.06), 1.55, 0.16, 0.07, M["hull_obsidian"], M["glow_violet"], rot=(0, 0, 0.65), ribs=5, mirror_y=True)
    add_thruster_with_plume(col, "Phan_Eng", (-1.78, 0.38, 0.0), 0.23, 0.98, M["hull_dark"], M["hull_obsidian"], M["glow_violet"], M["plume_violet"], mirror_y=True)

def build_elite_valkyrie(col, M):
    """REBUILT ELITE: Imperial Crimson & Gold Battlecruiser with sloped gold-trimmed bridge & quad heavy railguns!"""
    add_loft(col, "Valk_Hull", [
        (-2.65, hex_ring(1.18, 0.66)),
        (-0.30, hex_ring(1.36, 0.78)),
        (1.65,  hex_ring(1.04, 0.58)),
        (2.85,  hex_ring(0.48, 0.30)),
        (3.30,  hex_ring(0.20, 0.14)),
    ], M["hull_crimson"], bevel=0.032)

    # Sculpted gold dorsal carapace spine & sloped imperial bridge tower (NO rectangular brick!)
    add_loft(col, "Valk_Spine", [
        (-2.2, hex_ring(0.76, 0.22)),
        (0.4,  hex_ring(0.84, 0.26)),
        (2.0,  hex_ring(0.50, 0.18)),
    ], M["hull_gold"], bevel=0.022).location.z = 0.64
    add_sloped_bridge(col, "Valk_Bridge", (-1.05, 0.0, 1.05), (1.45, 0.88, 0.82), M["hull_obsidian"], M["hull_gold"], M["glow_gold"])

    # Heavy dorsal naval turret + broadside railgun wings
    add_heavy_turret(col, "Valk_Turret", (0.95, 0.0, 0.92), 1.15, M["hull_obsidian"], M["hull_gold"], M["glow_red"])
    add_wing(col, "Valk_Wing",
        [(1.45, 1.08, 0.18), (-1.95, 1.18, 0.24), (-2.05, 1.18, -0.22), (1.25, 1.08, -0.18)],
        [(0.35, 2.78, -0.04), (-2.12, 2.88, -0.02), (-2.22, 2.88, -0.26), (0.15, 2.78, -0.24)],
        M["hull_obsidian"], mirror_y=True)
    add_recessed_vent(col, "Valk_Vent", (-0.45, 1.92, 0.12), 1.55, 0.28, 0.10, M["hull_gold"], M["glow_gold"], rot=(0.08, 0, -0.28), ribs=5, mirror_y=True)

    # Shrouded wing-mounted twin railgun batteries
    add_cyl(col, "Valk_GunPod", (0.45, 2.38, 0.06), 0.20, 0.18, 1.45, M["hull_crimson"], mirror_y=True)
    add_cyl(col, "Valk_Gun1", (1.62, 2.38, 0.12), 0.11, 0.08, 1.85, M["hull_gold"], mirror_y=True)
    add_cyl(col, "Valk_Gun2", (1.45, 2.38, -0.08), 0.10, 0.08, 1.55, M["hull_gunmetal"], mirror_y=True)
    add_cyl(col, "Valk_GunTip", (2.56, 2.38, 0.12), 0.08, 0.07, 0.16, M["glow_red"], mirror_y=True, bevel=0)

    add_thruster_with_plume(col, "Valk_Eng1", (-2.58, 0.78, 0.18), 0.34, 1.25, M["hull_dark"], M["hull_gold"], M["glow_gold"], M["plume_orange"], mirror_y=True)
    add_thruster_with_plume(col, "Valk_Eng2", (-2.52, 0.55, -0.34), 0.28, 1.15, M["hull_dark"], M["hull_gunmetal"], M["glow_red"], M["plume_red"], mirror_y=True)

def build_elite_prism(col, M):
    """REBUILT ELITE: Directional hovering crystalline dread-obelisk with forward spearhead & tethered prism shards!"""
    # Elongated faceted crystalline spearhead hull clearly aiming +X
    add_loft(col, "Prism_Body", [
        (-2.15, hex_ring(0.55, 0.55, 0.45, 0.45)),
        (-0.55, hex_ring(1.22, 1.12, 0.45, 0.45)),
        (1.05,  hex_ring(0.92, 0.84, 0.45, 0.45)),
        (2.85,  hex_ring(0.14, 0.14, 0.45, 0.45)),
    ], M["hull_cobalt"], bevel=0.035)
    add_sphere(col, "Prism_Heart", (0.25, 0, 0), (0.85, 0.85, 0.85), M["glow_cyan"])
    add_torus(col, "Prism_RingA", (-0.15, 0, 0), 1.85, 0.10, M["hull_titanium"], rot=(0.55, 0.42, 0))
    add_torus(col, "Prism_RingB", (-0.15, 0, 0), 2.15, 0.08, M["glow_violet"], rot=(-0.65, 0.65, 0.35))

    # 4 forward-swept orbital crystal lance pods with glowing energy tethers back to core!
    for i in range(4):
        ang = i * math.tau / 4 + math.pi / 4
        y, z = math.cos(ang) * 1.85, math.sin(ang) * 1.85
        add_cyl(col, f"Prism_Shard{i}", (0.85, y, z), 0.30, 0.04, 1.75, M["hull_gunmetal"], rot=(0, math.pi / 2, 0), segs=4)
        add_cyl(col, f"Prism_Tip{i}", (1.72, y, z), 0.12, 0.02, 0.36, M["glow_cyan"], rot=(0, math.pi / 2, 0), segs=4, bevel=0)
        # Glowing cyan tether beam connecting shard to central heart
        add_cyl(col, f"Prism_Tether{i}", (0.40, y * 0.52, z * 0.52), 0.045, 0.045, 1.65, M["glow_cyan"], rot=(ang + math.pi / 2, 0, 0), bevel=0)

def build_void_drone(col, M):
    """REBUILT: Sleek 3-talon predatory void bit-funnel clearly facing forward with curved scythe claws!"""
    add_sphere(col, "VD_Core", (0, 0, 0), (0.62, 0.56, 0.56), M["hull_obsidian"])
    add_sphere(col, "VD_Eye", (0.50, 0, 0), (0.34, 0.34, 0.34), M["glow_violet"])
    add_torus(col, "VD_Halo", (0.05, 0, 0), 1.08, 0.08, M["glow_cyan"], rot=(0, math.pi / 2, 0))
    # 3 curved tapering predatory talons pointing forward (+X)
    for i in range(3):
        ang = i * math.tau / 3 + math.pi / 6
        cy, cz = math.cos(ang), math.sin(ang)
        add_tapered_block(col, f"VD_Base{i}", (-0.15, cy * 0.92, cz * 0.92), (1.15, 0.24, 0.36), M["hull_violet"], top_scale=(0.75, 0.65), rot=(ang, 0, 0), bevel=0.018)
        add_tapered_block(col, f"VD_Claw{i}", (0.88, cy * 0.84, cz * 0.84), (1.15, 0.18, 0.22), M["hull_obsidian"], top_scale=(0.35, 0.45), rot=(ang, 0.22 * cz, -0.22 * cy), bevel=0.015)
        add_cyl(col, f"VD_Tip{i}", (1.42, cy * 0.72, cz * 0.72), 0.05, 0.02, 0.26, M["glow_violet"], bevel=0)

def build_void_leviathan(col, M):
    """REBUILT FINAL BOSS: Colossal Gothic-Sci-Fi Void Leviathan Dreadnought with Sloped Cathedral Spire & Singularity Core!"""
    add_loft(col, "Boss_CoreHull", [
        (-3.25, hex_ring(1.58, 0.92)),
        (-1.05, hex_ring(1.92, 1.10)),
        (1.20,  hex_ring(1.48, 0.84)),
        (2.45,  hex_ring(0.88, 0.54)),
    ], M["hull_obsidian"], bevel=0.04)

    add_loft(col, "Boss_Carapace", [
        (-2.85, hex_ring(1.20, 0.44)),
        (-0.85, hex_ring(1.36, 0.56)),
        (0.90,  hex_ring(0.96, 0.40)),
    ], M["hull_violet"], bevel=0.032).location.z = 0.86

    # Sloped Gothic-Sci-Fi Command Cathedral Spire (replaces plain black box!)
    add_sloped_bridge(col, "Boss_Cathedral", (-1.55, 0.0, 1.48), (1.85, 1.10, 1.05), M["hull_obsidian"], M["hull_violet"], M["glow_red"])
    add_heavy_turret(col, "Boss_DeckGun", (0.45, 0.0, 1.28), 1.35, M["hull_obsidian"], M["hull_crimson"], M["glow_violet"])

    # Exposed Dark Singularity Core + Saturated Crimson/Violet Containment Rings!
    add_sphere(col, "Boss_Singularity", (2.75, 0.0, 0.05), (0.68, 0.68, 0.68), M["hull_obsidian"])
    add_torus(col, "Boss_SingRing1", (2.75, 0.0, 0.05), 1.04, 0.10, M["glow_red"], rot=(0.45, 0.28, 0))
    add_torus(col, "Boss_SingRing2", (2.75, 0.0, 0.05), 1.28, 0.08, M["glow_violet"], rot=(-0.55, 0.82, 0.2))
    add_torus(col, "Boss_SingFrame", (2.75, 0.0, 0.05), 1.42, 0.07, M["hull_gunmetal"], rot=(0.15, math.pi / 2, 0))

    # 4 razor-sharp annihilator mandibles clamping around the Singularity
    add_wing(col, "Boss_MandUp",
        [(1.25, 1.08, 0.64), (-0.45, 1.28, 0.74), (-0.45, 1.28, 0.24), (1.25, 1.08, 0.26)],
        [(4.15, 1.50, 0.44), (2.48, 1.88, 0.56), (2.48, 1.88, 0.16), (4.02, 1.50, 0.18)],
        M["hull_obsidian"], mirror_y=True)
    add_wing(col, "Boss_MandLo",
        [(1.25, 1.08, -0.26), (-0.45, 1.28, -0.24), (-0.45, 1.28, -0.74), (1.25, 1.08, -0.64)],
        [(3.92, 1.46, -0.18), (2.38, 1.80, -0.16), (2.38, 1.80, -0.54), (3.80, 1.46, -0.42)],
        M["hull_crimson"], mirror_y=True)
    add_recessed_vent(col, "Boss_MandVent", (2.68, 1.54, 0.46), 1.85, 0.22, 0.10, M["hull_dark"], M["glow_red"], rot=(0.1, 0, -0.12), ribs=5, mirror_y=True)

    # Colossal multi-tiered dreadnought wings with recessed glowing void reactor channels
    add_wing(col, "Boss_MainWing",
        [(0.65, 1.48, 0.34), (-2.65, 1.58, 0.44), (-2.85, 1.58, -0.36), (0.45, 1.48, -0.28)],
        [(-0.35, 4.18, -0.18), (-2.85, 4.28, -0.10), (-3.05, 4.28, -0.48), (-0.55, 4.18, -0.42)],
        M["hull_obsidian"], mirror_y=True)
    add_wing(col, "Boss_UpperWing",
        [(-0.35, 1.38, 0.60), (-2.45, 1.44, 0.64), (-2.55, 1.44, 0.40), (-0.45, 1.38, 0.38)],
        [(-1.50, 3.28, 1.44), (-3.12, 3.38, 1.50), (-3.22, 3.38, 1.30), (-1.60, 3.28, 1.26)],
        M["hull_violet"], mirror_y=True)

    add_recessed_vent(col, "Boss_WingVent1", (-1.15, 2.76, 0.16), 2.10, 0.30, 0.12, M["hull_dark"], M["glow_violet"], rot=(0.14, 0, -0.25), ribs=6, mirror_y=True)
    add_recessed_vent(col, "Boss_WingVent2", (-1.85, 2.28, 1.04), 1.45, 0.24, 0.10, M["hull_dark"], M["glow_red"], rot=(0.42, 0, -0.25), ribs=4, mirror_y=True)

    # 5 colossal roaring dreadnought thrusters
    add_thruster_with_plume(col, "Boss_Eng1", (-3.18, 1.18, 0.24), 0.46, 1.52, M["hull_dark"], M["hull_violet"], M["glow_violet"], M["plume_violet"], mirror_y=True)
    add_thruster_with_plume(col, "Boss_Eng2", (-3.08, 0.96, -0.48), 0.38, 1.42, M["hull_dark"], M["hull_crimson"], M["glow_red"], M["plume_red"], mirror_y=True)
    add_thruster_with_plume(col, "Boss_Eng3", (-3.32, 0.0,  0.00), 0.52, 1.55, M["hull_dark"], M["hull_obsidian"], M["glow_red"], M["plume_red"], mirror_y=False)

# ---------------------------------------------------------------------------
# Exact Projected Frustum Camera Fitter (GUARANTEES 0% CLIPPING!) & Studio Rig
# ---------------------------------------------------------------------------

def setup_studio_rig(scene, facing_right=True, rim_color=(0.25, 0.78, 1.0), fill_color=(0.35, 0.20, 0.85)):
    rig_col = bpy.data.collections.new("StudioRig")
    scene.collection.children.link(rig_col)

    sign_y = -1.0 if facing_right else 1.0
    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 50.0
    cam_data.sensor_width = 36.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    rig_col.objects.link(cam_obj)
    scene.camera = cam_obj

    def add_area_light(name, loc, energy, size, color):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        rig_col.objects.link(lo)

    # Strong studio 4-light setup for metallic aerospace clarity (lifts dark undersides too!)
    add_area_light("KeyLight",    (4.8,  sign_y * 4.5,  7.2), 920,  5.0, (1.0, 0.98, 0.95))
    add_area_light("RimLight",    (-5.8, -sign_y * 4.8, 5.6), 1200, 4.5, rim_color)
    add_area_light("UnderFill",   (1.5,  sign_y * 5.8, -4.8), 520,  7.0, fill_color)
    add_area_light("NoseKicker",  (7.0, -sign_y * 2.5,  3.2), 480,  3.5, (0.85, 0.94, 1.0))

    return rig_col, cam_obj

def exact_frame_collection(scene, col, cam_obj, facing_right=True, fill_ratio=0.84):
    """Project EVERY vertex into camera space and compute exact camera distance & target so 0% clips!"""
    bpy.context.view_layer.update()
    bank_roll = math.radians(-16 if facing_right else 16)
    pitch = math.radians(-4)

    root = bpy.data.objects.new(f"{col.name}_Root", None)
    col.objects.link(root)
    for o in list(col.objects):
        if o != root:
            o.parent = root
    root.rotation_euler = (bank_roll, pitch, 0.0)
    bpy.context.view_layer.update()

    # Collect all world-space mesh bounding corners (evaluated with modifiers like Mirror!)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in col.objects:
        if o.type == 'MESH':
            eo = o.evaluated_get(depsgraph)
            mw = eo.matrix_world
            for c in eo.bound_box:
                pts.append(mw @ Vector(c))

    min_v = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_v = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (min_v + max_v) * 0.5

    # Heroic elevated 3/4 view angle: shows BOTH wings, dorsal details, cockpit, cannons & thruster plumes!
    sign_y = -1.0 if facing_right else 1.0
    view_dir = Vector((0.46, sign_y * 0.74, 0.62)).normalized()

    # Orient camera at initial distance looking at center
    cam_obj.location = center + view_dir * 10.0
    cam_obj.rotation_euler = (center - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()

    cam_inv = cam_obj.matrix_world.inverted()
    aspect = scene.render.resolution_x / scene.render.resolution_y
    tan_x = (cam_obj.data.sensor_width * 0.5) / cam_obj.data.lens
    tan_y = tan_x / aspect

    # Find exact camera-space extents & recenter optical target
    cam_pts = [cam_inv @ p for p in pts]
    min_cx = min(p.x for p in cam_pts); max_cx = max(p.x for p in cam_pts)
    min_cy = min(p.y for p in cam_pts); max_cy = max(p.y for p in cam_pts)
    mid_cx = (min_cx + max_cx) * 0.5
    mid_cy = (min_cy + max_cy) * 0.5

    # Shift target in world space so projected silhouette sits dead-center
    right_vec = cam_obj.matrix_world.to_3x3() @ Vector((1, 0, 0))
    up_vec = cam_obj.matrix_world.to_3x3() @ Vector((0, 1, 0))
    target = center + right_vec * mid_cx + up_vec * mid_cy

    # Compute exact minimum distance required so every corner fits inside fill_ratio of frustum
    req_dist = 4.0
    for p in pts:
        rel = p - target
        px = abs(rel.dot(right_vec))
        py = abs(rel.dot(up_vec))
        pz = rel.dot(view_dir)  # positive toward camera
        dx = px / (tan_x * fill_ratio) + pz
        dy = py / (tan_y * fill_ratio) + pz
        req_dist = max(req_dist, dx, dy)

    cam_obj.location = target + view_dir * req_dist
    cam_obj.rotation_euler = (target - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()

# ---------------------------------------------------------------------------
# Master Fleet Build & Render Pipeline
# ---------------------------------------------------------------------------

FLEET = [
    ("aegis",            build_aegis,            True,  (0.18, 0.84, 1.0), (0.28, 0.42, 1.0), 720, 460, 44),
    ("helios",           build_helios,           True,  (1.0, 0.44, 0.12), (0.95, 0.18, 0.25), 720, 460, 44),
    ("bastion",          build_bastion,          True,  (0.14, 0.96, 0.84), (0.16, 0.58, 1.0), 720, 460, 44),
    ("scout_drone",      build_scout_drone,      False, (1.0, 0.20, 0.35), (0.45, 0.12, 0.32), 540, 380, 36),
    ("corsair_raider",   build_corsair_raider,   False, (1.0, 0.50, 0.14), (0.78, 0.18, 0.12), 560, 380, 36),
    ("shield_sentinel",  build_shield_sentinel,  False, (0.18, 0.82, 1.0), (0.24, 0.32, 0.92), 580, 400, 36),
    ("jammer_probe",     build_jammer_probe,     False, (0.82, 0.26, 1.0), (0.35, 0.18, 0.92), 540, 400, 36),
    ("plasma_destroyer", build_plasma_destroyer, False, (1.0, 0.34, 0.10), (0.90, 0.12, 0.22), 620, 440, 38),
    ("phantom_assassin", build_phantom_assassin, False, (0.90, 0.26, 1.0), (0.95, 0.20, 0.58), 600, 420, 38),
    ("elite_valkyrie",   build_elite_valkyrie,   False, (1.0, 0.78, 0.20), (0.95, 0.14, 0.26), 720, 480, 44),
    ("elite_prism",      build_elite_prism,      False, (0.30, 0.88, 1.0), (0.78, 0.24, 1.0), 660, 480, 40),
    ("void_drone",       build_void_drone,       False, (0.78, 0.24, 1.0), (0.18, 0.82, 1.0), 480, 380, 34),
    ("void_leviathan",   build_void_leviathan,   False, (0.98, 0.16, 0.40), (0.68, 0.18, 1.0), 900, 620, 52),
]

def main():
    clear_scene()
    scene = bpy.context.scene
    setup_world(scene)
    M = build_materials()

    built_cols = []
    for ship_id, builder, facing_right, rim_col, fill_col, w, h, samples in FLEET:
        col = bpy.data.collections.new(f"Ship_{ship_id}")
        scene.collection.children.link(col)
        builder(col, M)
        col.hide_render = True
        col.hide_viewport = True
        built_cols.append((ship_id, col, facing_right, rim_col, fill_col, w, h, samples))

    for ship_id, col, facing_right, rim_col, fill_col, w, h, samples in built_cols:
        col.hide_render = False
        col.hide_viewport = False
        setup_render(scene, width=w, height=h, samples=samples)
        rig_col, cam_obj = setup_studio_rig(scene, facing_right=facing_right, rim_color=rim_col, fill_color=fill_col)
        exact_frame_collection(scene, col, cam_obj, facing_right=facing_right, fill_ratio=0.86)

        out_path = os.path.join(OUT_DIR, f"{ship_id}.png")
        scene.render.filepath = out_path
        print(f"[AETHER-BLENDER-V2] Rendering {ship_id} ({w}x{h}, {samples} spp)...")
        bpy.ops.render.render(write_still=True)

        for obj in list(rig_col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(rig_col)
        col.hide_render = True
        col.hide_viewport = True

    # Arrange all 13 ships on a clean showcase grid inside aether_fleet.blend
    for idx, (ship_id, col, facing_right, rim_col, fill_col, w, h, samples) in enumerate(built_cols):
        col.hide_render = False
        col.hide_viewport = False
        root = bpy.data.objects.get(f"{col.name}_Root")
        if root:
            root.location = ((idx % 4) * 9.5, -(idx // 4) * 9.5, 0.0)
    rig_col, cam_obj = setup_studio_rig(scene, facing_right=True, rim_color=(0.22, 0.82, 1.0), fill_color=(0.45, 0.22, 0.95))
    cam_obj.location = Vector((14.0, -24.0, 18.0))
    cam_obj.rotation_euler = (Vector((14.0, -10.0, 0.0)) - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"[AETHER-BLENDER-V2] Saved polished 3D fleet project -> {BLEND_OUT}")
    print("[AETHER-BLENDER-V2] ALL 13 STARSHIPS V2 RENDERED SUCCESSFULLY!")

if __name__ == "__main__":
    main()
