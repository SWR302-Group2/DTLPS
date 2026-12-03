import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import handUrl from "../assets/3d/hand-right.glb?url";
import { gsap } from "../motion";
import { createInstrumentStage, floatInstrumentNote } from "./scene";

const leadIn = 0.46;
const noteGap = 0.3;
const noteFlight = 0.91;

function placeHand(scene: THREE.Scene, model: THREE.Object3D, right: boolean) {
  const hand = new THREE.Group();
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0),
  );
  const palm = new THREE.Group();
  palm.quaternion.setFromRotationMatrix(basis);
  hand.add(palm);
  scene.add(hand);
  hand.scale.setScalar(7.25);
  palm.add(model);
  if (!right) model.scale.z = -1;
  const fingertip = model.getObjectByName(right ? "index-finger-tip" : "middle-finger-tip");
  const wrist = model.getObjectByName("wrist");
  if (!fingertip || !wrist) throw new Error("The hand model is missing its joints.");

  const sleeve = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.03, 0.075, 6, 20),
    new THREE.MeshStandardMaterial({ color: "#3a654f", roughness: 0.83 }),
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
  return { hand, fingertip };
}

export async function createTechniqueScene(
  canvas: HTMLCanvasElement, notes: readonly HTMLElement[], cues: readonly HTMLElement[],
) {
  const stage = createInstrumentStage(canvas);
  if (!stage) return null;
  const { renderer, scene, plucked, pressed, dispose } = stage;

  try {
    const { scene: model } = await new GLTFLoader().loadAsync(handUrl);
    const skin = new THREE.MeshStandardMaterial({ color: "#dca474", roughness: 0.57 });
    const oldMaterials = new Set<THREE.Material>();
    model.traverse((part) => {
      if (!(part instanceof THREE.SkinnedMesh)) return;
      for (const material of [part.material].flat()) oldMaterials.add(material);
      part.material = skin;
    });
    oldMaterials.forEach((material) => material.dispose());
    const leftModel = clone(model);
    const right = placeHand(scene, model, true);
    const left = placeHand(scene, leftModel, false);

    const fieldOfView = 28;
    const camera = new THREE.PerspectiveCamera(fieldOfView, 1, 0.05, 32);
    camera.position.set(2.15, 6.2, 7.65);
    camera.lookAt(0, 0.32, 0.19);
    camera.updateMatrixWorld();
    const position = new THREE.Vector3();
    const contact = new THREE.Vector3();
    const projected = new THREE.Vector3();
    const { clamp, smoothstep, degToRad, radToDeg } = THREE.MathUtils;
    const pressStart = leadIn + (plucked.length - 1) * noteGap + 0.76;
    const duration = pressStart + 1.8;
    let width = 1;
    let height = 1;

    function alignHand({ hand, fingertip }: ReturnType<typeof placeHand>) {
      hand.position.set(0, 0, 0);
      fingertip.getWorldPosition(position);
      hand.position.copy(contact).sub(position);
    }

    function markContact(point: HTMLElement | undefined) {
      if (!point) return;
      projected.copy(contact).project(camera);
      gsap.set(point, { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 });
    }

    const draw = (elapsed: number) => {
      const beat = clamp((elapsed - leadIn) / noteGap, -1.55, plucked.length + 0.55);
      const between = clamp(Math.floor(beat), 0, plucked.length - 2);
      contact.copy(plucked[between].origin).lerp(plucked[between + 1].origin, beat - between);
      markContact(cues[0]);
      contact.y += 0.025 + 0.11 * Math.sin(Math.PI * (beat - Math.floor(beat))) ** 2
        + 0.18 * (1 - smoothstep(beat, -1.55, 0) + smoothstep(beat, plucked.length - 1, plucked.length + 0.55));
      right.hand.rotation.set(-0.37, 1.05, -0.17 + 0.055 * beat);
      alignHand(right);
      plucked.forEach(({ origin, bend }, index) => {
        const age = elapsed - leadIn - index * noteGap;
        const energy = age < 0 ? 0 : (1 - smoothstep(age, 0, 0.46)) ** 2;
        bend(0.1 * energy * Math.sin(age * 56), 1 + energy * 1.75);
        if (notes[index]) floatInstrumentNote(notes[index], origin, camera, age / noteFlight, width, height, index);
      });

      const wire = pressed[2];
      const pressTime = elapsed - pressStart;
      const pressure = smoothstep(pressTime, 0.16, 0.51) * (1 - smoothstep(pressTime, 1.2, 1.72));
      const drop = pressure * (0.13 + 0.024 * Math.sin(pressTime * 22));
      wire.bend(0, 1 + pressure * 1.25, drop);
      contact.copy(wire.origin);
      contact.y -= drop;
      markContact(cues[1]);
      contact.y += 0.04 + 0.15 * (1 - pressure);
      left.hand.rotation.set(-0.42, -1.08, 0.1 + pressure * 0.08);
      alignHand(left);

      renderer.render(scene, camera);
      if (elapsed < 0 || elapsed >= duration) return null;
      return pressTime < 0 ? "right" : "left";
    };

    return {
      duration,
      draw,
      resize(elapsed: number) {
        width = Math.max(1, canvas.clientWidth);
        height = Math.max(1, canvas.clientHeight);
        camera.aspect = width / height;
        camera.fov = radToDeg(2 * Math.atan(Math.tan(degToRad(fieldOfView / 2)) * Math.max(1, 2.2 / camera.aspect)));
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
