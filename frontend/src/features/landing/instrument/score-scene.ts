import * as THREE from "three";
import { createInstrumentStage, floatInstrumentNote } from "./scene";
import { noteRevealAt, stringEnd } from "./strings";

export function createScoreScene(canvas: HTMLCanvasElement, notes: readonly HTMLElement[]) {
  const stage = createInstrumentStage(canvas);
  if (!stage) return null;
  const { renderer, scene, instrument, plucked, dispose } = stage;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  const gold = new THREE.Color("#ffd063");
  const plain = plucked[0].segments[0].material.color.clone();
  const center = new THREE.CircleGeometry(0.071, 16);
  const outline = new THREE.CircleGeometry(0.092, 16);
  const amber = new THREE.MeshBasicMaterial({ color: "#ffd574", toneMapped: false });
  const brown = new THREE.MeshBasicMaterial({ color: "#67371d", toneMapped: false });
  const guides = plucked.map(({ segments }) => {
    const material = segments[0].material.clone();
    for (const segment of segments) segment.material = material;
    const dot = new THREE.Mesh(center, amber);
    dot.position.z = 0.006;
    const marker = new THREE.Group().add(new THREE.Mesh(outline, brown), dot);
    instrument.add(marker);
    return { marker, material };
  });
  let width = 1;
  let height = 1;

  return {
    draw(progress: number, selected: number | null, ages: readonly number[]) {
      camera.position.set(-0.85 + 0.45 * progress, 10, 4.7 - 0.8 * progress);
      camera.lookAt(0, 0.3, 0);
      camera.updateMatrixWorld();
      plucked.forEach(({ origin, bend }, index) => {
        const { marker, material } = guides[index];
        const active = selected === index;
        const glow = selected === null ? THREE.MathUtils.clamp((progress - noteRevealAt(index)) * 4, 0, 1) : Number(active);
        const age = ages[index] ?? -1;
        const energy = age < 0 ? 0 : Math.max(0, 1 - age / 0.55) ** 2;
        const offset = 0.085 * energy * Math.sin(age * 64);
        bend(offset, 1 + 1.65 * glow + energy);
        material.color.copy(plain).lerp(gold, glow);
        material.emissive.copy(gold).multiplyScalar(glow * 0.55);
        marker.visible = glow > 0.025;
        marker.position.set(origin.x, origin.y + 0.035, origin.z + offset);
        marker.quaternion.copy(camera.quaternion);
        marker.scale.setScalar(active ? 1.55 : 0.55 + 0.45 * glow);
        const note = notes[index];
        if (note) floatInstrumentNote(note, marker.position, camera, age / 0.82, width, height, index);
      });
      renderer.render(scene, camera);
    },
    resize() {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      const aspect = width / height;
      const halfHeight = Math.max(1.76, (stringEnd + 0.65) / aspect);
      Object.assign(camera, { left: -halfHeight * aspect, right: halfHeight * aspect, top: halfHeight, bottom: -halfHeight });
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.setSize(width, height, false);
    },
    dispose,
  };
}
