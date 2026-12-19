import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

interface SparklesProps {
  center: [number, number, number];
  spread?: number;
  active: boolean;
}

const SPARKLE_COUNT = 36;

export function Sparkles({ center, spread = 2.8, active }: SparklesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
        angle: (i / SPARKLE_COUNT) * Math.PI * 2,
        radius: 0.4 + ((i * 23) % 100) / 100,
        speed: 0.8 + (i % 5) * 0.25,
        phase: i * 0.42,
      })),
    [],
  );

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < SPARKLE_COUNT; i++) {
      if (!active) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const s = seeds[i]!;
      const pulse = Math.max(0, Math.sin(t * s.speed + s.phase));
      const r = s.radius * spread;
      dummy.position.set(
        center[0] + Math.cos(s.angle + t * 0.25) * r,
        center[1] + 0.3 + pulse * 1.4,
        center[2] + Math.sin(s.angle + t * 0.25) * r,
      );
      dummy.rotation.set(t, t * 1.3, 0);
      dummy.scale.setScalar(pulse * 0.075);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, SPARKLE_COUNT]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#F5C542"
        emissive="#F5C542"
        emissiveIntensity={2.6}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
