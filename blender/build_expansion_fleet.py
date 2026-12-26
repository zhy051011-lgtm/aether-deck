import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

# Reuse our proven Blender 5.3 studio rig, PBR armor & neon shaders from build_fleet.py!
SCRIPT_DIR = r"C:\Users\小赵\.gemini\antigravity\scratch\aether-deck\blender"
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_fleet as bf

OUT_DIR = bf.OUT_DIR

# ---------------------------------------------------------------------------
# 6 Brand-New Act 2 / Act 3 / Final Ultimate Boss 3D Models (all facing +X)
# ---------------------------------------------------------------------------

def build_magma_gunship(col, M):
    """Act 2 Heavy Magma Artillery Gunship: broad twin-boiler armored bomber with molten cannons."""
    bf.add_loft(col, "Magma_Hull", [
        (-2.1, bf.hex_ring(0.96, 0.54)),
        (-0.2, bf.hex_ring(1.16, 0.64)),
        (1.4,  bf.hex_ring(0.92, 0.50)),
        (2.3,  bf.hex_ring(0.45, 0.28)),
    ], M["hull_copper"], bevel=0.028)
    bf.add_sloped_bridge(col, "Magma_Bridge", (-0.85, 0.0, 0.78), (1.15, 0.86, 0.56), M["hull_obsidian"], M["hull_copper"], M["glow_orange"])
    # Twin side molten boiler pods
    bf.add_cyl(col, "Magma_Pod", (0.25, 1.48, -0.02), 0.42, 0.36, 2.35, M["hull_obsidian"], mirror_y=True)
    bf.add_cyl(col, "Magma_PodCore", (0.25, 1.48, 0.30), 0.22, 0.22, 1.45, M["glow_orange"], mirror_y=True, bevel=0)
    bf.add_cyl(col, "Magma_Cannon", (1.68, 1.48, -0.02), 0.16, 0.12, 1.25, M["hull_gunmetal"], mirror_y=True)
    bf.add_cyl(col, "Magma_Tip", (2.32, 1.48, -0.02), 0.11, 0.09, 0.18, M["glow_gold"], mirror_y=True, bevel=0)
    bf.add_tapered_block(col, "Magma_Strut", (0.15, 0.96, 0.0), (1.45, 0.78, 0.32), M["hull_dark"], top_scale=(0.8, 0.8), mirror_y=True)
    bf.add_thruster_with_plume(col, "Magma_Eng", (-2.05, 0.66, 0.0), 0.36, 1.2, M["hull_dark"], M["hull_copper"], M["glow_orange"], M["plume_orange"], mirror_y=True)

def build_gravity_binder(col, M):
    """Act 2/3 Gravity Emitter Frigate: fork-prowed dark-cobalt warship cradling a violet gravity lens."""
    bf.add_loft(col, "Grav_Hull", [
        (-2.2, bf.hex_ring(0.78, 0.48)),
        (-0.4, bf.hex_ring(0.95, 0.56)),
        (0.9,  bf.hex_ring(0.74, 0.44)),
    ], M["hull_cobalt"], bevel=0.026)
    bf.add_sloped_bridge(col, "Grav_Bridge", (-0.85, 0.0, 0.68), (1.1, 0.72, 0.52), M["hull_obsidian"], M["hull_cobalt"], M["glow_violet"])
    # Twin long tuning-fork emitter arms cradling a pulsing gravity sphere
    bf.add_wing(col, "Grav_Fork",
        [(0.8, 0.62, 0.22), (-0.6, 0.85, 0.24), (-0.7, 0.85, -0.22), (0.7, 0.62, -0.20)],
        [(2.9, 1.12, 0.12), (1.4, 1.28, 0.16), (1.3, 1.28, -0.16), (2.8, 1.12, -0.12)],
        M["hull_obsidian"], mirror_y=True)
    bf.add_recessed_vent(col, "Grav_ForkGlow", (1.65, 1.08, 0.14), 1.45, 0.18, 0.08, M["hull_dark"], M["glow_violet"], rot=(0, 0, 0.18), ribs=5, mirror_y=True)
    bf.add_sphere(col, "Grav_Orb", (1.85, 0.0, 0.0), (0.48, 0.48, 0.48), M["glow_violet"])
    bf.add_torus(col, "Grav_OrbRing", (1.85, 0.0, 0.0), 0.72, 0.06, M["glow_cyan"], rot=(0.5, 0.8, 0))
    bf.add_thruster_with_plume(col, "Grav_Eng", (-2.15, 0.48, 0.0), 0.30, 1.05, M["hull_dark"], M["hull_cobalt"], M["glow_violet"], M["plume_violet"], mirror_y=True)

