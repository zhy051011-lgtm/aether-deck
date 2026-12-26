import bpy
import math
import os
import sys

SCRIPT_DIR = r"C:\Users\小赵\.gemini\antigravity\scratch\aether-deck\blender"
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_fleet as bf

OUT_DIR = bf.OUT_DIR


def build_extra_materials(M):
    M["hull_emerald"] = bf.make_armor_mat(
        "HullEmerald", (0.05, 0.42, 0.30), (0.01, 0.14, 0.10),
        metallic=0.82, roughness=0.23, coat=0.52, panel_scale=4.4
    )
    M["hull_pearl"] = bf.make_armor_mat(
        "HullPearl", (0.64, 0.68, 0.74), (0.18, 0.22, 0.28),
        metallic=0.76, roughness=0.20, coat=0.60, panel_scale=4.0
    )
    M["glow_magenta"] = bf.make_neon_mat(
        "NeonMagenta", (1.0, 0.58, 0.96), (0.86, 0.04, 0.70), 6.0
    )
    M["glow_emerald"] = bf.make_neon_mat(
        "NeonEmerald", (0.55, 1.0, 0.80), (0.02, 0.86, 0.46), 5.8
    )
    M["plume_emerald"] = bf.make_plume_mat("PlumeEmerald", (0.10, 0.98, 0.58), 5.0)
    M["canopy_emerald"] = bf.make_canopy_mat("CanopyEmerald", (0.01, 0.14, 0.10), (0.08, 0.95, 0.58), 1.15)
    return M


def build_spectre(col, M):
    """SPECTRE-X: Razor-sharp Obsidian & Violet Forward-Swept Stealth Assassin Warship (facing +X)."""
    # Ultra-sleek faceted stealth fuselage
    bf.add_loft(col, "Spec_Hull", [
        (-2.35, bf.hex_ring(0.54, 0.28)),
        (-0.90, bf.hex_ring(0.76, 0.36)),
        (0.55,  bf.hex_ring(0.56, 0.30)),
        (1.95,  bf.hex_ring(0.28, 0.16)),
        (3.15,  bf.hex_ring(0.06, 0.04)),
    ], M["hull_obsidian"], bevel=0.020)

    # Dorsal stealth violet spine & razor fin
    bf.add_loft(col, "Spec_Spine", [
        (-2.15, bf.hex_ring(0.28, 0.14)),
        (-0.45, bf.hex_ring(0.36, 0.22)),
        (0.65,  bf.hex_ring(0.22, 0.12)),
    ], M["hull_violet"], bevel=0.015).location.z = 0.28

    bf.add_sculpted_canopy(col, "Spec_Canopy", (0.72, 0.0, 0.24), 1.55, 0.32, 0.28, M["canopy_violet"], M["hull_obsidian"])

    # Signature aggressive FORWARD-SWEPT stealth scythe wings!
    bf.add_wing(col, "Spec_ForwardWing",
        [(0.45, 0.55, 0.08), (-1.95, 0.65, 0.12), (-2.15, 0.65, -0.06), (0.25, 0.55, -0.06)],
        [(2.15, 2.55, -0.04), (0.45, 2.72, -0.02), (0.35, 2.72, -0.10), (2.05, 2.55, -0.10)],
        M["hull_obsidian"], mirror_y=True)

    # Layered violet stealth armor trim along scythe leading edges
    bf.add_wing(col, "Spec_WingArmor",
        [(0.20, 0.72, 0.13), (-1.35, 0.78, 0.15), (-1.45, 0.78, 0.05), (0.05, 0.72, 0.05)],
        [(1.55, 2.08, 0.02), (0.35, 2.18, 0.04), (0.28, 2.18, -0.02), (1.48, 2.08, -0.02)],
        M["hull_violet"], mirror_y=True)

    # Glowing magenta plasma blade edges + recessed stealth heat vents
    bf.add_recessed_vent(col, "Spec_Vent", (0.35, 1.52, 0.09), 1.38, 0.20, 0.07, M["hull_dark"], M["glow_magenta"], rot=(0.04, 0.02, 0.72), ribs=5, mirror_y=True)

    # Secondary swept rear tail blades & canted stealth vertical fins
    bf.add_wing(col, "Spec_RearFin",
        [(-1.10, 0.55, 0.06), (-2.25, 0.52, 0.06), (-2.30, 0.52, -0.05), (-1.15, 0.55, -0.05)],
        [(-2.05, 1.85, -0.16), (-2.75, 1.88, -0.16), (-2.78, 1.88, -0.22), (-2.08, 1.85, -0.22)],
        M["hull_violet"], mirror_y=True)
    bf.add_wing(col, "Spec_VertFin",
        [(-0.95, 0.50, 0.14), (-2.20, 0.48, 0.12), (-2.20, 0.36, 0.12), (-0.95, 0.38, 0.14)],
        [(-1.75, 1.18, 0.92), (-2.42, 1.22, 0.90), (-2.42, 1.14, 0.90), (-1.75, 1.10, 0.92)],
        M["hull_obsidian"], mirror_y=True)

    # Wingtip phase-blade emitters
    bf.add_cyl(col, "Spec_BladePod", (1.25, 2.58, -0.06), 0.10, 0.08, 1.15, M["hull_dark"], mirror_y=True)
    bf.add_cyl(col, "Spec_BladeTip", (2.10, 2.58, -0.06), 0.05, 0.02, 0.65, M["glow_magenta"], mirror_y=True, bevel=0)

    # Twin recessed stealth violet plasma thrusters
    bf.add_thruster_with_plume(col, "Spec_Eng1", (-2.10, 0.44, 0.04), 0.24, 1.15, M["hull_dark"], M["hull_violet"], M["glow_magenta"], M["plume_violet"], mirror_y=True)
    bf.add_thruster_with_plume(col, "Spec_Eng2", (-2.28, 0.0, -0.08), 0.18, 0.88, M["hull_dark"], M["hull_obsidian"], M["glow_violet"], M["plume_violet"], mirror_y=False)


