import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PHASE_TIMINGS, type IntroPhase } from '../hooks/useIntroTimeline';

interface GiftPourProps {
  phase: IntroPhase;
  elapsed: number;
  isCompact: boolean;
}

const MAX_GIFTS = 120;
const RIBBON_PALETTE = ['#B3202A', '#0F5132', '#F5C542', '#1D4ED8', '#9333EA'];

interface GiftSimItem {
  releaseDelay: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  size: number;
  settled: boolean;
  sparkleLife: number;
  restX: number;
  restY: number;
  restZ: number;
}

function createInitialSim(): GiftSimItem[] {
  return Array.from({ length: MAX_GIFTS }, (_, i) => {
    const angle = ((i * 137.5) % 360) * (Math.PI / 180);
    const radius = 0.85 + ((i * 17) % 100) / 48;
    const restX = Math.cos(angle) * radius - 0.35;
    const restZ = Math.sin(angle) * radius - 0.7;
    const layer = Math.floor(i / 28);
    const size = 0.2 + (i % 4) * 0.05;
    return {
      releaseDelay: (i / MAX_GIFTS) * 2.1,
      x: -0.35,
      y: 1.5,
      z: -1.35,
      vx: Math.cos(angle) * (1.1 + (i % 5) * 0.32),
      vy: 0.6 + (i % 3) * 0.45,
      vz: Math.sin(angle) * (1.1 + (i % 5) * 0.32),
      rx: (i % 5) * 0.4,
      ry: (i % 7) * 0.5,
      rz: (i % 3) * 0.3,
      size,
      settled: false,
      sparkleLife: 0,
      restX,
      restY: size * 0.5 + layer * 0.16,
      restZ,
    };
  });
}

export function GiftPour({ phase, elapsed, isCompact }: GiftPourProps) {
  const boxesRef = useRef<THREE.InstancedMesh>(null);
  const ribbonsRef = useRef<THREE.InstancedMesh>(null);
  const landSparklesRef = useRef<THREE.InstancedMesh>(null);

  const activeCount = isCompact ? 40 : 110;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const simRef = useRef<GiftSimItem[]>(createInitialSim());
  const lastPhaseRef = useRef<IntroPhase>(phase);

  useEffect(() => {
    if (!ribbonsRef.current) return;
    const c = new THREE.Color();
    for (let i = 0; i < MAX_GIFTS; i++) {
      c.set(RIBBON_PALETTE[i % RIBBON_PALETTE.length]!);
      ribbonsRef.current.setColorAt(i, c);
    }
    if (ribbonsRef.current.instanceColor) {
      ribbonsRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);

    // Reset simulation on replay back to ARRIVE
    if (phase === 'ARRIVE' && lastPhaseRef.current !== 'ARRIVE') {
      simRef.current = createInitialSim();
    }
    lastPhaseRef.current = phase;

    const pourElapsed = Math.max(0, elapsed - PHASE_TIMINGS.STEP_DOWN_END);
    const showPile = phase === 'POUR' || phase === 'TITLE' || phase === 'IDLE';
    const forceSettled = phase === 'TITLE' || phase === 'IDLE';

    for (let i = 0; i < MAX_GIFTS; i++) {
      const g = simRef.current[i]!;
      const visible =
        showPile && i < activeCount && (forceSettled || pourElapsed >= g.releaseDelay);

      if (!visible) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        boxesRef.current?.setMatrixAt(i, dummy.matrix);
        ribbonsRef.current?.setMatrixAt(i, dummy.matrix);
        landSparklesRef.current?.setMatrixAt(i, dummy.matrix);
        continue;
      }

      if (forceSettled && !g.settled) {
        g.x = g.restX;
        g.y = g.restY;
        g.z = g.restZ;
        g.rx = 0;
        g.rz = 0;
        g.settled = true;
      } else if (!g.settled) {
        g.vy -= 9.8 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        g.rx += dt * 3.5;
        g.ry += dt * 2.8;
        g.rz += dt * 2.1;

        const floorY = g.restY;
        if (g.y <= floorY) {
          g.y = floorY;
          if (Math.abs(g.vy) > 0.85) {
            g.vy = -g.vy * 0.36;
            g.vx *= 0.62;
            g.vz *= 0.62;
            g.sparkleLife = 1;
          } else {
            g.vy = 0;
            g.vx = 0;
            g.vz = 0;
            g.rx *= 0.25;
            g.rz *= 0.25;
            g.settled = true;
            g.sparkleLife = 1;
          }
        }
      }

      if (g.sparkleLife > 0) {
        g.sparkleLife = Math.max(0, g.sparkleLife - dt * 1.8);
      }

      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(g.rx, g.ry, g.rz);
      dummy.scale.setScalar(g.size);
      dummy.updateMatrix();
      boxesRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.scale.set(g.size * 1.06, g.size * 1.05, g.size * 0.24);
      dummy.updateMatrix();
      ribbonsRef.current?.setMatrixAt(i, dummy.matrix);

      if (landSparklesRef.current) {
        dummy.position.set(g.x, g.y + g.size * 0.9, g.z);
        dummy.rotation.set(0, g.ry, 0);
        dummy.scale.setScalar(g.sparkleLife * 0.09);
        dummy.updateMatrix();
        landSparklesRef.current.setMatrixAt(i, dummy.matrix);
      }
    }

    if (boxesRef.current) boxesRef.current.instanceMatrix.needsUpdate = true;
    if (ribbonsRef.current) ribbonsRef.current.instanceMatrix.needsUpdate = true;
    if (landSparklesRef.current) landSparklesRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={boxesRef} args={[undefined, undefined, MAX_GIFTS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </instancedMesh>

      <instancedMesh
        ref={ribbonsRef}
        args={[undefined, undefined, MAX_GIFTS]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} />
      </instancedMesh>

      <instancedMesh
        ref={landSparklesRef}
        args={[undefined, undefined, MAX_GIFTS]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#F5C542"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </instancedMesh>
    </>
  );
}