def build_darkmatter_dreadnought(col, M):
    """Act 3 Heavy Darkmatter Dreadnought: sharp stealth obsidian-gold battleship with triple railguns."""
    bf.add_loft(col, "DMD_Hull", [
        (-2.6, bf.hex_ring(1.08, 0.58)),
        (-0.5, bf.hex_ring(1.32, 0.72)),
        (1.6,  bf.hex_ring(0.95, 0.52)),
        (3.1,  bf.hex_ring(0.24, 0.16)),
    ], M["hull_obsidian"], bevel=0.03)
    bf.add_sloped_bridge(col, "DMD_Bridge", (-1.1, 0.0, 0.88), (1.35, 0.84, 0.68), M["hull_obsidian"], M["hull_gold"], M["glow_violet"])
    bf.add_heavy_turret(col, "DMD_Turret", (0.75, 0.0, 0.80), 1.25, M["hull_obsidian"], M["hull_gold"], M["glow_violet"])
    bf.add_wing(col, "DMD_Wing",
        [(1.2, 1.02, 0.16), (-2.0, 1.14, 0.22), (-2.1, 1.14, -0.20), (1.0, 1.02, -0.16)],
        [(0.2, 2.72, -0.06), (-2.2, 2.82, -0.04), (-2.3, 2.82, -0.24), (0.0, 2.72, -0.22)],
        M["hull_violet"], mirror_y=True)
    bf.add_recessed_vent(col, "DMD_Vent", (-0.55, 1.85, 0.10), 1.62, 0.26, 0.10, M["hull_dark"], M["glow_gold"], rot=(0.06, 0, -0.28), ribs=5, mirror_y=True)
    bf.add_thruster_with_plume(col, "DMD_Eng", (-2.55, 0.75, 0.0), 0.38, 1.35, M["hull_dark"], M["hull_gold"], M["glow_violet"], M["plume_violet"], mirror_y=True)

def build_solar_devourer(col, M):
    """ACT 2 BOSS: Solar Devourer — Colossal molten-gold & crimson ring-harvester dreadnought with blazing sun core!"""
    bf.add_loft(col, "Sol_Hull", [
        (-3.0, bf.hex_ring(1.38, 0.84)),
        (-0.8, bf.hex_ring(1.68, 1.00)),
        (1.3,  bf.hex_ring(1.24, 0.72)),
    ], M["hull_crimson"], bevel=0.036)
    bf.add_sloped_bridge(col, "Sol_Bridge", (-1.45, 0.0, 1.24), (1.65, 1.02, 0.88), M["hull_obsidian"], M["hull_gold"], M["glow_gold"])

    # Blazing artificial miniature Star Core cradled inside forward twin solar collector arcs!
    bf.add_sphere(col, "Sol_Sun", (2.35, 0.0, 0.05), (0.82, 0.82, 0.82), M["glow_orange"])
    bf.add_torus(col, "Sol_Corona1", (2.35, 0.0, 0.05), 1.28, 0.10, M["glow_gold"], rot=(0.45, 0.35, 0))
    bf.add_torus(col, "Sol_Corona2", (2.35, 0.0, 0.05), 1.54, 0.08, M["hull_gold"], rot=(-0.55, 0.75, 0.25))

    # Swept golden solar collector jaw wings surrounding the miniature sun
    bf.add_wing(col, "Sol_Jaw",
        [(1.1, 1.12, 0.36), (-1.2, 1.48, 0.44), (-1.4, 1.48, -0.40), (0.9, 1.12, -0.32)],
        [(3.8, 1.85, 0.14), (1.4, 2.45, 0.24), (1.2, 2.45, -0.24), (3.6, 1.85, -0.14)],
        M["hull_obsidian"], mirror_y=True)
    bf.add_wing(col, "Sol_MainWing",
        [(0.4, 1.42, 0.24), (-2.6, 1.52, 0.34), (-2.8, 1.52, -0.30), (0.2, 1.42, -0.22)],
        [(-0.5, 3.85, -0.14), (-2.8, 3.98, -0.06), (-3.0, 3.98, -0.38), (-0.7, 3.85, -0.34)],
        M["hull_copper"], mirror_y=True)
    bf.add_recessed_vent(col, "Sol_WingVent", (-1.15, 2.65, 0.14), 1.95, 0.32, 0.12, M["hull_dark"], M["glow_orange"], rot=(0.12, 0, -0.24), ribs=6, mirror_y=True)
    bf.add_recessed_vent(col, "Sol_JawVent", (2.15, 1.72, 0.22), 1.65, 0.24, 0.10, M["hull_gold"], M["glow_gold"], rot=(0.08, 0, 0.25), ribs=5, mirror_y=True)
    bf.add_thruster_with_plume(col, "Sol_Eng1", (-3.05, 1.05, 0.16), 0.46, 1.45, M["hull_dark"], M["hull_gold"], M["glow_orange"], M["plume_orange"], mirror_y=True)
    bf.add_thruster_with_plume(col, "Sol_Eng2", (-3.15, 0.0, -0.15), 0.50, 1.50, M["hull_dark"], M["hull_crimson"], M["glow_gold"], M["plume_orange"], mirror_y=False)

