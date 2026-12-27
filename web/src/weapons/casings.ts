import * as THREE from "three";

interface Casing {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
}

export class ShellCasingPool {
  readonly group = new THREE.Group();
  private readonly pool: Casing[] = [];
  private readonly material = new THREE.MeshStandardMaterial({
    color: 0xc6a15a,
    metalness: 0.86,
    roughness: 0.28,
  });
  private readonly geometry = new THREE.CylinderGeometry(0.008, 0.009, 0.028, 8);

  constructor(scene: THREE.Scene, poolSize = 24) {
    scene.add(this.group);
    for (let i = 0; i < poolSize; i += 1) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.visible = false;
      mesh.castShadow = false;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        velocity: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        life: 0,
      });
    }
  }

  eject(origin: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, forward: THREE.Vector3): void {
    const casing = this.pool.find((item) => item.life <= 0) ?? this.pool[0];
    casing.life = 1.6;
    casing.mesh.visible = true;
    casing.mesh.position.copy(origin);
    casing.velocity
      .copy(right)
      .multiplyScalar(1.8 + Math.random() * 0.6)
      .addScaledVector(up, 1.4 + Math.random() * 0.4)
      .addScaledVector(forward, -0.25);
    casing.spin.set(8 + Math.random() * 10, 12 + Math.random() * 8, 6 + Math.random() * 8);
  }

  update(dt: number): void {
    for (const casing of this.pool) {
      if (casing.life <= 0) continue;
      casing.life -= dt;
      casing.velocity.y -= 9.8 * dt;
      casing.mesh.position.addScaledVector(casing.velocity, dt);
      casing.mesh.rotation.x += casing.spin.x * dt;
      casing.mesh.rotation.y += casing.spin.y * dt;
      casing.mesh.rotation.z += casing.spin.z * dt;
      if (casing.mesh.position.y < 0.02) {
        casing.mesh.position.y = 0.02;
        casing.velocity.y *= -0.28;
        casing.velocity.x *= 0.62;
        casing.velocity.z *= 0.62;
      }
      if (casing.life <= 0) casing.mesh.visible = false;
    }
  }
}
