/** Load the actual WebGL delivery assets with the same decoder as the game. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Box3, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of ["courier", "local", "resident", "contact", "room", "fastback"]) {
  const bytes = await readFile("public/demo/assets/models/" + name + ".glb");
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, "");
  scene.updateMatrixWorld(true);
  const size = new Box3().setFromObject(scene, true).getSize(new Vector3());
  let count = 0, shoes;
  scene.traverse(part => {
    if (!part.isMesh) return;
    const g = part.geometry;
    count += (g.index?.count ?? g.attributes.position.count) / 3;
    assert(g.attributes.color, name + " needs its occlusion channel");
    if (part.material.name === "Ivory") shoes = part;
  });
  console.log(name, count, "triangles,", bytes.length, "bytes");
  assert(count > 0 && count < 60000);
  if (name === "room") {
    assert(size.x < 10 && size.y < 3.5 && size.z < 4);
    continue;
  }
  if (name === "fastback") {
    assert(size.x < 4.6 && size.x > 4 && size.z < 2.32);
    continue;
  }
  assert(shoes?.isSkinnedMesh);
  assert(size.y > 1.7 && size.y < 1.95);
  assert.deepEqual(animations.map(a => a.name).sort(), ["Idle", "Run", "Walk"]);
  const mixer = new AnimationMixer(scene);
  for (const clip of animations) {
    assert(clip.duration > 0);
    mixer.clipAction(clip).play();
    const contact = [];
    for (let i = 0; i < 32; i++) {
      mixer.setTime(clip.duration * i / 32);
      scene.updateMatrixWorld(true);
      contact.push(new Box3().setFromObject(shoes, true).min.y);
    }
    assert(Math.min(...contact) >= -.012 && Math.max(...contact) <= .035,
      name + " " + clip.name + " sole height outside tolerance");
    mixer.stopAllAction();
  }
}
