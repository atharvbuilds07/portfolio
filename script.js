import * as THREE from "three";

/* =========================
   EASY CUSTOMIZATION
========================= */
const CONFIG = {
  particleCount: 14500,
  liteParticleCount: 4500,     // phones / weaker devices (the page also adapts down automatically if the frame rate is low)
  particleSize: 1.55,
  formationDuration: 4.4,     // seconds: attraction + spherical assembly
  introDuration: 0.75,        // seconds of near-dark intro
  rotationSpeed: 0.075,
  orbitSpeed: 0.20,
  glowIntensity: 0.4,
  planetRadius: 2.35,
  particleColor: new THREE.Color("#a9dcff"),
  highlightColor: new THREE.Color("#f2fbff"),
  accentColor: new THREE.Color("#4baeff")
};

// Roles typed one after another in the hero (edit freely).
const ROLES = ["Computer Engineer", "Software Developer", "Aspiring Software Developer", "C++ Expert", "Python Basics"];
function startTyping() {
  const el = document.querySelector("#typed");
  if (!el) return;
  if (reducedMotion) { el.textContent = ROLES.join(" · "); return; }
  let r = 0, c = 0, deleting = false;
  (function tick() {
    const word = ROLES[r];
    c += deleting ? -1 : 1;
    el.textContent = word.slice(0, c);
    let wait = deleting ? 35 : 75;
    if (!deleting && c === word.length) { deleting = true; wait = 1400; }
    else if (deleting && c === 0) { deleting = false; r = (r + 1) % ROLES.length; wait = 350; }
    setTimeout(tick, wait);
  })();
}

// Hero stats count up once the page is revealed.
function startCounters() {
  document.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count), suffix = el.dataset.suffix || "";
    if (reducedMotion) { el.textContent = target + suffix; return; }
    const t0 = performance.now() + 400, dur = 1100;
    (function step(now) {
      const p = Math.min(1, Math.max(0, (now - t0) / dur));
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
  });
}

const canvas = document.querySelector("#planet-canvas");
const statusEl = document.querySelector("#status-text");
const skipButton = document.querySelector("#skip-intro");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = window.matchMedia("(max-width: 700px)").matches;
const LITE = document.documentElement.classList.contains("lite");   // set early in <head>: phones, tablets, low-memory devices (add ?lite or ?full to the address to force it)

let introFinished = false;
let lastStatus = "";
function setStatus(text) { if (text !== lastStatus) { lastStatus = text; statusEl.textContent = text; } }

