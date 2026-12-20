import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Pieces follow the existing local bone transforms, including walk and pickup poses. */
export function dressPlayer(model: THREE.Object3D) {
  const torso = model.getObjectByName("Torso");
  if (!torso) return;
  const fleece = new THREE.MeshStandardMaterial({ color: "#272930", roughness: .96 });
  const rib = new THREE.MeshStandardMaterial({ color: "#16181d", roughness: .88 });
  const nylon = new THREE.MeshStandardMaterial({ color: "#403d32", roughness: .52 });
  const brass = new THREE.MeshStandardMaterial({ color: "#cb994f", roughness: .31, metalness: .65 });
  const sole = new THREE.MeshStandardMaterial({ color: "#aba496", roughness: .83 });
  function piece(bone: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = true;
    bone.add(mesh);
    return mesh;
  }
  const head = model.getObjectByName("Head");
  if (head) {
    model.traverse(node => {
      if (node instanceof THREE.Mesh && node.material.name === "Hair") node.visible = false;
    });
    const crown = new THREE.LatheGeometry([[.57,.59],[.57,.73],[.54,.86],[.43,.98],[.19,1.035],[0,1.05]].map(([x,y]) => new THREE.Vector2(x,y)),32);
    piece(head,crown,rib,0,0,-.045).scale.z = .98;
    piece(head,new THREE.CylinderGeometry(.577,.58,.084,36,1,true),fleece,0,.63,-.045).scale.z = .98;
    piece(head,new THREE.CylinderGeometry(.46,.46,.045,30),rib,0,.604,.477).scale.z = .8;
    piece(head,new RoundedBoxGeometry(.23,.069,.024,2,.012),brass,0,.691,-.608);
    piece(head,new THREE.SphereGeometry(.05,12,8),rib,0,1.047,-.045).scale.y=.53;
  }
  const cloth = new THREE.LatheGeometry([[.01,-.48],[.37,-.48],[.39,-.39],[.42,-.35],[.397,-.31],[.42,-.29],[.4,-.15],[.415,.16],[.43,.31],[.36,.44],[.19,.51],[.01,.5]].map(([x,y]) => new THREE.Vector2(x,y)),32);
  piece(torso, cloth, fleece,0,0,-.025).scale.z = .79;
  piece(torso,new THREE.TorusGeometry(.27,.125,12,32),rib,0,.415,-.095).rotation.x = 1.18;
  piece(torso,new THREE.SphereGeometry(.32,20,16),fleece,0,.29,-.26).scale.set(1,.85,.54);
  for (const side of ["L","R"]) {
    for (const [part,radius,length] of [["UpperArm",.161,.53],["LowerArm",.135,.42]] as const) {
      const bone = model.getObjectByName(part + side);
      if (!bone) continue;
      piece(bone,new THREE.CapsuleGeometry(radius,length - .13,6,14),fleece,0,length*.46,0);
      if (part === "LowerArm") piece(bone,new THREE.CylinderGeometry(.109,.13,.095,16),rib,0,.4,0);
    }
    const foot = model.getObjectByName("Foot" + side);
    if (foot) {
      // The foot bones point along the shoe, with local Z upward.
      piece(foot,new RoundedBoxGeometry(.29,.49,.23,3,.07),rib,0,.094,.10);
      piece(foot,new RoundedBoxGeometry(.30,.50,.067,3,.025),sole,0,.094,.013);
    }
  }
  const sling = new THREE.Group();
  sling.rotation.z = -.72;
  torso.add(sling);
  piece(sling,new RoundedBoxGeometry(.102,1.18,.05,2,.016),nylon,0,0,-.338);
  piece(sling,new RoundedBoxGeometry(.43,.64,.22,4,.075),nylon,.01,-.18,-.426);
  piece(sling,new RoundedBoxGeometry(.37,.4,.09,3,.035),rib,.01,-.259,-.54);
  piece(sling,new THREE.BoxGeometry(.307,.014,.018),brass,.01,-.13,-.589);
  piece(sling,new THREE.BoxGeometry(.024,.074,.018),brass,-.118,-.16,-.604);
}