def build_astral_sentinel(col, M):
    """ACT 3 BOSS: Astral Sentinel — Majestic Titanium-White, Sapphire & Gold Gatekeeper Carrier with orbital halo!"""
    bf.add_loft(col, "Ast_Hull", [
        (-3.2, bf.hex_ring(1.32, 0.78)),
        (-0.8, bf.hex_ring(1.62, 0.94)),
        (1.6,  bf.hex_ring(1.22, 0.68)),
        (3.4,  bf.hex_ring(0.38, 0.24)),
    ], M["hull_titanium"], bevel=0.035)
    bf.add_loft(col, "Ast_Spine", [
        (-2.8, bf.hex_ring(0.88, 0.30)),
        (0.2,  bf.hex_ring(1.02, 0.36)),
        (2.4,  bf.hex_ring(0.55, 0.22)),
    ], M["hull_cobalt"], bevel=0.025).location.z = 0.80
    bf.add_sloped_bridge(col, "Ast_Citadel", (-1.35, 0.0, 1.32), (1.75, 1.05, 0.95), M["hull_titanium"], M["hull_gold"], M["glow_cyan"])
    bf.add_heavy_turret(col, "Ast_Turret", (0.95, 0.0, 1.05), 1.35, M["hull_cobalt"], M["hull_gold"], M["glow_cyan"])

    # Colossal angled Angelic/Gatekeeper double wings + radiant golden-cyan Astral Halo ring!
    bf.add_torus(col, "Ast_Halo", (-0.55, 0.0, 0.25), 2.85, 0.12, M["hull_gold"], rot=(0.15, math.pi / 2 - 0.18, 0))
    bf.add_torus(col, "Ast_HaloGlow", (-0.55, 0.0, 0.25), 2.66, 0.07, M["glow_cyan"], rot=(0.15, math.pi / 2 - 0.18, 0))

    bf.add_wing(col, "Ast_MainWing",
        [(1.2, 1.35, 0.22), (-2.2, 1.45, 0.32), (-2.4, 1.45, -0.28), (1.0, 1.35, -0.22)],
        [(-0.2, 4.10, 0.38), (-2.6, 4.22, 0.45), (-2.8, 4.22, 0.12), (-0.4, 4.10, 0.08)],
        M["hull_titanium"], mirror_y=True)
    bf.add_wing(col, "Ast_LowWing",
        [(0.6, 1.25, -0.24), (-2.0, 1.35, -0.26), (-2.1, 1.35, -0.52), (0.4, 1.25, -0.46)],
        [(-0.8, 3.35, -1.02), (-2.6, 3.45, -1.06), (-2.7, 3.45, -1.26), (-0.9, 3.35, -1.20)],
        M["hull_cobalt"], mirror_y=True)
    bf.add_recessed_vent(col, "Ast_Vent", (-0.75, 2.75, 0.34), 2.15, 0.30, 0.12, M["hull_dark"], M["glow_cyan"], rot=(0.16, 0, -0.22), ribs=6, mirror_y=True)
    bf.add_thruster_with_plume(col, "Ast_Eng1", (-3.22, 1.05, 0.18), 0.44, 1.45, M["hull_gunmetal"], M["hull_gold"], M["glow_cyan"], M["plume_cyan"], mirror_y=True)
    bf.add_thruster_with_plume(col, "Ast_Eng2", (-3.30, 0.0, -0.12), 0.48, 1.50, M["hull_gunmetal"], M["hull_cobalt"], M["glow_blue"], M["plume_cyan"], mirror_y=False)

