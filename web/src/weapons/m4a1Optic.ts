import * as THREE from "three";

/** Adds a holographic red-dot on the carbine sight rail. */
export function attachRedDot(rifle: THREE.Object3D): THREE.Object3D {
  const sight = rifle.getObjectByName("sight") ?? rifle;
  const optic = new THREE.Group();
  optic.name = "RedDotOptic";

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.013, 0.034, 16),
    new THREE.MeshStandardMaterial({ color: 0x1a1d1c, metalness: 0.82, roughness: 0.32 }),
  );
  body.rotation.x = Math.PI / 2;
  optic.add(body);

  const hood = new THREE.Mesh(
    new THREE.TorusGeometry(0.011, 0.0022, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x111312, metalness: 0.7, roughness: 0.4 }),
  );
  hood.position.z = 0.02;
  optic.add(hood);

  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.009, 20),
    new THREE.MeshStandardMaterial({
      color: 0x142018,
      metalness: 0.1,
      roughness: 0.05,
      transparent: true,
      opacity: 0.28,
      emissive: 0x220000,
      emissiveIntensity: 0.2,
    }),
  );
  glass.position.z = 0.018;
  optic.add(glass);

  const reticle = new THREE.Mesh(
    new THREE.CircleGeometry(0.0024, 12),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  );
  reticle.name = "RedReticle";
  reticle.position.z = 0.019;
  optic.add(reticle);

  const glow = new THREE.PointLight(0xff3030, 0.35, 0.18, 2);
  glow.position.z = 0.02;
  optic.add(glow);

  optic.position.set(0, 0.012, 0);
  sight.add(optic);
  return optic;
}

export function findReticle(root: THREE.Object3D): THREE.Object3D | null {
  return root.getObjectByName("RedReticle") ?? root.getObjectByName("sight") ?? null;
}
