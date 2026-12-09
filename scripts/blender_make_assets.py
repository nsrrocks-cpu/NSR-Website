"""
Blender render script for Natwar Creative World 3D assets.
Run on a desktop with Blender installed:

  blender -b -P scripts/blender_make_assets.py -- --out ./media

Outputs (transparent PNG, 1600x1600):
  - hero-orb.png      (glass/chrome orb with acid+cobalt lighting)
  - lab-badge.png     (chrome badge / creator-lab emblem)
  - nr-mark-3d.png    (3D NR mark accent)
  - reel-frame.png    (cinematic reel/film frame object)
  - lens-prism.png    (glass lens prism)

After rendering, convert to WebP for smaller size (optional):
  cwebp -q 90 media/hero-orb.png -o media/hero-orb.webp
  cwebp -q 90 media/lab-badge.png -o media/lab-badge.webp
  cwebp -q 90 media/nr-mark-3d.png -o media/nr-mark-3d.webp
  cwebp -q 90 media/reel-frame.png -o media/reel-frame.webp
  cwebp -q 90 media/lens-prism.png -o media/lens-prism.webp

Then commit/push the files in media/ — the site already has slots wired.
"""
import bpy
import math
import sys
import os

# ---------------- args ----------------
argv = sys.argv
argv = argv[argv.index("--") + 1:] if "--" in argv else []
out_dir = "./media"
for i, a in enumerate(argv):
    if a == "--out" and i + 1 < len(argv):
        out_dir = argv[i + 1]
os.makedirs(out_dir, exist_ok=True)

ACID = (0.843, 1.0, 0.243, 1.0)      # #D7FF3E
ELECTRIC = (0.357, 0.42, 1.0, 1.0)   # #5B6BFF
BONE = (0.957, 0.953, 0.933, 1.0)    # #F4F3EE
VOID = (0.031, 0.035, 0.047, 1.0)    # #08090C


def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(size=1600, engine="CYCLES"):
    scene = bpy.context.scene
    scene.render.engine = engine
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    if engine == 'CYCLES':
        scene.cycles.samples = 256
        scene.cycles.use_denoising = True
        # use CPU/GPU auto; desktop user can adjust
    else:
        scene.eevee.taa_render_samples = 128
    scene.view_settings.view_transform = 'Filmic'
    scene.view_settings.look = 'Medium High Contrast'


def add_camera(loc, rot_deg, lens=85):
    bpy.ops.object.camera_add(location=loc, rotation=tuple(math.radians(r) for r in rot_deg))
    cam = bpy.context.active_object
    cam.data.lens = lens
    bpy.context.scene.camera = cam
    return cam


def add_area_light(name, loc, energy, color, size=2.0):
    light_data = bpy.data.lights.new(name=name, type='AREA')
    light_data.energy = energy
    light_data.color = color[:3]
    light_data.size = size
    light_obj = bpy.data.objects.new(name=name, object_data=light_data)
    bpy.context.collection.objects.link(light_obj)
    light_obj.location = loc
    light_obj.rotation_euler = (math.radians(55), 0, math.radians(35))
    return light_obj


def add_point_light(name, loc, energy, color):
    light_data = bpy.data.lights.new(name=name, type='POINT')
    light_data.energy = energy
    light_data.color = color[:3]
    light_obj = bpy.data.objects.new(name=name, object_data=light_data)
    bpy.context.collection.objects.link(light_obj)
    light_obj.location = loc
    return light_obj


def make_glass_material(name="GlassOrb"):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    mix = nodes.new('ShaderNodeMixShader')
    glass = nodes.new('ShaderNodeBsdfGlass')
    principled = nodes.new('ShaderNodeBsdfPrincipled')
    fresnel = nodes.new('ShaderNodeFresnel')

    glass.inputs['Color'].default_value = (0.95, 0.96, 1.0, 1.0)
    glass.inputs['Roughness'].default_value = 0.06
    glass.inputs['IOR'].default_value = 1.45

    principled.inputs['Base Color'].default_value = (0.08, 0.09, 0.12, 1.0)
    principled.inputs['Metallic'].default_value = 0.85
    principled.inputs['Roughness'].default_value = 0.12
    # emission tint
    if 'Emission Color' in principled.inputs:
        principled.inputs['Emission Color'].default_value = (0.15, 0.2, 0.6, 1.0)
        principled.inputs['Emission Strength'].default_value = 0.4
    elif 'Emission' in principled.inputs:
        principled.inputs['Emission'].default_value = (0.15, 0.2, 0.6, 1.0)

    fresnel.inputs['IOR'].default_value = 1.45
    links.new(fresnel.outputs['Fac'], mix.inputs['Fac'])
    links.new(glass.outputs['BSDF'], mix.inputs[1])
    links.new(principled.outputs['BSDF'], mix.inputs[2])
    links.new(mix.outputs['Shader'], out.inputs['Surface'])
    return mat


