import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export class ParticleSystem {
  private group = new THREE.Group();
  private active: Particle[] = [];
  private pool: THREE.Mesh[] = [];
  private rings: ShockRing[] = [];
  private unitGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private ringGeo = new THREE.RingGeometry(0.45, 0.62, 32);

  constructor(scene: THREE.Scene) {
    this.ringGeo.rotateX(-Math.PI / 2);
    scene.add(this.group);
  }

  private acquireMesh(color: number, emissiveIntensity = 1.2, scale = 1): THREE.Mesh {
    let mesh = this.pool.pop();
    if (!mesh) {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity,
        roughness: 0.3,
      });
      mesh = new THREE.Mesh(this.unitGeo, mat);
    } else {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.color.setHex(color);
      mat.emissive.setHex(color);
      mat.emissiveIntensity = emissiveIntensity;
    }
    mesh.scale.setScalar(scale);
    mesh.visible = true;
    this.group.add(mesh);
    return mesh;
  }

  public spawnHippieBurst(pos: THREE.Vector3): void {
    const palette = [0x00a8ff, 0x06b6d4, 0xff007f, 0xfacc15, 0xa855f7, 0x4ade80];
    for (let i = 0; i < 38; i++) {
      const col = palette[i % palette.length];
      const mesh = this.acquireMesh(col, 1.8, 0.8 + Math.random() * 0.9);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 0.45, 0));
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6.2;
      this.active.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          3.2 + Math.random() * 5.2,
          Math.sin(angle) * speed
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
        gravity: 15,
      });
    }
  }

  public spawnSplash(pos: THREE.Vector3): void {
    const palette = [0x38bdf8, 0xbae6fd, 0xffffff, 0x2dd4bf];
    for (let i = 0; i < 34; i++) {
      const col = palette[i % palette.length];
      const mesh = this.acquireMesh(col, 1.3, 0.7 + Math.random() * 0.85);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 0.1, 0));
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 4.4;
      this.active.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          4.2 + Math.random() * 5.0,
          Math.sin(angle) * speed
        ),
        rotVel: new THREE.Vector3(6, 6, 6),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.4,
        gravity: 18,
      });
    }
  }

  public spawnChargeBurst(pos: THREE.Vector3): void {
    const palette = [0xff1e38, 0x38bdf8, 0xffffff, 0x4ade80];
    for (let i = 0; i < 32; i++) {
      const col = palette[i % palette.length];
      const mesh = this.acquireMesh(col, 2.6, 0.65 + Math.random() * 0.7);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0));
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 5.0;
      this.active.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.8 + Math.random() * 4.8,
          Math.sin(angle) * speed
        ),
        rotVel: new THREE.Vector3(10, 10, 10),
        life: 0,
        maxLife: 0.6 + Math.random() * 0.4,
        gravity: 10,
      });
    }
  }

  public spawnHopDust(pos: THREE.Vector3): void {
    for (let i = 0; i < 5; i++) {
      const mesh = this.acquireMesh(0x94a3b8, 0.2, 0.55);
      mesh.position.copy(pos).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.1, (Math.random() - 0.5) * 0.7)
      );
      this.active.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.6,
          0.7 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.6
        ),
        rotVel: new THREE.Vector3(3, 3, 3),
        life: 0,
        maxLife: 0.28,
        gravity: 3,
      });
    }
  }

  public spawnHornWave(pos: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(pos.x, 0.22, pos.z);
    this.group.add(mesh);
    this.rings.push({ mesh, mat, life: 0, maxLife: 0.45 });
  }

  public update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        this.group.remove(p.mesh);
        this.pool.push(p.mesh);
        this.active.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const remain = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, remain));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.group.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const scale = 1 + t * 6.5;
      r.mesh.scale.set(scale, 1, scale);
      r.mat.opacity = (1 - t) * 0.85;
    }
  }
}