function revealPortfolio() {
  if (introFinished) return;
  introFinished = true;
  document.body.classList.remove("intro-running");
  document.body.classList.add("revealed");
  document.querySelector("#page-content").setAttribute("aria-hidden", "false");
  setStatus("PORTFOLIO ONLINE");
  startTyping();
  startCounters();
  setTimeout(() => { document.querySelector("#intro-status").style.display = "none"; }, 1200);
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function startExperience() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, window.innerWidth < 700 ? 12.1 : 10.8);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: LITE ? "default" : "high-performance" });
  let pr = LITE ? 1 : Math.min(window.devicePixelRatio || 1, 1.8);
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const planetGroup = new THREE.Group();
  scene.add(planetGroup);

  // ---- Planet particles: start + target positions live on the GPU; the shader blends between them.
  const count = LITE ? CONFIG.liteParticleCount : CONFIG.particleCount;
  const order = Uint32Array.from({ length: count }, (_, k) => k);        // shuffled sphere positions: drawing fewer particles keeps the sphere even
  for (let k = count - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); const t = order[k]; order[k] = order[j]; order[j] = t; }
  const starts = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const data = new Float32Array(count * 4);   // size, brightness, delay, swirl
  const tints = new Float32Array(count);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const fi = order[i];
    const y = 1 - (fi / (count - 1)) * 2;
    const ring = Math.sqrt(1 - y * y), th = golden * fi;
    const x = Math.cos(th) * ring, z = Math.sin(th) * ring;
    const rad = CONFIG.planetRadius * (0.975 + Math.random() * 0.05);
    targets.set([x * rad, y * rad, z * rad], i * 3);

    // Soft pseudo-noise gives the surface brighter and darker regions.
    const n = Math.sin(x * 2.3 + 1.1) * Math.sin(y * 1.9 + 2) * Math.sin(z * 2.6) + 0.5 * Math.sin(x * 5.1 + z * 4.3 + y * 3);
    const land = THREE.MathUtils.clamp((n + 0.2) / 0.9, 0, 1);
    let b = (0.35 + 0.6 * land) * (0.6 + 0.4 * Math.random()) + (Math.random() < 0.04 ? 0.3 : 0);
    b = Math.min(1, b);

    const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1;
    const r = 3.1 + Math.random() * 5.8, spread = Math.sqrt(1 - u * u);
    starts.set([Math.cos(a) * spread * r, u * r * 0.72, Math.sin(a) * spread * r], i * 3);

    data.set([0.55 + Math.random(), b, Math.random(), (0.4 + Math.random()) * (Math.random() < 0.5 ? -1 : 1)], i * 4);
    tints[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(starts, 3));
  geometry.setAttribute("aTarget", new THREE.BufferAttribute(targets, 3));
  geometry.setAttribute("aData", new THREE.BufferAttribute(data, 4));
  geometry.setAttribute("aTint", new THREE.BufferAttribute(tints, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uForm: { value: 0 }, uAppear: { value: 0 }, uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() }, uSize: { value: CONFIG.particleSize * (LITE ? 1.45 : 1) },
      uColor: { value: CONFIG.particleColor }, uHighlight: { value: CONFIG.highlightColor }
    },
    vertexShader: `
      attribute vec3 aTarget; attribute vec4 aData; attribute float aTint;
      uniform float uForm, uAppear, uTime, uPixelRatio, uSize;
      uniform vec3 uColor, uHighlight;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float local = clamp((uForm - aData.z * 0.4) / 0.6, 0.0, 1.0);
        float e = local * local * (3.0 - 2.0 * local);
        vec3 p = mix(position, aTarget, e);
        float ang = aData.w * (1.0 - e) * 2.0;           // swirl: curved, orbiting approach
        float cs = cos(ang), sn = sin(ang);
        p.xz = mat2(cs, -sn, sn, cs) * p.xz;
        p += 0.02 * (0.4 + e) * vec3(sin(uTime * 0.8 + aData.z * 40.0), cos(uTime * 0.7 + aData.w * 30.0), sin(uTime * 0.6 + aData.x * 20.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aData.x * uSize * uPixelRatio * (26.0 / max(2.0, -mv.z)), 1.0, 8.5);

        // Depth shading: far hemisphere dimmer, limb slightly brighter.
        vec3 nv = normalize(normalMatrix * aTarget);
        float shade = mix(1.0, mix(0.3, 1.0, smoothstep(-0.3, 0.45, nv.z)) * (1.0 + (1.0 - abs(nv.z)) * 0.5), e);
        float b = aData.y * (0.2 + 0.8 * e) * shade;
        vColor = mix(uColor, uHighlight, aTint * 0.7) * b * 0.95;
        // Only a few dim particles show during the dark intro; the rest fade in as formation starts.
        float vis = clamp((uForm * 3.0 + 0.06 - aData.z) * 8.0, 0.0, 1.0);
        // Fade particles in the lower screen area so they never compete with the hero text.
        float textFade = mix(0.4, 1.0, smoothstep(-0.6, 0.0, gl_Position.y / gl_Position.w));
        vAlpha = vis * uAppear * (0.35 + 0.65 * e) * textFade;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.04, d);
        float halo = ${LITE ? "0.0" : "exp(-d * 9.0) * 0.2"};
        gl_FragColor = vec4(vColor, (core + halo) * vAlpha);
      }`
  });
  const planetPoints = new THREE.Points(geometry, material);
  planetPoints.frustumCulled = false;
  planetGroup.add(planetPoints);

  // ---- Background stars, each twinkling slowly on its own phase
  const starCount = 950, starPositions = new Float32Array(starCount * 3);
  const starPhase = new Float32Array(starCount), starSize = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 34;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 21;
    starPositions[i * 3 + 2] = -2 - Math.random() * 19;
    starPhase[i] = Math.random(); starSize[i] = 0.8 + Math.random() * 1.6;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute("aPhase", new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute("aSize", new THREE.BufferAttribute(starSize, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: material.uniforms.uTime, uAppear: material.uniforms.uAppear, uPixelRatio: material.uniforms.uPixelRatio },
    vertexShader: `attribute float aPhase, aSize; uniform float uTime, uAppear, uPixelRatio; varying float vB;
      void main() {
        vB = (0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * (0.35 + aPhase * 0.6) + aPhase * 40.0))) * uAppear * 0.55;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio;
      }`,
    fragmentShader: `varying float vB;
      void main() { float d = length(gl_PointCoord - vec2(0.5)); if (d > 0.5) discard;
        gl_FragColor = vec4(vec3(0.62, 0.81, 1.0) * vB, smoothstep(0.5, 0.0, d) * vB); }`
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // ---- Atmospheric glow
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 256;
  const ctx = glowCanvas.getContext("2d");
  const gradient = ctx.createRadialGradient(128, 128, 5, 128, 128, 128);
  gradient.addColorStop(0, "rgba(73,157,255,0.20)");
  gradient.addColorStop(0.45, "rgba(53,125,230,0.09)");
  gradient.addColorStop(1, "rgba(30,80,180,0)");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 256);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0x9bcfff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(7.5, 7.5, 1);
  planetGroup.add(glow);

  // ---- Orbital ring + beads
  const orbitCurve = new THREE.EllipseCurve(0, 0, 3.2, 1.05, 0, Math.PI * 2, false, 0.20);
  const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitCurve.getPoints(220).map(p => new THREE.Vector3(p.x, p.y, 0)));
  const orbitMat = new THREE.LineBasicMaterial({ color: 0x7dcaff, transparent: true, opacity: 0 });
  const orbit = new THREE.LineLoop(orbitGeo, orbitMat);
  orbit.rotation.set(0.82, 0.2, -0.32);
  planetGroup.add(orbit);

  const beadGeo = new THREE.SphereGeometry(0.045, 10, 10);
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xbbe8ff, transparent: true, opacity: 0 });
  const beads = [0, 1, 2].map((n) => {
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.userData.phase = n * (Math.PI * 2 / 3);
    planetGroup.add(bead);
    return bead;
  });

  // ---- Input: pointer/touch, with a gentle automatic sway when idle (covers mobile)
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, lastMove: -10 };
  let elapsed = 0;
  window.addEventListener("pointermove", (e) => {
    pointer.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    pointer.lastMove = elapsed;
  }, { passive: true });

  // ---- Skip: jump the clock to the end. The shader derives everything from time, so it stays skipped.
  let skipOffset = reducedMotion ? CONFIG.introDuration + CONFIG.formationDuration + 1 : 0;
  skipButton.addEventListener("click", () => {
    skipOffset = CONFIG.introDuration + CONFIG.formationDuration + 1;
    revealPortfolio();
  });

  const startTime = performance.now();
  let lastTime = startTime, spin = 0, animationFrame = 0;
  document.body.classList.add("intro-running");

  let drawN = count, lastRender = 0, skipTick = 0, fpsFrames = 0, fpsT = performance.now(), lowCount = 0;
  const minDraw = Math.round(count * 0.45);
  function adaptQuality(now) {                               // if the device cannot keep up, quietly draw fewer particles / fewer pixels
    fpsFrames++;
    if (now - fpsT < 1000) return;
    const fps = (fpsFrames * 1000) / (now - fpsT); fpsFrames = 0; fpsT = now;
    if (fps < (LITE ? 22 : 30) && now - startTime > 3000) {
      if (++lowCount >= 2) {
        lowCount = 0;
        if (drawN > minDraw) { drawN = Math.max(minDraw, Math.round(drawN * 0.8)); geometry.setDrawRange(0, drawN); }
        else if (pr > 0.75) { pr = Math.max(0.75, pr - 0.15); renderer.setPixelRatio(pr); renderer.setSize(window.innerWidth, window.innerHeight); material.uniforms.uPixelRatio.value = pr; }
      }
    } else lowCount = 0;
  }
  function animate(now) {
    animationFrame = requestAnimationFrame(animate);
    if (LITE) {
      if (now - lastRender < 30) return;                      // ~30 frames per second is plenty on phones
      if (window.scrollY > window.innerHeight * 1.3 && (++skipTick % 4)) return;   // far below the hero the planet is a faint backdrop: refresh it rarely
    }
    lastRender = now;
    adaptQuality(now);
    elapsed = (now - startTime) / 1000 + skipOffset;
    const delta = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;

    const progress = THREE.MathUtils.clamp((elapsed - CONFIG.introDuration) / CONFIG.formationDuration, 0, 1);
    material.uniforms.uForm.value = easeInOutCubic(progress);
    material.uniforms.uAppear.value = Math.min(1, elapsed / 0.6);
    material.uniforms.uTime.value = elapsed;

    if (elapsed < CONFIG.introDuration) setStatus("INITIALIZING PARTICLE FIELD");
    else if (progress < 0.56) setStatus("COLLECTING PARTICLES");
    else if (progress < 1) setStatus("FORMING CELESTIAL BODY");
    else if (!introFinished) { setStatus("STABILIZING ORBIT"); revealPortfolio(); }

    // Idle sway when the pointer hasn't moved for a while; otherwise follow the pointer.
    const idle = elapsed - pointer.lastMove > 2.5;
    const tx = idle ? Math.sin(elapsed * 0.25) * 0.5 : pointer.targetX;
    const ty = idle ? Math.cos(elapsed * 0.2) * 0.3 : pointer.targetY;
    const k = Math.min(1, delta * 2.2);
    pointer.x += (tx - pointer.x) * k;
    pointer.y += (ty - pointer.y) * k;

    // Rotation = steady spin + a bounded offset from the pointer (no drift, frame-rate independent).
    spin += (reducedMotion ? 0.018 : CONFIG.rotationSpeed) * delta;
    planetGroup.rotation.y = spin + pointer.x * 0.25;
    planetGroup.rotation.x += ((-pointer.y * 0.10) - planetGroup.rotation.x) * Math.min(1, delta * 1.2);
    planetGroup.rotation.z = Math.sin(elapsed * 0.12) * 0.025;
    camera.position.x = pointer.x * 0.25;
    camera.position.y = -pointer.y * 0.15;
    camera.lookAt(0, 0, 0);

    const reveal = THREE.MathUtils.smoothstep(progress, 0.65, 1);
    orbitMat.opacity = reveal * 0.28;
    orbit.rotation.z += CONFIG.orbitSpeed * delta * 0.16;
    beadMat.opacity = reveal;
    beads.forEach((bead) => {
      const t = elapsed * CONFIG.orbitSpeed + bead.userData.phase;
      bead.position.set(Math.cos(t) * 3.2, Math.sin(t) * 1.05, 0).applyEuler(orbit.rotation);
    });
    glow.material.opacity = CONFIG.glowIntensity * (0.18 + reveal * 0.82) * Math.min(1, elapsed / 1.2);

    planetGroup.position.y += ((introFinished ? 0.15 : 0) - planetGroup.position.y) * Math.min(1, delta * 0.6);
    planetGroup.scale.setScalar(window.innerWidth < 700 ? 0.72 : 1);
    renderer.render(scene, camera);
  }
  animationFrame = requestAnimationFrame(animate);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  }, { passive: true });

  window.addEventListener("pagehide", () => {
    cancelAnimationFrame(animationFrame);
    [geometry, material, starGeo, starMat, orbitGeo, orbitMat, beadGeo, beadMat, glowTexture].forEach(o => o.dispose());
    renderer.dispose();
  });
}