def build_nexus(col, M):
    """NEXUS-OMEGA: Majestic Pearl-Titanium, Emerald & Gold Psionic Carrier with Orbital Halo & Wingman Drones (facing +X)."""
    # Grand sculpted central carrier spire
    bf.add_loft(col, "Nex_Hull", [
        (-2.55, bf.hex_ring(0.86, 0.48)),
        (-0.85, bf.hex_ring(1.12, 0.62)),
        (0.75,  bf.hex_ring(0.84, 0.48)),
        (2.05,  bf.hex_ring(0.36, 0.22)),
    ], M["hull_pearl"], bevel=0.028)

    # Royal Gold upper dorsal command deck & emerald crystal bridge
    bf.add_loft(col, "Nex_GoldDeck", [
        (-2.15, bf.hex_ring(0.56, 0.20)),
        (-0.55, bf.hex_ring(0.64, 0.24)),
        (0.65,  bf.hex_ring(0.38, 0.14)),
    ], M["hull_gold"], bevel=0.022).location.z = 0.50
    bf.add_sculpted_canopy(col, "Nex_Canopy", (0.28, 0.0, 0.72), 1.38, 0.42, 0.36, M["canopy_emerald"], M["hull_gold"])

    # Forward twin carrier prongs cradling a floating Emerald-Gold Psi Singularity Crystal!
    bf.add_wing(col, "Nex_Prong",
        [(0.95, 0.68, 0.22), (-0.45, 0.96, 0.26), (-0.55, 0.96, -0.20), (0.85, 0.68, -0.18)],
        [(2.95, 1.04, 0.12), (1.75, 1.24, 0.16), (1.65, 1.24, -0.14), (2.85, 1.04, -0.12)],
        M["hull_emerald"], mirror_y=True)
    bf.add_recessed_vent(col, "Nex_ProngGlow", (1.85, 1.08, 0.15), 1.25, 0.16, 0.07, M["hull_gold"], M["glow_emerald"], rot=(0.04, 0, 0.08), ribs=5, mirror_y=True)

    # Radiant floating Psi Core + Clean Non-Clipping Concentric Orbital Rings!
    bf.add_sphere(col, "Nex_PsiCore", (2.15, 0.0, 0.04), (0.38, 0.38, 0.38), M["glow_emerald"])
    bf.add_torus(col, "Nex_Ring1", (2.15, 0.0, 0.04), 0.58, 0.048, M["hull_gold"], rot=(0.45, 0.62, 0.0))
    bf.add_torus(col, "Nex_Ring2", (-2.25, 0.0, 0.22), 1.68, 0.080, M["hull_gold"], rot=(0.08, math.pi / 2 - 0.10, 0.0))
    bf.add_torus(col, "Nex_Ring2Glow", (-2.25, 0.0, 0.22), 1.54, 0.046, M["glow_emerald"], rot=(0.08, math.pi / 2 - 0.10, 0.0))

    # Broad curved carrier launch bays / wings
    bf.add_wing(col, "Nex_MainWing",
        [(0.35, 0.98, 0.18), (-2.15, 1.05, 0.24), (-2.30, 1.05, -0.20), (0.15, 0.98, -0.16)],
        [(-0.35, 2.95, 0.12), (-2.10, 3.05, 0.16), (-2.22, 3.05, -0.06), (-0.48, 2.95, -0.06)],
        M["hull_pearl"], mirror_y=True)
    bf.add_wing(col, "Nex_WingTrim",
        [(0.10, 1.15, 0.22), (-1.85, 1.22, 0.26), (-1.92, 1.22, 0.12), (-0.05, 1.15, 0.12)],
        [(-0.42, 2.52, 0.16), (-1.75, 2.58, 0.18), (-1.82, 2.58, 0.08), (-0.50, 2.52, 0.08)],
        M["hull_emerald"], mirror_y=True)
    bf.add_recessed_vent(col, "Nex_WingVent", (-0.95, 1.98, 0.19), 1.48, 0.24, 0.09, M["hull_gold"], M["glow_emerald"], rot=(0.06, 0, -0.24), ribs=6, mirror_y=True)

    # Hovering autonomous mini Wingman Drones flanking the carrier!
    bf.add_sphere(col, "Nex_DroneBody", (0.55, 2.75, 0.58), (0.36, 0.20, 0.16), M["hull_gold"], mirror_y=True)
    bf.add_sphere(col, "Nex_DroneEye", (0.85, 2.75, 0.58), (0.12, 0.12, 0.12), M["glow_emerald"], mirror_y=True)

    # Triple ionic emerald thrusters
    bf.add_thruster_with_plume(col, "Nex_Eng1", (-2.48, 0.72, 0.06), 0.32, 1.22, M["hull_gunmetal"], M["hull_gold"], M["glow_emerald"], M["plume_emerald"], mirror_y=True)
    bf.add_thruster_with_plume(col, "Nex_Eng2", (-2.58, 0.0, -0.08), 0.36, 1.32, M["hull_gunmetal"], M["hull_emerald"], M["glow_gold"], M["plume_emerald"], mirror_y=False)