def make_metal_material(name="Chrome", color=BONE, metallic=1.0, roughness=0.12):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    p = nodes.new('ShaderNodeBsdfPrincipled')
    p.inputs['Base Color'].default_value = color
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = roughness
    links.new(p.outputs['BSDF'], out.inputs['Surface'])
    return mat


def make_emission_material(name="AcidGlow", color=ACID, strength=4.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    e = nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = color
    e.inputs['Strength'].default_value = strength
    links.new(e.outputs['Emission'], out.inputs['Surface'])
    return mat


def smooth(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    try:
        bpy.ops.object.shade_smooth()
    except Exception:
        pass


def render_hero_orb():
    clean_scene()
    setup_render(size=1600, engine='CYCLES')
    scene = bpy.context.scene
    # fallback to EEVEE if cycles not available in this build
    try:
        scene.render.engine = 'CYCLES'
    except Exception:
        scene.render.engine = 'BLENDER_EEVEE'

    # Orb
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1.2, location=(0, 0, 0))
    orb = bpy.context.active_object
    orb.name = "HeroOrb"
    smooth(orb)
    orb.data.materials.append(make_glass_material())

    # Inner core
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.62, location=(0.1, -0.05, -0.05))
    core = bpy.context.active_object
    core.name = "Core"
    smooth(core)
    core.data.materials.append(make_metal_material("CoreMetal", color=(0.18, 0.2, 0.28, 1.0), metallic=1.0, roughness=0.18))

    # Acid ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.55, minor_radius=0.035, location=(0, 0, 0), rotation=(math.radians(72), math.radians(18), 0))
    ring = bpy.context.active_object
    ring.name = "AcidRing"
    smooth(ring)
    ring.data.materials.append(make_metal_material("AcidMetal", color=ACID, metallic=1.0, roughness=0.1))

    # Electric ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.45, minor_radius=0.02, location=(0, 0, 0), rotation=(math.radians(25), math.radians(-35), math.radians(10)))
    ring2 = bpy.context.active_object
    ring2.name = "ElectricRing"
    smooth(ring2)
    ring2.data.materials.append(make_metal_material("ElectricMetal", color=ELECTRIC, metallic=1.0, roughness=0.15))

    # Small accent sphere
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.1, location=(1.25, -0.7, 0.55))
    dot = bpy.context.active_object
    dot.name = "AccentDot"
    smooth(dot)
    dot.data.materials.append(make_emission_material("AcidDot", ACID, strength=8.0))

    # Camera & lights
    add_camera(loc=(0, -4.6, 0.6), rot_deg=(82, 0, 0), lens=85)
    add_area_light("Key", loc=(3.5, -3.0, 3.5), energy=1200, color=BONE, size=3.0)
    add_point_light("AcidLight", loc=(-3.0, -1.5, 1.8), energy=500, color=ACID)
    add_point_light("BlueLight", loc=(2.5, 2.0, -1.0), energy=700, color=ELECTRIC)
    add_point_light("Rim", loc=(-1.5, 3.5, 2.0), energy=900, color=BONE)

    # world (dark but not pure black for reflections)
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.01, 0.012, 0.02, 1.0)
        bg.inputs['Strength'].default_value = 0.4

    out = os.path.join(out_dir, "hero-orb.png")
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out)


