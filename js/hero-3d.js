/* ==========================================================================
   NR Visual Studio — Three.js hero sculpture
   A glass & neon ribbon (torus-knot prism) with a particle field, responding
   to pointer, device tilt and scroll depth. Day view: iridescent crystal on
   ice. Night view: electric blue → violet → magenta holographic energy on
   obsidian. Degrades to a pure-CSS gradient stage when WebGL or the library
   is unavailable, and respects prefers-reduced-motion.
   ========================================================================== */

const mount = document.getElementById("hero-3d");
const canvas = document.getElementById("hero-3d-canvas");
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

if (mount && canvas && window.WebGLRenderingContext && typeof ResizeObserver !== "undefined" && !reduceMotion) {
  import("./vendor/three.module.min.js")
    .then((THREE) => initHero3D(THREE))
    .catch(() => mount.classList.add("hero-3d--fallback"));
} else if (mount) {
  mount.classList.add("hero-3d--fallback");
}

function initHero3D(THREE) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (err) {
    mount.classList.add("hero-3d--fallback");
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia("(max-width: 720px)").matches ? 1.4 : 1.75));
  renderer.setClearColor(0x000000, 0);

  const mobile = window.matchMedia("(max-width: 720px)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 6.6);

  const world = new THREE.Group();
  scene.add(world);

  /* ---------- Glass ribbon / prism knot ---------- */
  const knotGeo = new THREE.TorusKnotGeometry(1.28, 0.36, mobile ? 150 : 220, mobile ? 20 : 28, 2, 3);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.12,
    roughness: 0.16,
    transmission: 0.88,
    thickness: 1.35,
    ior: 1.46,
    iridescence: 1,
    iridescenceIOR: 1.35,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide
  });
  const knot = new THREE.Mesh(knotGeo, glassMat);
  world.add(knot);

  /* Neon wire skin that glows through the glass */
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x6c3ce9,
    wireframe: true,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const wire = new THREE.Mesh(new THREE.TorusKnotGeometry(1.3, 0.375, mobile ? 96 : 140, mobile ? 14 : 18, 2, 3), wireMat);
  world.add(wire);

  /* Inner prism core */
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x1e78ff,
    metalness: 0.65,
    roughness: 0.2,
    emissive: 0x1e78ff,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.5
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), coreMat);
  world.add(core);

  /* ---------- Particle field ---------- */
  const COUNT = mobile ? 380 : 720;
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const palette = [new THREE.Color(0x1e78ff), new THREE.Color(0x6c3ce9), new THREE.Color(0xd41ee8)];
  for (let i = 0; i < COUNT; i++) {
    const radius = 2.4 + Math.random() * 5.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    positions[i * 3 + 1] = Math.cos(phi) * radius * 0.72;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius - 1.4;
    const col = palette[i % palette.length];
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const particleMat = new THREE.PointsMaterial({
    size: 0.032,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  /* ---------- Lights ---------- */
  const ambient = new THREE.AmbientLight(0xffffff, 1.05);
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(4, 6, 5);
  const blue = new THREE.PointLight(0x1e78ff, 55, 22, 2);
  blue.position.set(-3.4, 2.2, 3.2);
  const magenta = new THREE.PointLight(0xd41ee8, 48, 22, 2);
  magenta.position.set(3.2, -2.4, 2.4);
  const violet = new THREE.PointLight(0x6c3ce9, 36, 20, 2);
  violet.position.set(0, 3.6, -2.2);
  scene.add(ambient, key, blue, magenta, violet);

  /* ---------- Theme ---------- */
  function applyTheme() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    glassMat.color.set(dark ? 0xbcd0ff : 0xffffff);
    glassMat.roughness = dark ? 0.09 : 0.2;
    glassMat.opacity = dark ? 0.94 : 0.62;
    glassMat.emissive = new THREE.Color(dark ? 0x2a1b6b : 0x0a0f1e);
    glassMat.emissiveIntensity = dark ? 0.35 : 0;
    wireMat.color.set(dark ? 0xd41ee8 : 0x6c3ce9);
    wireMat.opacity = dark ? 0.34 : 0.16;
    coreMat.color.set(dark ? 0xd41ee8 : 0x1e78ff);
    coreMat.emissive.set(dark ? 0xd41ee8 : 0x1e78ff);
    coreMat.emissiveIntensity = dark ? 1.5 : 0.7;
    coreMat.opacity = dark ? 0.6 : 0.4;
    particleMat.opacity = dark ? 0.95 : 0.5;
    particleMat.size = dark ? 0.038 : 0.03;
    ambient.intensity = dark ? 0.85 : 1.15;
    key.intensity = dark ? 1.1 : 1.7;
    blue.intensity = dark ? 70 : 32;
    magenta.intensity = dark ? 64 : 26;
    violet.intensity = dark ? 48 : 20;
  }
  applyTheme();
  window.addEventListener("cw:themechange", applyTheme);
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  /* ---------- Interaction state ---------- */
  let pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0, scrollDepth = 0;
  let targetX = 0, targetY = 0;
  window.addEventListener("pointermove", (e) => {
    pointerX = e.clientX / Math.max(1, window.innerWidth) - 0.5;
    pointerY = e.clientY / Math.max(1, window.innerHeight) - 0.5;
  }, { passive: true });
  window.addEventListener("deviceorientation", (e) => {
    if (e.gamma == null || e.beta == null) return;
    tiltX = Math.max(-1, Math.min(1, e.gamma / 40));
    tiltY = Math.max(-1, Math.min(1, (e.beta - 40) / 40));
  }, { passive: true });
  window.addEventListener("scroll", () => { scrollDepth = window.scrollY || 0; }, { passive: true });

  /* Pause when the hero leaves the viewport */
  let visible = true;
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.02 }).observe(mount);
  }

  /* ---------- Sizing ---------- */
  let sceneOffset = 0;
  function resize() {
    const w = mount.clientWidth || canvas.clientWidth || window.innerWidth;
    const h = mount.clientHeight || Math.max(360, window.innerHeight * 0.7);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    sceneOffset = w >= 900 ? 1.35 : 0;
  }
  resize();
  new ResizeObserver(resize).observe(mount);

  /* ---------- Render loop ---------- */
  let raf = 0;
  const clock = new THREE.Clock();
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    targetX += (pointerX + tiltX * 0.6 - targetX) * 0.045;
    targetY += (pointerY + tiltY * 0.45 - targetY) * 0.045;

    world.rotation.y = t * 0.12 + targetX * 1.4;
    world.rotation.x = Math.sin(t * 0.16) * 0.16 + targetY * 0.9;
    world.position.y = -scrollDepth * 0.0016;
    world.position.x = targetX * 0.32 + sceneOffset;
    world.scale.setScalar(1 + Math.min(scrollDepth, 600) * 0.00012);

    knot.rotation.z = t * 0.08;
    wire.rotation.z = -t * 0.05;
    core.rotation.y = t * 0.4;
    core.rotation.x = t * 0.22;

    particles.rotation.y = -t * 0.035 + targetX * 0.4;
    particles.rotation.x = targetY * 0.25;

    renderer.render(scene, camera);
  }
  frame();

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) frame();
  });

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); mount.classList.add("hero-3d--fallback"); });
}