NEW_WARSHIPS = [
    ("spectre", build_spectre, True, (0.95, 0.26, 0.92), (0.62, 0.12, 1.0),  720, 460, 44),
    ("nexus",   build_nexus,   True, (0.16, 0.96, 0.62), (1.0, 0.80, 0.24),  720, 460, 44),
]


def main():
    bf.clear_scene()
    scene = bpy.context.scene
    bf.setup_world(scene)
    M = build_extra_materials(bf.build_materials())

    for ship_id, builder, facing_right, rim_col, fill_col, w, h, samples in NEW_WARSHIPS:
        col = bpy.data.collections.new(f"Ship_{ship_id}")
        scene.collection.children.link(col)
        builder(col, M)
        bf.setup_render(scene, width=w, height=h, samples=samples)
        rig_col, cam_obj = bf.setup_studio_rig(scene, facing_right=facing_right, rim_color=rim_col, fill_color=fill_col)
        bf.exact_frame_collection(scene, col, cam_obj, facing_right=facing_right, fill_ratio=0.86)

        out_path = os.path.join(OUT_DIR, f"{ship_id}.png")
        scene.render.filepath = out_path
        print(f"[AETHER-NEW-WARSHIPS] Rendering {ship_id} ({w}x{h}, {samples} spp)...")
        bpy.ops.render.render(write_still=True)

        for obj in list(rig_col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(rig_col)
        col.hide_render = True
        col.hide_viewport = True

    print("[AETHER-NEW-WARSHIPS] BOTH NEW PLAYER WARSHIPS RENDERED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
