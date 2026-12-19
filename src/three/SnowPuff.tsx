import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

interface SnowPuffProps {
  landingTriggered: boolean;
  reindeerSettled: boolean;
  reindeerNostrils: [number, number, number][];
}

const PUFF_COUNT = 28;
const STEAM_COUNT = 18;

export function SnowPuff({ landingTriggered, reindeerSettled, reindeerNostrils }: SnowPuffProps) {
  const puffRef = useRef<THREE.InstancedMesh>(null);
  const steamRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const burstStartedRef = useRef(false);
  const burstAgeRef = useRef(0);

  const puffSeeds = useMemo(
    () =>
      Array.from({ length: PUFF_COUNT }, (_, i) => {
        const angle = (i / PUFF_COUNT) * Math.PI * 2;
        const speed = 1.6 + (i % 5) * 0.55;
        return {
          vx: Math.cos(angle) * speed,
          vy: 1.4 + (i % 4) * 0.45,
          vz: Math.sin(angle) * speed,
          scale: 0.12 + (i % 3) * 0.06,
        };
      }),
    [],
  );

  const steamParticles = useMemo(
    () =>
      Array.from({ length: STEAM_COUNT }, (_, i) => ({
        life: (i / STEAM_COUNT) % 1,
        driftX: ((i % 5) - 2) * 0.08,
      })),
    [],
  );

  useFrame((_, delta) => {
    if (landingTriggered && !burstStartedRef.current) {
      burstStartedRef.current = true;
      burstAgeRef.current = 0;
    } else if (!landingTriggered) {
      burstStartedRef.current = false;
    }

    if (puffRef.current) {
      if (burstStartedRef.current && burstAgeRef.current < 1.3) {
        burstAgeRef.current += delta;
        const t = burstAgeRef.current;
        for (let i = 0; i < PUFF_COUNT; i++) {
          const s = puffSeeds[i]!;
          const x = s.vx * t;
          const y = Math.max(0.05, s.vy * t - 2.4 * t * t);
          const z = s.vz * t;
          const fade = Math.max(0, 1 - t / 1.3);
          dummy.position.set(x, y, z);
          dummy.scale.setScalar(s.scale * fade);
          dummy.updateMatrix();
          puffRef.current.setMatrixAt(i, dummy.matrix);
        }
      } else {
        for (let i = 0; i < PUFF_COUNT; i++) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          puffRef.current.setMatrixAt(i, dummy.matrix);
        }
      }
      puffRef.current.instanceMatrix.needsUpdate = true;
    }

    // Nostril steam puffs from settled reindeer
    if (steamRef.current) {
      for (let i = 0; i < STEAM_COUNT; i++) {
        const sp = steamParticles[i]!;
        if (!reindeerSettled || reindeerNostrils.length === 0) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          steamRef.current.setMatrixAt(i, dummy.matrix);
          continue;
        }
        sp.life = (sp.life + delta * 0.65) % 1;
        const origin = reindeerNostrils[i % reindeerNostrils.length]!;
        dummy.position.set(
          origin[0] + sp.driftX * sp.life,
          origin[1] + sp.life * 0.45,
          origin[2] + sp.life * 0.25,
        );
        dummy.scale.setScalar(0.045 + Math.sin(sp.life * Math.PI) * 0.06);
        dummy.updateMatrix();
        steamRef.current.setMatrixAt(i, dummy.matrix);
      }
      steamRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={puffRef} args={[undefined, undefined, PUFF_COUNT]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#f8fafc" transparent opacity={0.85} roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={steamRef}
        args={[undefined, undefined, STEAM_COUNT]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 6, 6]} />
        <meshStandardMaterial color="#e2e8f0" transparent opacity={0.45} roughness={1} />
      </instancedMesh>
    </>
  );
}