// If WebGL is unavailable, show the portfolio anyway instead of a blank page.
try { startExperience(); } catch (err) { console.error("Particle intro failed:", err); revealPortfolio(); }

// Navigation: the active item follows the scroll position; clicks give instant feedback.
const navEl = document.querySelector("#floating-nav");
const navLinks = [...document.querySelectorAll(".nav-item")];
const sections = navLinks.map(l => document.querySelector(l.getAttribute("href"))).filter(Boolean);
function setActive(id) {
  navLinks.forEach(l => l.classList.toggle("active", l.getAttribute("href") === "#" + id));
  const cur = navLinks.find(l => l.classList.contains("active"));
  if (cur && navEl.scrollWidth > navEl.clientWidth) {   // compact screens: keep the active item centred in the bar
    navEl.scrollTo({ left: cur.offsetLeft - (navEl.clientWidth - cur.offsetWidth) / 2, behavior: reducedMotion ? "auto" : "smooth" });
  }
}
let navTick = false, navLock = 0;
function updateActive() {
  navTick = false;
  if (performance.now() < navLock) return;            // ignore intermediate sections during a click-scroll
  const line = window.innerHeight * 0.28;
  let cur = null;                                       // on the hero (top of the page) nothing is highlighted
  sections.forEach(sec => { if (sec.getBoundingClientRect().top <= line) cur = sec; });
  setActive(cur ? cur.id : "");
}
window.addEventListener("scroll", () => { if (!navTick) { navTick = true; requestAnimationFrame(updateActive); } }, { passive: true });
window.addEventListener("resize", updateActive, { passive: true });
navLinks.forEach(l => l.addEventListener("click", () => { setActive(l.getAttribute("href").slice(1)); navLock = performance.now() + 900; setTimeout(updateActive, 950); }));
document.querySelector("#nav-top").addEventListener("click", () => window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" }));
// The back-to-top circle sits above the nav bar and stays available from the Summary slide to the end of the page.
const topBtn = document.querySelector("#nav-top");
const syncTop = () => topBtn.classList.toggle("show", window.scrollY > window.innerHeight * 0.45);
window.addEventListener("scroll", syncTop, { passive: true });
window.addEventListener("resize", syncTop, { passive: true });
syncTop();

// Planet recedes as you scroll into the content sections.
const sceneWrap = document.querySelector("#scene-wrap");
let fadeTick = false;
window.addEventListener("scroll", () => {
  if (fadeTick) return; fadeTick = true;
  requestAnimationFrame(() => { fadeTick = false; sceneWrap.style.opacity = Math.max(0.16, 1 - window.scrollY / window.innerHeight * 0.9); });
}, { passive: true });

// Scroll reveals (fade + upward movement).
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); revealObserver.unobserve(en.target); } });
}, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));

