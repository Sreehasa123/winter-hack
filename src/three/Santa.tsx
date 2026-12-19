import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PHASE_TIMINGS, type IntroPhase } from '../hooks/useIntroTimeline';

export type SantaState = 'sitting' | 'hopping' | 'waving' | 'walking' | 'pouring';

interface SantaProps {
  /** Backward-compatible prop for Village Scene.tsx */
  pausedAndWaving?: boolean;
  /** Cinematic intro mode */
  mode?: 'village' | 'intro';
  phase?: IntroPhase;
  elapsed?: number;
  scrollProgress?: number;
}

const SPARKLE_COUNT = 24;

export function Santa({
  pausedAndWaving = false,
  mode = 'village',
  phase = 'IDLE',
  elapsed = PHASE_TIMINGS.TITLE_END,
  scrollProgress = 0,
}: SantaProps) {
  const santaRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const sackRef = useRef<THREE.Group>(null);
  const sparklesRef = useRef<THREE.InstancedMesh>(null);
  const progressRef = useRef(0);
  const sparklePositions = useRef<{ x: number; y: number; z: number; life: number }[]>(
    Array.from({ length: SPARKLE_COUNT }, () => ({ x: 0, y: -5, z: 0, life: 0 })),
  );
  const sparkleCursor = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-4.2, 0, 3.2),
          new THREE.Vector3(0, 0, 5.4),
          new THREE.Vector3(4.5, 0, 2.8),
          new THREE.Vector3(5.2, 0, -2.5),
          new THREE.Vector3(0.2, 0, -5.0),
          new THREE.Vector3(-4.8, 0, -2.2),
        ],
        true,
      ),
    [],
  );

  useFrame(({ clock }, delta) => {
    const group = santaRef.current;
    if (!group) return;
    const t = clock.getElapsedTime();

    if (mode === 'village') {
      if (!pausedAndWaving) {
        progressRef.current = (progressRef.current + delta * 0.045) % 1;
        const point = curve.getPointAt(progressRef.current);
        const tangent = curve.getTangentAt(progressRef.current);
        const bob = Math.abs(Math.sin(t * 7)) * 0.12;
        group.position.set(point.x, point.y + bob, point.z);
        group.rotation.y = Math.atan2(tangent.x, tangent.z);

        if (Math.floor(t * 18) !== Math.floor((t - delta) * 18)) {
          const idx = sparkleCursor.current % SPARKLE_COUNT;
          sparklePositions.current[idx] = {
            x: point.x,
            y: 0.25 + (idx % 3) * 0.12,
            z: point.z,
            life: 1,
          };
          sparkleCursor.current += 1;
        }
      } else {
        group.position.y = Math.sin(t * 3) * 0.04;
      }

      if (rightArmRef.current) {
        rightArmRef.current.rotation.z = pausedAndWaving
          ? -2.3 + Math.sin(t * 10) * 0.45
          : -0.4 + Math.sin(t * 7) * 0.3;
      }
    } else {
      // Cinematic Intro & Story Mode
      let santaState: SantaState = 'waving';
      if (phase === 'ARRIVE' || phase === 'LAND') santaState = 'sitting';
      else if (phase === 'STEP_DOWN') santaState = elapsed < 5.75 ? 'hopping' : 'walking';
      else if (phase === 'POUR') santaState = 'pouring';
      else if (phase === 'IDLE' && scrollProgress > 0.06 && scrollProgress < 0.28) {
        santaState = 'walking';
      }

      group.visible = santaState !== 'sitting';

      if (santaState === 'hopping') {
        const u = THREE.MathUtils.clamp((elapsed - PHASE_TIMINGS.LAND_END) / 0.75, 0, 1);
        const arcY = Math.sin(u * Math.PI) * 0.75;
        group.position.set(THREE.MathUtils.lerp(0.1, 1.35, u), 0.35 * (1 - u) + arcY, 0.2 * u);
        group.rotation.y = 0.2;
      } else if (santaState === 'walking' && phase === 'STEP_DOWN') {
        const u = THREE.MathUtils.clamp((elapsed - 5.75) / 0.75, 0, 1);
        group.position.set(
          THREE.MathUtils.lerp(1.35, -0.55, u),
          Math.abs(Math.sin(t * 10)) * 0.08,
          THREE.MathUtils.lerp(0.2, -1.55, u),
        );
        group.rotation.y = THREE.MathUtils.lerp(0.2, -0.7, u);
      } else if (santaState === 'pouring') {
        group.position.set(-0.55, Math.sin(t * 5) * 0.03, -1.55);
        group.rotation.y = -0.35;
      } else if (santaState === 'walking' && phase === 'IDLE') {
        // Tradition station: walk toward cottage porch to place a gift
        const porchProgress = THREE.MathUtils.clamp((scrollProgress - 0.08) / 0.12, 0, 1);
        group.position.set(
          THREE.MathUtils.lerp(-1.4, -6.1, porchProgress),
          Math.abs(Math.sin(t * 6)) * (porchProgress < 0.95 ? 0.07 : 0.01),
          THREE.MathUtils.lerp(-1.2, -4.3, porchProgress),
        );
        group.rotation.y = -0.8;
      } else if (phase === 'TITLE' || phase === 'IDLE') {
        group.position.set(1.55, Math.sin(t * 2.5) * 0.03, 0.45);
        group.rotation.y = 0.25;
      }

      if (rightArmRef.current) {
        rightArmRef.current.rotation.z =
          santaState === 'waving'
            ? -2.35 + Math.sin(t * 9) * 0.42
            : santaState === 'pouring'
              ? -1.6 + Math.sin(t * 8) * 0.2
              : -0.45 + Math.sin(t * 7) * 0.25;
      }

      if (sackRef.current) {
        if (santaState === 'pouring') {
          sackRef.current.position.set(0.25, 1.38, 0.25);
          sackRef.current.rotation.set(2.55 + Math.sin(t * 10) * 0.16, 0, 0.35);
        } else {
          sackRef.current.position.set(0, 0.78, -0.45);
          sackRef.current.rotation.set(0.2, 0, 0);
        }
      }
    }

    if (sparklesRef.current) {
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        const sp = sparklePositions.current[i]!;
        sp.life = Math.max(0, sp.life - delta * 0.9);
        dummy.position.set(sp.x, sp.y + (1 - sp.life) * 0.4, sp.z);
        dummy.scale.setScalar(mode === 'village' ? sp.life * 0.08 : 0);
        dummy.updateMatrix();
        sparklesRef.current.setMatrixAt(i, dummy.matrix);
      }
      sparklesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={santaRef}>
        <mesh position={[-0.16, 0.15, 0]}>
          <boxGeometry args={[0.18, 0.3, 0.24]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[0.16, 0.15, 0]}>
          <boxGeometry args={[0.18, 0.3, 0.24]} />
          <meshStandardMaterial color="#111827" />
        </mesh>

        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.32, 0.42, 0.85, 10]} />
          <meshStandardMaterial color="#B3202A" roughness={0.65} />
        </mesh>

        <mesh position={[0, 0.32, 0]}>
          <cylinderGeometry args={[0.43, 0.44, 0.1, 10]} />
          <meshStandardMaterial color="#F8FAFC" />
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <cylinderGeometry args={[0.37, 0.37, 0.09, 10]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[0, 0.62, 0.36]}>
          <boxGeometry args={[0.16, 0.13, 0.05]} />
          <meshStandardMaterial
            color="#F5C542"
            emissive="#F5C542"
            emissiveIntensity={0.4}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>

        <mesh position={[0, 1.32, 0]}>
          <sphereGeometry args={[0.26, 12, 12]} />
          <meshStandardMaterial color="#fbd3b6" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.18, 0.15]}>
          <coneGeometry args={[0.22, 0.34, 8]} />
          <meshStandardMaterial color="#F8FAFC" />
        </mesh>
        <mesh position={[0, 1.48, 0]}>
          <cylinderGeometry args={[0.27, 0.27, 0.09, 10]} />
          <meshStandardMaterial color="#F8FAFC" />
        </mesh>
        <mesh position={[0, 1.72, -0.04]} rotation={[-0.25, 0, 0]}>
          <coneGeometry args={[0.24, 0.48, 10]} />
          <meshStandardMaterial color="#B3202A" />
        </mesh>
        <mesh position={[0, 1.93, -0.1]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshStandardMaterial color="#F8FAFC" />
        </mesh>

        {/* Left Arm holding a mini gift */}
        <group position={[-0.4, 0.92, 0.12]} rotation={[0.4, 0, 0.4]}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.42, 8]} />
            <meshStandardMaterial color="#B3202A" />
          </mesh>
          <mesh position={[-0.05, -0.35, 0.25]}>
            <boxGeometry args={[0.3, 0.24, 0.3]} />
            <meshStandardMaterial color="#0F5132" />
          </mesh>
          <mesh position={[-0.04, -0.14, 0.26]} rotation={[0, 0.4, 0]}>
            <boxGeometry args={[0.22, 0.18, 0.22]} />
            <meshStandardMaterial color="#F5C542" />
          </mesh>
        </group>

        {/* Right Arm (waves / tips sack) */}
        <group ref={rightArmRef} position={[0.4, 0.96, 0]}>
          <mesh position={[0.14, -0.12, 0]} rotation={[0, 0, 0.5]}>
            <cylinderGeometry args={[0.08, 0.08, 0.42, 8]} />
            <meshStandardMaterial color="#B3202A" />
          </mesh>
          <mesh position={[0.28, -0.26, 0]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshStandardMaterial color="#F8FAFC" />
          </mesh>
        </group>

        {/* Big Gift Sack */}
        <group ref={sackRef} position={[0, 0.78, -0.45]} rotation={[0.2, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.4, 10, 10]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 0.18, 8]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </mesh>
        </group>
      </group>

      <instancedMesh
        ref={sparklesRef}
        args={[undefined, undefined, SPARKLE_COUNT]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#F5C542"
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </instancedMesh>
    </>
  );
}
