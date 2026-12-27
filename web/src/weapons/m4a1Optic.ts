import * as THREE from "three";

/** Adds a hollow red-dot so ADS looks through the tube instead of a capped disk. */
export function attachRedDot(rifle: THREE.Object3D): THREE.Object3D {
  const sight = rifle.getObjectByName("sight") ?? rifle;
  const optic = new THREE.Group();
  optic.name = "RedDotOptic";

  const housing = new THREE.MeshStandardMaterial({
    color: 0x1a1d1c,
    metalness: 0.82,
    roughness: 0.32,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.046, 24, 1, true), housing);
  body.rotation.x = Math.PI / 2;
  body.frustumCulled = false;
  optic.add(body);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x111312,
    metalness: 0.7,
    roughness: 0.4,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const rearRing = new THREE.Mesh(new THREE.TorusGeometry(0.0152, 0.0022, 8, 24), ringMat);
  rearRing.position.z = -0.023;
  optic.add(rearRing);
  const frontRing = new THREE.Mesh(new THREE.TorusGeometry(0.0152, 0.0022, 8, 24), ringMat);
  frontRing.position.z = 0.023;
  optic.add(frontRing);

  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.0132, 24),
    new THREE.MeshStandardMaterial({
      color: 0x9bb0a6,
      metalness: 0.02,
      roughness: 0.04,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    }),
  );
  glass.position.z = 0.0;
  optic.add(glass);

  const reticle = new THREE.Mesh(
    new THREE.CircleGeometry(0.0015, 12),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a, depthWrite: false, side: THREE.DoubleSide }),
  );
  reticle.name = "RedReticle";
  reticle.position.z = 0.001;
  optic.add(reticle);

  const center = new THREE.Object3D();
  center.name = "OpticCenter";
  optic.add(center);

  optic.position.set(0, 0.02, 0.0);
  optic.traverse((obj) => {
    obj.frustumCulled = false;
  });
  sight.add(optic);
  return optic;
}

export function findReticle(root: THREE.Object3D): THREE.Object3D | null {
  return root.getObjectByName("OpticCenter") ?? root.getObjectByName("RedReticle") ?? root.getObjectByName("sight") ?? null;
}