def render_lab_badge():
    clean_scene()
    setup_render(size=1600, engine='CYCLES')
    scene = bpy.context.scene
    try:
        scene.render.engine = 'CYCLES'
    except Exception:
        scene.render.engine = 'BLENDER_EEVEE'

    # Base disc
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1.45, depth=0.18, location=(0, 0, 0))
    base = bpy.context.active_object
    base.name = "BadgeBase"
    smooth(base)
    base.data.materials.append(make_metal_material("DarkMetal", color=(0.09, 0.1, 0.13, 1.0), metallic=0.9, roughness=0.25))

    # Outer ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.45, minor_radius=0.09, location=(0, 0, 0))
    ring = bpy.context.active_object
    ring.name = "OuterRing"
    smooth(ring)
    ring.data.materials.append(make_metal_material("AcidMetal", color=ACID, metallic=1.0, roughness=0.1))

    # Inner ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.05, minor_radius=0.035, location=(0, 0, 0.03))
    ring2 = bpy.context.active_object
    ring2.name = "InnerRing"
    smooth(ring2)
    ring2.data.materials.append(make_metal_material("BoneMetal", color=BONE, metallic=1.0, roughness=0.18))

    # "103" text (default Bfont). If font missing, the script still renders the badge.
    try:
        bpy.ops.object.text_add(location=(-0.72, -0.28, 0.12), rotation=(0, 0, 0))
        t = bpy.context.active_object
        t.data.body = "103"
        t.data.size = 0.72
        t.data.extrude = 0.08
        t.data.bevel_depth = 0.015
        t.data.bevel_resolution = 2
        t.data.align_x = 'CENTER'
        t.data.align_y = 'CENTER'
        t.location = (0, -0.05, 0.1)
        t.data.materials.append(make_metal_material("AcidText", color=ACID, metallic=1.0, roughness=0.12))
        bpy.ops.object.convert(target='MESH')
    except Exception as e:
        print("Text creation skipped:", e)

    # "LAB" small label
    try:
        bpy.ops.object.text_add(location=(0, -0.72, 0.1))
        t2 = bpy.context.active_object
        t2.data.body = "CREATOR LAB"
        t2.data.size = 0.16
        t2.data.extrude = 0.04
        t2.data.align_x = 'CENTER'
        t2.data.align_y = 'CENTER'
        t2.location = (0, -0.62, 0.1)
        t2.data.materials.append(make_metal_material("BoneText", color=BONE, metallic=0.6, roughness=0.2))
        bpy.ops.object.convert(target='MESH')
    except Exception as e:
        print("Label creation skipped:", e)

    # Small accent dot
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.08, location=(1.0, 0.95, 0.18))
    dot = bpy.context.active_object
    smooth(dot)
    dot.data.materials.append(make_emission_material("Dot", ELECTRIC, strength=10.0))

    add_camera(loc=(0, -4.2, 2.8), rot_deg=(58, 0, 0), lens=85)
    add_area_light("Key", loc=(3.0, -2.5, 4.0), energy=1400, color=BONE, size=3.0)
    add_point_light("AcidLight", loc=(-2.8, -1.2, 2.0), energy=500, color=ACID)
    add_point_light("BlueLight", loc=(2.6, 2.0, 1.5), energy=600, color=ELECTRIC)

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.01, 0.012, 0.02, 1.0)
        bg.inputs['Strength'].default_value = 0.3

    out = os.path.join(out_dir, "lab-badge.png")
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out)



def render_nr_mark():
    clean_scene()
    setup_render(size=1600, engine='CYCLES')
    scene = bpy.context.scene
    try:
        scene.render.engine = 'CYCLES'
    except Exception:
        scene.render.engine = 'BLENDER_EEVEE'

    # Back plate
    bpy.ops.mesh.primitive_plane_add(size=3.2, location=(0, 0, -0.05))
    plate = bpy.context.active_object
    plate.name = "Plate"
    plate.scale = (1.0, 1.0, 1.0)
    plate.data.materials.append(make_metal_material("PlateMetal", color=(0.06, 0.065, 0.08, 1.0), metallic=0.6, roughness=0.35))

    # NR text (replace with traced logo mesh for exact match)
    try:
        bpy.ops.object.text_add(location=(0, 0, 0.1))
        t = bpy.context.active_object
        t.data.body = "NR"
        t.data.size = 1.2
        t.data.extrude = 0.14
        t.data.bevel_depth = 0.02
        t.data.bevel_resolution = 2
        t.data.align_x = 'CENTER'
        t.data.align_y = 'CENTER'
        t.data.space_character = 1.1
        t.location = (0, -0.1, 0.08)
        t.data.materials.append(make_metal_material("AcidChrome", color=ACID, metallic=1.0, roughness=0.1))
        bpy.ops.object.convert(target='MESH')
    except Exception as e:
        print("NR text skipped:", e)

    # Accent ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.55, minor_radius=0.03, location=(0, 0, 0.02))
    ring = bpy.context.active_object
    smooth(ring)
    ring.data.materials.append(make_metal_material("ElectricRing", color=ELECTRIC, metallic=1.0, roughness=0.12))

    add_camera(loc=(0, -4.8, 2.2), rot_deg=(65, 0, 0), lens=85)
    add_area_light("Key", loc=(3.0, -2.5, 4.0), energy=1400, color=BONE, size=3.0)
    add_point_light("AcidLight", loc=(-2.8, -1.2, 2.0), energy=500, color=ACID)
    add_point_light("BlueLight", loc=(2.6, 2.0, 1.5), energy=700, color=ELECTRIC)

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.01, 0.012, 0.02, 1.0)
        bg.inputs['Strength'].default_value = 0.25

    out = os.path.join(out_dir, "nr-mark-3d.png")
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out)


