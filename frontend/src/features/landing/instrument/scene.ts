import * as THREE from "three";
import { gsap } from "../motion";
import { bridgeX, pluckRatio, referenceStrings, stringCount, stringEnd } from "./strings";

const halfLength = 4.15;
const slices = 48;
const crossSections = 20;
const deckEdge = 0.37;

function halfWidth(x: number) {
  const corner = 0.17;
  const end = Math.max(0, Math.abs(x) - halfLength + corner);
  return 0.79 - x * 0.037 - corner + Math.sqrt(Math.max(0, corner * corner - end * end));
}

function surfaceHeight(x: number, z: number) {
  return deckEdge + 0.17 * (1 - (z / halfWidth(x)) ** 2);
}

function woodTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const paint = canvas.getContext("2d")!;
  const gradient = paint.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#b77c45");
  gradient.addColorStop(0.3, "#dba873");
  gradient.addColorStop(0.61, "#edc590");
  gradient.addColorStop(1, "#bd864b");
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, canvas.width, canvas.height);

  let seed = 91;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let line = 0; line < 460; line += 1) {
    const height = random() * canvas.height;
    const wave = 1 + random() * 6;
    const phase = random() * Math.PI;
    paint.beginPath();
    for (let x = 0; x <= canvas.width; x += 8) {
      paint.lineTo(x, height + wave * Math.sin(phase + x / 105) + Math.sin(x / 18 + phase) * 0.8);
    }
    paint.lineWidth = 0.28 + random() * 0.65;
    paint.strokeStyle = line % 4 === 0 ? "#fff3d124" : `rgba(102, 48, 17, ${0.05 + random() * 0.14})`;
    paint.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function soundboard() {
  const positions: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  for (let slice = 0; slice <= slices; slice += 1) {
    const x = halfLength * (2 * slice / slices - 1);
    for (let part = 0; part <= crossSections; part += 1) {
      const z = halfWidth(x) * (2 * part / crossSections - 1);
      positions.push(x, surfaceHeight(x, z), z);
      uv.push(slice / slices, part / crossSections);
      if (slice < slices && part < crossSections) {
        const a = slice * (crossSections + 1) + part;
        const c = a + crossSections + 1;
        faces.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  surface.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  surface.setIndex(faces);
  surface.computeVertexNormals();
  const endCap = 4 * crossSections * 6;
  surface.addGroup(0, endCap, 1);
  surface.addGroup(endCap, faces.length - 2 * endCap, 0);
  surface.addGroup(faces.length - endCap, endCap, 1);
  return surface;
}

function bodyShell() {
  const outline = new THREE.Shape();
  for (let slice = 0; slice <= slices; slice += 1) {
    const x = halfLength * (2 * slice / slices - 1);
    if (slice === 0) outline.moveTo(x, halfWidth(x));
    else outline.lineTo(x, halfWidth(x));
  }
  for (let slice = slices; slice >= 0; slice -= 1) {
    const x = halfLength * (2 * slice / slices - 1);
    outline.lineTo(x, -halfWidth(x));
  }
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline, {
    depth: deckEdge - 0.068, bevelEnabled: true, bevelSize: 0.039, bevelThickness: 0.033, bevelSegments: 3,
  }).rotateX(-Math.PI / 2).translate(0, 0.035, 0);
}

function bridgeGeometry() {
  const arch = new THREE.Shape();
  arch.moveTo(-0.132, 0);
  arch.lineTo(-0.044, 0.28);
  arch.lineTo(0.044, 0.28);
  arch.lineTo(0.132, 0);
  arch.lineTo(0.076, 0);
  arch.quadraticCurveTo(0, 0.205, -0.076, 0);
  arch.closePath();
  return new THREE.ExtrudeGeometry(arch, {
    depth: 0.06, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 1,
  }).translate(0, 0, -0.03);
}

function makeInstrument(texture: THREE.CanvasTexture) {
  // ponytail: display geometry. Use a measured model for instrument dimensions.
  const instrument = new THREE.Group();
  const rosewood = new THREE.MeshPhysicalMaterial({
    color: "#693026", roughness: 0.42, clearcoat: 0.48, clearcoatRoughness: 0.34, map: texture,
  });
  const wood = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.54 });
  const bridge = new THREE.MeshStandardMaterial({ color: "#623321", roughness: 0.61 });
  const brass = new THREE.MeshStandardMaterial({ color: "#d7b87b", metalness: 0.43, roughness: 0.35 });
  const wire = new THREE.MeshStandardMaterial({ color: "#f1dfb0", metalness: 0.26, roughness: 0.38 });
  instrument.add(new THREE.Mesh(bodyShell(), rosewood), new THREE.Mesh(soundboard(), [wood, rosewood]));
  const bridgeShape = bridgeGeometry();
  const pinShape = new THREE.CylinderGeometry(0.027, 0.036, 0.083, 10);
  const stringShape = new THREE.CylinderGeometry(0.0075, 0.0075, 1, 5);
  const vertical = new THREE.Vector3(0, 1, 0);
  const delta = new THREE.Vector3();
  const plucked: {
    origin: THREE.Vector3;
    segments: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>[];
    bend: (offset: number, thickness: number, drop?: number) => void;
  }[] = [];
  const pressed: typeof plucked = [];

  function stretch(string: THREE.Mesh, first: THREE.Vector3, last: THREE.Vector3, thickness = 1) {
    delta.subVectors(last, first);
    string.position.copy(first).lerp(last, 0.5);
    string.scale.set(thickness, delta.length(), thickness);
    string.quaternion.setFromUnitVectors(vertical, delta.normalize());
  }

  function wireBetween(first: THREE.Vector3, last: THREE.Vector3) {
    const string = new THREE.Mesh(stringShape, wire);
    stretch(string, first, last);
    instrument.add(string);
    return string;
  }

  for (let index = 0; index < stringCount; index += 1) {
    const t = index / (stringCount - 1);
    const across = (t * 2 - 1) * 0.82;
    const x = bridgeX(index);
    const z = across * halfWidth(x);
    const top = surfaceHeight(x, z);
    const support = new THREE.Mesh(bridgeShape, bridge);
    support.position.set(x, top, z);
    instrument.add(support);

    const saddle = new THREE.Vector3(x, top + 0.29, z);
    for (const end of [-stringEnd, stringEnd]) {
      const depth = across * halfWidth(end);
      const height = surfaceHeight(end, depth);
      const peg = new THREE.Mesh(pinShape, brass);
      peg.position.set(end, height + 0.045, depth);
      instrument.add(peg);
      const anchor = new THREE.Vector3(end, height + 0.08, depth);
      if (!referenceStrings.some((string) => string.index === index)) {
        wireBetween(anchor, saddle);
        continue;
      }
      const origin = anchor.clone().lerp(saddle, 1 - pluckRatio);
      const bent = origin.clone();
      const first = wireBetween(anchor, origin);
      const second = wireBetween(origin, saddle);
      const wires = end < 0 ? pressed : plucked;
      wires.push({ origin, segments: [first, second], bend(offset, thickness, drop = 0) {
        bent.set(origin.x, origin.y - drop, origin.z + offset);
        stretch(first, anchor, bent, thickness);
        stretch(second, bent, saddle, thickness);
      } });
    }
  }
  return { instrument, plucked, pressed };
}

export function createInstrumentStage(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new THREE.Scene();
  const wood = woodTexture();
  wood.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const model = makeInstrument(wood);
  const warm = new THREE.DirectionalLight("#ffe0b8", 2.9);
  warm.position.set(2, 7, 4);
  const rim = new THREE.DirectionalLight("#f7e8d5", 1.35);
  rim.position.set(-3, 2.3, -4);
  scene.add(model.instrument, warm, rim, new THREE.HemisphereLight("#fff0d5", "#b4b8a2", 1.5));

  return {
    scene, renderer, keyLight: warm, ...model,
    dispose() {
      const resources = new Set<{ dispose: () => void }>([wood]);
      scene.traverse((item) => {
        if (item instanceof THREE.SkinnedMesh) resources.add(item.skeleton);
        if (!(item instanceof THREE.Mesh)) return;
        resources.add(item.geometry);
        for (const material of [item.material].flat()) resources.add(material);
      });
      resources.forEach((resource) => resource.dispose());
      warm.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function floatInstrumentNote(note: HTMLElement, point: THREE.Vector3, camera: THREE.Camera, flight: number, width: number, height: number, index: number) {
  const flying = flight > 0 && flight < 1;
  if (!flying) {
    if (note.style.opacity !== "0") gsap.set(note, { opacity: 0 });
    return;
  }
  const projected = point.clone().project(camera);
  const drift = Math.min(width * 0.11, 42) * Math.min(1, flight * 10);
  const x = THREE.MathUtils.clamp((projected.x + 1) * width / 2 + (index % 2 ? drift : -drift), 32, width - 32);
  const sourceY = (1 - projected.y) * height / 2;
  const lift = flight * Math.min(height * 0.39, Math.max(0, sourceY - 32));
  const y = THREE.MathUtils.clamp(sourceY - 14 - lift, 18, height - 18);
  gsap.set(note, { x, y, xPercent: -50, yPercent: -50, opacity: Math.min(1, flight * 12, (1 - flight) * 3.6) });
}

export function createInstrumentScene(canvas: HTMLCanvasElement, notes: readonly HTMLElement[]) {
  const stage = createInstrumentStage(canvas);
  if (!stage) return null;
  const { renderer, scene, instrument, plucked, keyLight, dispose } = stage;
  const fieldOfView = 38;
  const camera = new THREE.PerspectiveCamera(fieldOfView, 1, 0.1, 55);
  const { lerp, smoothstep, degToRad, radToDeg } = THREE.MathUtils;

  const leadIn = 0.22;
  const noteGap = 0.32;
  const flightTime = 1.03;
  const duration = leadIn + (plucked.length - 1) * noteGap + flightTime;
  const projected = new THREE.Vector3();
  let width = 1;
  let height = 1;

  keyLight.color.set("#fff0d8");
  keyLight.intensity = 2.7;
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.normalBias = 0.018;
  keyLight.shadow.radius = 3.5;
  Object.assign(keyLight.shadow.camera, { left: -5.5, right: 5.5, top: 4, bottom: -4, far: 20 });
  keyLight.shadow.camera.updateProjectionMatrix();
  instrument.traverse((item) => {
    if (item instanceof THREE.Mesh) item.castShadow = item.receiveShadow = true;
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(17, 8), new THREE.ShadowMaterial({ color: "#574633", opacity: 0.27 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  scene.add(floor);
  renderer.shadowMap.enabled = true;
  // ponytail: cache the fixed body's shadow. Refresh it if the body or light moves.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  function draw(progress: number, elapsed = -1) {
    const approach = smoothstep(progress, 0, 1);
    camera.position.set(lerp(7.8, 4.9, approach), lerp(4.1, 5.55, approach), lerp(5.15, 5.2, approach));
    camera.lookAt(lerp(0.7, 0.9, approach), lerp(0.25, 0.53, approach), 0.15);
    camera.updateMatrixWorld();
    plucked.forEach(({ origin, bend }, index) => {
      const age = elapsed - leadIn - index * noteGap;
      const energy = age < 0 ? 0 : Math.max(0, 1 - age / 0.48) ** 2;
      bend(0.16 * energy * Math.cos(age * 70), 1 + energy * 1.6);
      const note = notes[index];
      if (!note) return;
      projected.copy(origin).applyMatrix4(instrument.matrixWorld);
      floatInstrumentNote(note, projected, camera, age / flightTime, width, height, index);
    });
    renderer.render(scene, camera);
  }

  return {
    duration,
    draw,
    resize(progress: number, elapsed = -1) {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      camera.aspect = width / height;
      const halfFov = Math.tan(degToRad(fieldOfView / 2)) * Math.max(1, 1.5 / camera.aspect);
      camera.fov = radToDeg(2 * Math.atan(halfFov));
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      renderer.setSize(width, height, false);
      draw(progress, elapsed);
    },
    dispose,
  };
}