def build_omega_sovereign(col, M):
    """FINAL ULTIMATE BOSS (ACT 4): OMEGA SOVEREIGN — Crowned Obsidian, Gold & Crimson Cosmic God-Titan!"""
    # Colossal armored cathedral-titan core
    bf.add_loft(col, "Omg_Core", [
        (-3.6, bf.hex_ring(1.75, 1.05)),
        (-1.0, bf.hex_ring(2.15, 1.28)),
        (1.4,  bf.hex_ring(1.65, 0.96)),
        (2.8,  bf.hex_ring(0.98, 0.62)),
    ], M["hull_obsidian"], bevel=0.042)

    # Golden sovereign armored carapace + grand twin-deck spire crown
    bf.add_loft(col, "Omg_GoldPlate", [
        (-3.1, bf.hex_ring(1.32, 0.48)),
        (-0.8, bf.hex_ring(1.52, 0.62)),
        (1.2,  bf.hex_ring(1.05, 0.44)),
    ], M["hull_gold"], bevel=0.032).location.z = 1.02
    bf.add_sloped_bridge(col, "Omg_Throne", (-1.55, 0.0, 1.72), (2.15, 1.28, 1.22), M["hull_obsidian"], M["hull_gold"], M["glow_red"])
    bf.add_heavy_turret(col, "Omg_Turret", (0.78, 0.0, 1.52), 1.55, M["hull_obsidian"], M["hull_gold"], M["glow_red"])

    # Central Omega Singularity Eye suspended between twin massive Sovereign Blades!
    bf.add_sphere(col, "Omg_EyeCore", (3.15, 0.0, 0.08), (0.82, 0.82, 0.82), M["hull_obsidian"])
    bf.add_sphere(col, "Omg_EyePupil", (3.78, 0.0, 0.08), (0.34, 0.46, 0.46), M["glow_red"])
    bf.add_torus(col, "Omg_Ring1", (3.15, 0.0, 0.08), 1.32, 0.12, M["glow_gold"], rot=(0.45, 0.25, 0))
    bf.add_torus(col, "Omg_Ring2", (3.15, 0.0, 0.08), 1.62, 0.10, M["glow_red"], rot=(-0.55, 0.82, 0.2))
    # Giant Vertical Sovereign Halo Crown behind the Spire!
    bf.add_torus(col, "Omg_Crown", (-1.65, 0.0, 0.45), 3.65, 0.15, M["hull_gold"], rot=(0.08, math.pi / 2 - 0.12, 0))
    bf.add_torus(col, "Omg_CrownGlow", (-1.65, 0.0, 0.45), 3.40, 0.09, M["glow_red"], rot=(0.08, math.pi / 2 - 0.12, 0))

    # 4 Colossal Forward Annihilator Mandibles + Triple Tiered Dreadnought Wings!
    bf.add_wing(col, "Omg_JawUp",
        [(1.4, 1.25, 0.72), (-0.5, 1.48, 0.84), (-0.6, 1.48, 0.26), (1.3, 1.25, 0.28)],
        [(4.65, 1.72, 0.50), (2.75, 2.15, 0.64), (2.65, 2.15, 0.18), (4.50, 1.72, 0.20)],
        M["hull_obsidian"], mirror_y=True)
    bf.add_wing(col, "Omg_JawLo",
        [(1.4, 1.25, -0.28), (-0.5, 1.48, -0.26), (-0.6, 1.48, -0.84), (1.3, 1.25, -0.72)],
        [(4.40, 1.68, -0.20), (2.65, 2.08, -0.18), (2.55, 2.08, -0.60), (4.25, 1.68, -0.46)],
        M["hull_crimson"], mirror_y=True)
    bf.add_recessed_vent(col, "Omg_JawVent", (2.95, 1.76, 0.54), 2.15, 0.24, 0.12, M["hull_gold"], M["glow_red"], rot=(0.12, 0, -0.10), ribs=6, mirror_y=True)

    bf.add_wing(col, "Omg_MainWing",
        [(0.7, 1.75, 0.36), (-2.9, 1.88, 0.48), (-3.1, 1.88, -0.40), (0.5, 1.75, -0.32)],
        [(-0.4, 4.85, -0.20), (-3.2, 4.98, -0.10), (-3.4, 4.98, -0.54), (-0.6, 4.85, -0.48)],
        M["hull_obsidian"], mirror_y=True)
    bf.add_wing(col, "Omg_TopWing",
        [(-0.4, 1.58, 0.72), (-2.8, 1.66, 0.78), (-2.9, 1.66, 0.48), (-0.5, 1.58, 0.46)],
        [(-1.7, 3.85, 1.75), (-3.5, 3.96, 1.82), (-3.6, 3.96, 1.58), (-1.8, 3.85, 1.52)],
        M["hull_crimson"], mirror_y=True)

    bf.add_recessed_vent(col, "Omg_WingVent1", (-1.35, 3.25, 0.20), 2.45, 0.34, 0.14, M["hull_gold"], M["glow_red"], rot=(0.14, 0, -0.24), ribs=7, mirror_y=True)
    bf.add_recessed_vent(col, "Omg_WingVent2", (-2.10, 2.70, 1.25), 1.65, 0.26, 0.12, M["hull_dark"], M["glow_gold"], rot=(0.42, 0, -0.24), ribs=5, mirror_y=True)

    # 6 Colossal Sovereign Thrusters
    bf.add_thruster_with_plume(col, "Omg_Eng1", (-3.55, 1.35, 0.28), 0.50, 1.65, M["hull_dark"], M["hull_gold"], M["glow_gold"], M["plume_orange"], mirror_y=True)
    bf.add_thruster_with_plume(col, "Omg_Eng2", (-3.45, 1.08, -0.52), 0.42, 1.52, M["hull_dark"], M["hull_crimson"], M["glow_red"], M["plume_red"], mirror_y=True)
    bf.add_thruster_with_plume(col, "Omg_Eng3", (-3.68, 0.0,  0.00), 0.58, 1.70, M["hull_dark"], M["hull_obsidian"], M["glow_red"], M["plume_red"], mirror_y=False)