// Boxes open an animated detail view in front of the page.
const dlg = document.querySelector("#detail"), dCard = dlg.querySelector(".detail-card"), dBody = document.querySelector("#detail-body");
let closing = false;
function openDetail(box) {
  dBody.replaceChildren(...[...box.children].filter(c => !c.classList.contains("box-hit")).map(c => c.cloneNode(true)));
  const t = dBody.querySelector("h3, h4"); if (t) t.id = "detail-title";
  document.documentElement.classList.add("modal-open");
  dlg.showModal();
  if (reducedMotion) return;
  const a = box.getBoundingClientRect(), b = dCard.getBoundingClientRect();   // grow out of the clicked box
  const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
  const sc = Math.min(1, Math.max(0.3, a.width / b.width));
  dCard.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sc})`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 460, easing: "cubic-bezier(.2,.8,.2,1)" });
}
function closeDetail() {
  if (closing || !dlg.open) return;
  const done = () => { dlg.close(); closing = false; document.documentElement.classList.remove("modal-open"); };
  closing = true;
  if (reducedMotion) return done();
  dCard.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(24px) scale(.96)", opacity: 0 }], { duration: 220, easing: "ease-in" }).onfinish = done;
}
document.querySelectorAll(".box:not(.contact-item)").forEach((box) => {
  const hit = document.createElement("button");
  hit.type = "button"; hit.className = "box-hit"; hit.setAttribute("aria-haspopup", "dialog");
  hit.setAttribute("aria-label", "View details: " + (box.querySelector("h3, h4")?.textContent.trim() || "item"));
  hit.addEventListener("click", () => openDetail(box));
  box.prepend(hit);
});
document.querySelector("#detail-close").addEventListener("click", closeDetail);
// "View Certificate" buttons (used where the files are not available as links) open the same detail view.
document.querySelectorAll(".cert-open").forEach((b) => b.addEventListener("click", () => openDetail(b.closest(".box"))));
dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeDetail(); });   // Esc key
dlg.addEventListener("click", (e) => { if (e.target === dlg) closeDetail(); });  // click outside the card

// Interactive network background: drifting blue/red points that link to each other and to the cursor.
function startNetwork() {
  const cv = document.querySelector("#network-canvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const BLUE = "74,168,255", RED = "255,59,92";
  const mouse = { x: -9999, y: -9999, active: false, last: 0 };
  let w = 0, h = 0, link = 140, reach = 180, nodes = [];

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {              // node-to-node links
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < link * link) {
          ctx.strokeStyle = `rgba(${a.c},${(1 - Math.sqrt(d2) / link) * 0.42})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    if (mouse.active) {                                    // cursor links (red at the cursor, fading to blue)
      ctx.lineWidth = 1.2;
      for (const n of nodes) {
        const d = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        if (d < reach) {
          const al = (1 - d / reach) * 0.7;
          if (LITE) ctx.strokeStyle = `rgba(${RED},${al})`;
          else { const g = ctx.createLinearGradient(mouse.x, mouse.y, n.x, n.y); g.addColorStop(0, `rgba(${RED},${al})`); g.addColorStop(1, `rgba(${BLUE},${al * 0.6})`); ctx.strokeStyle = g; }
          ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(n.x, n.y); ctx.stroke();
        }
      }
    }
    for (const n of nodes) { ctx.fillStyle = `rgba(${n.c},0.9)`; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill(); }
    if (mouse.active) { ctx.fillStyle = `rgba(${RED},0.9)`; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 2.2, 0, Math.PI * 2); ctx.fill(); }
  }

  function resize() {
    const dpr = LITE ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const small = w < 700;
    link = small ? 110 : 140; reach = small ? 130 : 180;
    const count = LITE ? 14 : small ? 22 : Math.min(48, Math.round(w * h / 30000));   // small quantity on purpose
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      r: 1.2 + Math.random() * 1.2, c: Math.random() < 0.3 ? RED : BLUE
    }));
    draw();
  }

  window.addEventListener("resize", resize, { passive: true });
  resize();
  if (reducedMotion) return;                               // static network, no movement or cursor reaction

  window.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; mouse.last = performance.now(); }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { mouse.active = false; });
  let last = performance.now();
  (function frame(now) {
    if (LITE && now - last < 32) { requestAnimationFrame(frame); return; }       // ~30 fps on phones
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (mouse.active && now - mouse.last > 3500) mouse.active = false;   // touch: fade out after a pause
    for (const n of nodes) {
      n.x += n.vx * dt * 60; n.y += n.vy * dt * 60;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
    }
    draw();
    requestAnimationFrame(frame);
  })(last);
}
try { startNetwork(); } catch (err) { console.error("Network background failed:", err); }

