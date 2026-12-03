import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import handUrl from "../assets/3d/hand-right.glb?url";
import { createInstrumentStage, floatInstrumentNote } from "./scene";

export type TechniqueSide = "right" | "left";

const leadIn = 0.46;
const noteGap = 0.3;
const noteFlight = 0.91;

export async function createTechniqueScene(canvas: HTMLCanvasElement, side: TechniqueSide, notes: readonly HTMLElement[]) {
  const stage = createInstrumentStage(canvas);
  if (!stage) return null;
  const { renderer, scene, plucked, pressed, dispose } = stage;
  const right = side === "right";
  const hand = new THREE.Group();
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0),
  );
  const palm = new THREE.Group();
  palm.quaternion.setFromRotationMatrix(basis);
  hand.add(palm);
  scene.add(hand);
  hand.scale.setScalar(7.25);

  try {
    const { scene: model } = await new GLTFLoader().loadAsync(handUrl);
    palm.add(model);
    if (!right) model.scale.z = -1;
    model.traverse((part) => {
      if (!(part as THREE.SkinnedMesh).isSkinnedMesh) return;
      const mesh = part as THREE.SkinnedMesh;
      for (const material of [mesh.material].flat()) material.dispose();
      mesh.material = new THREE.MeshStandardMaterial({ color: "#dca474", roughness: 0.57 });
    });
    const fingertip = model.getObjectByName(right ? "index-finger-tip" : "middle-finger-tip");
    const wrist = model.getObjectByName("wrist");
    if (!fingertip || !wrist) throw new Error("The hand model is missing its joints.");

    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.03, 0.075, 6, 20),
      new THREE.MeshStandardMaterial({ color: "#31594a", roughness: 0.83 }),
    );
    sleeve.position.copy(wrist.position).add(new THREE.Vector3(0, 0.065, 0));
    model.add(sleeve);
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.033, 0.012, 20),
      new THREE.MeshStandardMaterial({ color: "#dcb677", roughness: 0.45 }),
    );
    cuff.position.copy(wrist.position).add(new THREE.Vector3(0, 0.003, 0));
    model.add(cuff);
    if (right) {
      const pick = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 8).scale(0.0045, 0.012, 0.006),
        new THREE.MeshStandardMaterial({ color: "#fbefcf", roughness: 0.42 }),
      );
      pick.position.copy(fingertip.position).add(new THREE.Vector3(0.003, -0.005, 0));
      palm.add(pick);
    }

    const fieldOfView = 33;
    const camera = new THREE.PerspectiveCamera(fieldOfView, 1, 0.05, 32);
    const centerX = right ? 1.8 : -1.82;
    camera.position.set(centerX + (right ? -2.15 : 2.15), 4.1, 4);
    camera.lookAt(centerX, 0.92, 0.32);
    camera.updateMatrixWorld();
    const position = new THREE.Vector3();
    const contact = new THREE.Vector3();
    const { clamp, smoothstep, degToRad, radToDeg } = THREE.MathUtils;
    let width = 1;
    let height = 1;

    const draw = (elapsed: number) => {
      if (right) {
        const beat = clamp((elapsed - leadIn) / noteGap, -1.55, plucked.length + 0.55);
        const between = clamp(Math.floor(beat), 0, plucked.length - 2);
        contact.copy(plucked[between].origin).lerp(plucked[between + 1].origin, beat - between);
        contact.y += 0.025 + 0.11 * Math.sin(Math.PI * (beat - Math.floor(beat))) ** 2
          + 0.18 * (1 - smoothstep(beat, -1.55, 0) + smoothstep(beat, plucked.length - 1, plucked.length + 0.55));
        hand.rotation.set(-0.37, 1.05, -0.17 + 0.055 * beat);
        plucked.forEach(({ origin, bend }, index) => {
          const age = elapsed - leadIn - index * noteGap;
          const energy = age < 0 ? 0 : (1 - smoothstep(age, 0, 0.46)) ** 2;
          bend(0.1 * energy * Math.sin(age * 56), 1 + energy * 1.75);
          if (notes[index]) floatInstrumentNote(notes[index], origin, camera, age / noteFlight, width, height, index);
        });
      } else {
        const wire = pressed[2];
        const pressure = smoothstep(elapsed, 0.2, 0.62) * (1 - smoothstep(elapsed, 1.27, 1.82));
        const drop = pressure * (0.13 + 0.024 * Math.sin(elapsed * 22));
        wire.bend(0, 1 + pressure * 1.25, drop);
        contact.copy(wire.origin);
        contact.y += 0.04 + 0.15 * (1 - pressure) - drop;
        hand.rotation.set(-0.42, -1.08, 0.1 + pressure * 0.08);
      }
      hand.position.set(0, 0, 0);
      fingertip.getWorldPosition(position);
      hand.position.copy(contact).sub(position);
      renderer.render(scene, camera);
      return elapsed >= 0 && elapsed < (right ? leadIn + (plucked.length - 1) * noteGap + noteFlight : 1.9);
    };

    return {
      draw,
      resize(elapsed: number) {
        width = Math.max(1, canvas.clientWidth);
        height = Math.max(1, canvas.clientHeight);
        camera.aspect = width / height;
        camera.fov = radToDeg(2 * Math.atan(Math.tan(degToRad(fieldOfView / 2)) * Math.max(1, 1.65 / camera.aspect)));
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        renderer.setSize(width, height, false);
        draw(elapsed);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