EXPANSION_FLEET = [
    ("magma_gunship",          build_magma_gunship,          False, (1.0, 0.48, 0.10), (0.95, 0.15, 0.18), 600, 420, 38),
    ("gravity_binder",         build_gravity_binder,         False, (0.72, 0.28, 1.0), (0.18, 0.72, 1.0),  600, 420, 38),
    ("darkmatter_dreadnought", build_darkmatter_dreadnought, False, (0.98, 0.78, 0.22), (0.72, 0.20, 1.0), 680, 460, 42),
    ("solar_devourer",         build_solar_devourer,         False, (1.0, 0.62, 0.12), (0.98, 0.15, 0.18), 900, 620, 48),
    ("astral_sentinel",        build_astral_sentinel,        False, (0.20, 0.88, 1.0), (1.0, 0.78, 0.22),  900, 620, 48),
    ("omega_sovereign",        build_omega_sovereign,        False, (1.0, 0.20, 0.30), (1.0, 0.76, 0.18),  960, 660, 54),
]

def main():
    bf.clear_scene()
    scene = bpy.context.scene
    bf.setup_world(scene)
    M = bf.build_materials()

    for ship_id, builder, facing_right, rim_col, fill_col, w, h, samples in EXPANSION_FLEET:
        col = bpy.data.collections.new(f"Ship_{ship_id}")
        scene.collection.children.link(col)
        builder(col, M)
        bf.setup_render(scene, width=w, height=h, samples=samples)
        rig_col, cam_obj = bf.setup_studio_rig(scene, facing_right=facing_right, rim_color=rim_col, fill_color=fill_col)
        bf.exact_frame_collection(scene, col, cam_obj, facing_right=facing_right, fill_ratio=0.86)

        out_path = os.path.join(OUT_DIR, f"{ship_id}.png")
        scene.render.filepath = out_path
        print(f"[AETHER-EXPANSION] Rendering {ship_id} ({w}x{h}, {samples} spp)...")
        bpy.ops.render.render(write_still=True)

        for obj in list(rig_col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(rig_col)
        col.hide_render = True
        col.hide_viewport = True

    print("[AETHER-EXPANSION] ALL 6 NEW ACT 2-4 SHIPS & BOSSES RENDERED SUCCESSFULLY!")

if __name__ == "__main__":
    main()