// Contact actions.
//  - Opened directly (your own site): email always opens Gmail compose in a new tab; on desktop the call tile copies the
//    number (desktops rarely have a phone app); on phones tel: dials normally.
//  - Embedded inside another page (e.g. a sandboxed preview), Gmail refuses to load and mailto:/tel: are blocked, so the tiles
//    copy the address / number instead of opening an error page.
const desktopInput = window.matchMedia("(hover: hover) and (pointer: fine)");
const embedded = window.self !== window.top;
const toastEl = document.querySelector("#toast");
let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3400);
}
function copyWithToast(text, okMsg, failMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => showToast(okMsg), () => showToast(failMsg));
  else showToast(failMsg);
}
// Every email link on the page (contact tile, Summary icon, anything added later) opens Gmail compose directly.
function openGmail(to) {
  const w = window.open("https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(to), "_blank");
  if (w) { try { w.opener = null; } catch (_) { /* ignore */ } return true; }
  return false;
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="mailto:"]');
  if (!a) return;
  e.preventDefault();
  const to = a.getAttribute("href").slice(7).split("?")[0];
  const opened = openGmail(to);
  // Inside a sandboxed preview Google refuses to load Gmail, so also copy the address as a safety net.
  if (embedded) copyWithToast(to, "Opening Gmail… address also copied: " + to, "Opening Gmail… (" + to + ")");
  else if (!opened) window.location.href = a.getAttribute("href");   // pop-up blocked: use the system mail app
});
document.querySelectorAll('a[href^="tel:"]').forEach((a) => a.addEventListener("click", () => {
  if (!embedded && !desktopInput.matches) return;          // phones: dial normally
  const valEl = a.querySelector(".c-val");
  const num = valEl ? valEl.textContent.trim() : (a.dataset.display || a.getAttribute("href").slice(4));
  copyWithToast(num, "Phone number copied: " + num, "Call me on " + num);
}));