def render_film_frame():
    clean_scene()
    setup_render(size=1600, engine='CYCLES')
    scene = bpy.context.scene
    try:
        scene.render.engine = 'CYCLES'
    except Exception:
        scene.render.engine = 'BLENDER_EEVEE'

    # Outer frame
    bpy.ops.mesh.primitive_cube_add(size=2.2, location=(0, 0, 0))
    frame = bpy.context.active_object
    frame.name = "FrameOuter"
    frame.scale = (1.0, 0.06, 0.65)
    bpy.ops.object.transform_apply(scale=True)
    frame.data.materials.append(make_metal_material("FrameMetal", color=(0.12, 0.13, 0.16, 1.0), metallic=0.95, roughness=0.2))

    # Inner cut (visual): a slightly smaller dark plane
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, -0.08, 0))
    inner = bpy.context.active_object
    inner.scale = (1.8, 1.0, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    inner.rotation_euler = (math.radians(90), 0, 0)
    inner.data.materials.append(make_metal_material("InnerDark", color=(0.02, 0.02, 0.03, 1.0), metallic=0.2, roughness=0.4))

    # Sprocket holes (simple cylinders)
    for i in range(6):
        x = -1.0 + i * 0.4
        for z in (-0.82, 0.82):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.06, depth=0.12, location=(x, 0, z), rotation=(math.radians(90), 0, 0))
            h = bpy.context.active_object
            h.data.materials.append(make_emission_material("Hole", (0.02,0.02,0.03,1), strength=0.0))

    # Accent strip
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.72, -0.09, -0.45))
    strip = bpy.context.active_object
    strip.scale = (0.45, 0.01, 0.04)
    bpy.ops.object.transform_apply(scale=True)
    strip.data.materials.append(make_metal_material("AcidStrip", color=ACID, metallic=1.0, roughness=0.12))

    add_camera(loc=(0, -5.0, 0.7), rot_deg=(82, 0, 0), lens=70)
    add_area_light("Key", loc=(3.5, -3.0, 3.5), energy=1500, color=BONE, size=3.5)
    add_point_light("AcidLight", loc=(-3.0, -1.5, 1.8), energy=500, color=ACID)
    add_point_light("BlueLight", loc=(2.5, 2.0, -1.0), energy=700, color=ELECTRIC)

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.01, 0.012, 0.02, 1.0)
        bg.inputs['Strength'].default_value = 0.3

    out = os.path.join(out_dir, "reel-frame.png")
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out)


def render_lens_prism():
    clean_scene()
    setup_render(size=1600, engine='CYCLES')
    scene = bpy.context.scene
    try:
        scene.render.engine = 'CYCLES'
    except Exception:
        scene.render.engine = 'BLENDER_EEVEE'

    # Prism
    bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=1.2, depth=1.6, location=(0, 0, 0), rotation=(math.radians(90), 0, math.radians(20)))
    prism = bpy.context.active_object
    prism.name = "Prism"
    smooth(prism)
    prism.data.materials.append(make_glass_material("PrismGlass"))

    # Base ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.5, minor_radius=0.03, location=(0, 0, -0.95), rotation=(math.radians(90), 0, 0))
    ring = bpy.context.active_object
    smooth(ring)
    ring.data.materials.append(make_metal_material("Ring", color=BONE, metallic=1.0, roughness=0.15))

    add_camera(loc=(0.2, -4.8, 0.8), rot_deg=(80, 0, 0), lens=85)
    add_area_light("Key", loc=(3.5, -3.0, 3.5), energy=1400, color=BONE, size=3.0)
    add_point_light("AcidLight", loc=(-3.0, -1.5, 1.8), energy=700, color=ACID)
    add_point_light("BlueLight", loc=(2.5, 2.0, -1.0), energy=900, color=ELECTRIC)

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.01, 0.012, 0.02, 1.0)
        bg.inputs['Strength'].default_value = 0.35

    out = os.path.join(out_dir, "lens-prism.png")
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("Rendered:", out)


if __name__ == "__main__":
    render_hero_orb()
    render_lab_badge()
    render_nr_mark()
    render_film_frame()
    render_lens_prism()
    print("Done. Files in:", os.path.abspath(out_dir))
