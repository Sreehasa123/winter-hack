import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

interface SnowProps {
  intensity: number;
}

const MAX_FLAKES = 450;

export function Snow({ intensity }: SnowProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    return Array.from({ length: MAX_FLAKES }, (_, i) => ({
      x: ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 34 - 17,
      y: Math.abs((Math.sin(i * 78.233) * 19341.123) % 1) * 18,
      z: ((Math.sin(i * 41.123) * 28471.91) % 1) * 34 - 17,
      speed: 0.7 + (i % 7) * 0.22,
      sway: 0.4 + (i % 5) * 0.15,
      scale: 0.04 + (i % 4) * 0.018,
      phase: i * 0.37,
    }));
  }, []);

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    const activeCount = Math.floor(MAX_FLAKES * Math.max(0, Math.min(1, intensity)));

    for (let i = 0; i < MAX_FLAKES; i++) {
      const p = particles[i]!;
      if (i >= activeCount) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      p.y -= p.speed * delta * (0.7 + intensity * 0.8);
      if (p.y < -0.5) p.y = 17.5;

      dummy.position.set(
        p.x + Math.sin(t * p.sway + p.phase) * 0.5,
        p.y,
        p.z + Math.cos(t * p.sway + p.phase) * 0.5,
      );
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_FLAKES]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#f8fafc"
        emissive="#e2e8f0"
        emissiveIntensity={0.45}
        roughness={0.6}
      />
    </instancedMesh>
  );
}