// ===== OPTIONAL: project card carousel (3D cover-flow) =====
// Drag with the mouse or swipe with a finger to move between projects (also: sideways trackpad scroll, arrow keys,
// or click a side card). Delete this function, its call below and the "v21" block in style.css for the stacked list.
function startProjectSlider() {
  const root = document.querySelector("#proj-slider");
  if (!root) return;
  const stage = root.querySelector(".proj-viewport"), track = root.querySelector(".proj-track"), cards = [...track.children];
  const lblName = root.querySelector("#cf-name"), lblCount = root.querySelector("#cf-count"), live = root.querySelector("#proj-live");
  const dots = [...root.querySelectorAll(".cf-dot")];
  let idx = 0, pos = 0, target = 0, raf = 0, step = 250, dragging = false, moved = false, x0 = 0, p0 = 0, lastX = 0, lastT = 0, vel = 0, wheelLock = 0;
  const clampIdx = (n) => Math.max(0, Math.min(cards.length - 1, n));

  function size() {                                        // equal card heights, stage height, spacing of the side cards
    cards.forEach((c) => { c.style.height = "auto"; });
    const h = Math.max(...cards.map((c) => c.offsetHeight));
    cards.forEach((c) => { c.style.height = h + "px"; });
    stage.style.height = h + 76 + "px";
    step = cards[0].offsetWidth * 0.62;
  }
  function render() {
    cards.forEach((c, k) => {
      const o = k - pos, a = Math.min(Math.abs(o), 2);
      const rot = Math.max(-1, Math.min(1, o)) * -42;       // side cards turn to face the centre
      c.style.transform = `translateX(-50%) translateX(${o * step}px) translateZ(${-a * 150}px) rotateY(${rot}deg)`;
      c.style.opacity = String(Math.max(0.32, 1 - a * 0.5));
      c.style.zIndex = String(Math.round(10 - a * 4));
    });
  }
  let lastFrame = 0;
  function startLoop() { if (!raf) { lastFrame = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {                                      // time-based easing: settles in ~0.6s whatever the frame rate
    const dt = Math.min(0.1, Math.max(0.001, (now - lastFrame) / 1000 || 0.016)); lastFrame = now;
    const d = target - pos;
    if (Math.abs(d) < 0.001 && !dragging) { pos = target; render(); raf = 0; return; }
    pos += d * (1 - Math.exp(-dt * (dragging ? 28 : 9))); render(); raf = requestAnimationFrame(tick);
  }
  function go(n, announce = true) {
    idx = clampIdx(n); target = idx;
    if (reducedMotion) { pos = idx; render(); } else startLoop();
    cards.forEach((c, k) => c.classList.toggle("is-current", k === idx));
    dots.forEach((d, k) => d.classList.toggle("is-current", k === idx));
    lblName.textContent = "PROJECT 0" + (idx + 1); lblCount.textContent = "0" + (idx + 1) + " / 0" + cards.length;
    if (announce) live.textContent = "Project " + (idx + 1) + " of " + cards.length;
  }

  // drag / swipe
  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging = true; moved = false; x0 = lastX = e.clientX; p0 = pos; lastT = performance.now(); vel = 0; stage.classList.add("is-dragging");
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 6) moved = true;
    target = Math.max(-0.35, Math.min(cards.length - 0.65, p0 - dx / step));
    const now = performance.now(); vel = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
    startLoop();
  });
  function release() {
    if (!dragging) return;
    dragging = false; stage.classList.remove("is-dragging");
    go(Math.round(target - (vel * 220) / step));            // a quick flick carries further
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  stage.addEventListener("click", (e) => {                  // a drag must not open a card; a side card comes to the front first
    if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; return; }
    const k = cards.indexOf(e.target.closest(".bar"));
    if (k > -1 && k !== idx) { e.stopPropagation(); e.preventDefault(); go(k); }
  }, true);
  stage.addEventListener("wheel", (e) => {                  // sideways trackpad / mouse-wheel gesture
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 25 && performance.now() > wheelLock) {
      e.preventDefault(); go(idx + (e.deltaX > 0 ? 1 : -1)); wheelLock = performance.now() + 550;
    }
  }, { passive: false });
  stage.setAttribute("tabindex", "0"); stage.setAttribute("role", "group"); stage.setAttribute("aria-roledescription", "carousel");
  stage.setAttribute("aria-label", "Academic projects. Drag, swipe or use the left and right arrow keys.");
  stage.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") go(idx - 1); else if (e.key === "ArrowRight") go(idx + 1); });
  window.addEventListener("resize", () => { size(); render(); }, { passive: true });

  cards.forEach((c) => c.classList.add("in"));              // cards never "intersect" while stacked, so reveal them up front
  root.classList.add("is-active");
  size(); go(0, false); render();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { size(); render(); });
}
startProjectSlider();
