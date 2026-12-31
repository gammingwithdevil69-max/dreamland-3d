import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const objectUrls = new WeakMap();

function findClip(clips, regex) {
  return clips.find(clip => regex.test(clip.name)) || null;
}

export function loadCharacterIntoRoot(root, file, onStatus = () => {}) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const url = URL.createObjectURL(file);
    loader.load(url, gltf => {
      try {
        const model = gltf.scene;
        model.traverse(node => {
          if (!node.isMesh) return;
          node.castShadow = true;
          node.receiveShadow = true;
          if (node.material) {
            const materials = Array.isArray(node.material) ? node.material : [node.material];
            for (const material of materials) {
              if ('envMapIntensity' in material) material.envMapIntensity = 0.8;
            }
          }
        });

        const bounds = new T.Box3().setFromObject(model);
        const size = bounds.getSize(new T.Vector3());
        const scale = 1.95 / Math.max(size.y, 0.001);
        model.scale.setScalar(scale);
        const scaledBounds = new T.Box3().setFromObject(model);
        model.position.y -= scaledBounds.min.y;

        // Keep the existing avatar nameplate, but hide its procedural body meshes.
        for (const child of root.children) {
          if (child.isMesh) child.visible = false;
        }
        root.add(model);

        const mixer = new T.AnimationMixer(model);
        const idleClip = findClip(gltf.animations || [], /idle|stand|rest/i);
        const walkClip = findClip(gltf.animations || [], /walk|run|move/i);
        const idle = idleClip ? mixer.clipAction(idleClip) : null;
        const walk = walkClip ? mixer.clipAction(walkClip) : null;
        const rig = { model, mixer, idle, walk, active: null, lastMoving: false };
        root.userData.characterRig = rig;
        const first = idle || walk;
        if (first) {
          first.reset().fadeIn(0).play();
          rig.active = first;
        }
        onStatus({ ok: true, idle: !!idle, walk: !!walk });
        URL.revokeObjectURL(url);
        resolve(rig);
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(error);
      }
    }, undefined, error => {
      URL.revokeObjectURL(url);
      reject(error);
    });
  });
}

export function updateCharacterRig(root, moving, dt) {
  const rig = root?.userData?.characterRig;
  if (!rig) return;
  const next = moving ? (rig.walk || rig.idle) : (rig.idle || rig.walk);
  if (next && next !== rig.active) {
    next.reset().fadeIn(0.2).play();
    if (rig.active) rig.active.fadeOut(0.2);
    rig.active = next;
  }
  rig.mixer.update(dt);
}
