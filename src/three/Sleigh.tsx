import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PHASE_TIMINGS, type IntroPhase } from '../hooks/useIntroTimeline';
import { Reindeer } from './Reindeer';

interface SleighProps {
  /** Backward-compatible prop for Village Scene.tsx */
  active?: boolean;
  /** Cinematic intro mode */
  mode?: 'village' | 'intro';
  phase?: IntroPhase;
  elapsed?: number;
  teamCount?: number;
}

export function Sleigh({
  active = false,
  mode = 'village',
  phase = 'IDLE',
  elapsed = PHASE_TIMINGS.TITLE_END,
  teamCount = 7,
}: SleighProps) {
  const sleighRef = useRef<THREE.Group>(null);

  const arrivalCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-25, 14, -14),
        new THREE.Vector3(-12, 7.5, -6),
        new THREE.Vector3(-4.5, 3.0, -1.6),
        new THREE.Vector3(0, 0.45, 0),
      ]),
    [],
  );

  // V-shaped reindeer team positions in front of the sleigh (7 on desktop, 4 on mobile)
  const reindeerPositions = useMemo<[number, number, number][]>(() => {
    const flankCount = Math.max(2, teamCount - 1);
    const pairs = Math.floor(flankCount / 2);
    const list: [number, number, number][] = [];
    for (let row = 0; row < pairs; row++) {
      const z = 2.0 + row * 1.45;
      const spread = 0.65 - row * 0.08;
      list.push([-spread, 0, z]);
      list.push([spread, 0, z]);
    }
    if (flankCount % 2 === 1) {
      list.push([-0.32, 0, 2.0 + pairs * 1.45]);
    }
    // Lead red-nosed reindeer at the front point of the V
    list.push([0, 0, 2.0 + (pairs + (flankCount % 2)) * 1.45]);
    return list;
  }, [teamCount]);

  useFrame(({ clock }) => {
    const g = sleighRef.current;
    if (!g) return;

    if (mode === 'village') {
      if (!active) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const t = clock.getElapsedTime();
      const angle = t * 2.2;
      g.position.set(Math.cos(angle) * 7.5, 4.2 + Math.sin(t * 4) * 0.45, Math.sin(angle) * 5.2);
      g.rotation.y = -angle + Math.PI;
      return;
    }

    g.visible = true;
    const t = clock.getElapsedTime();

    if (phase === 'ARRIVE') {
      const u = THREE.MathUtils.clamp(elapsed / PHASE_TIMINGS.ARRIVE_END, 0, 1);
      const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const pos = arrivalCurve.getPointAt(eased * 0.88);
      const tangent = arrivalCurve.getTangentAt(eased * 0.88);
      g.position.copy(pos);
      g.rotation.y = Math.atan2(tangent.x, tangent.z);
      g.rotation.z = Math.sin(t * 3.5) * 0.09;
      g.rotation.x = -0.14 * (1 - eased);
    } else if (phase === 'LAND') {
      const u = THREE.MathUtils.clamp(
        (elapsed - PHASE_TIMINGS.ARRIVE_END) / (PHASE_TIMINGS.LAND_END - PHASE_TIMINGS.ARRIVE_END),
        0,
        1,
      );
      const pos = arrivalCurve.getPointAt(0.88 + u * 0.12);
      g.position.set(pos.x, THREE.MathUtils.lerp(pos.y, 0.24, u), pos.z);
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, 0.25, 0.1);
      g.rotation.z = Math.sin(t * 8) * 0.04 * (1 - u);
      g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, 0, 0.15);
    } else {
      g.position.set(0, 0.24, 0);
      g.rotation.set(0, 0.25, 0);
    }
  });

  const isGalloping =
    mode === 'intro' && (phase === 'ARRIVE' || (phase === 'LAND' && elapsed < 4.2));
  const showSeatedSanta = mode === 'intro' && (phase === 'ARRIVE' || phase === 'LAND');

  return (
    <group ref={sleighRef} visible={mode === 'intro'}>
      {/* Sleigh Carriage */}
      <mesh position={[0, 0.36, 0]}>
        <boxGeometry args={[1.45, 0.56, 1.9]} />
        <meshStandardMaterial color="#B3202A" roughness={0.38} metalness={0.2} />
      </mesh>
      {/* Backrest & Gold Trim */}
      <mesh position={[0, 0.72, -0.78]}>
        <boxGeometry args={[1.45, 0.42, 0.22]} />
        <meshStandardMaterial color="#87161E" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.65, 0]}>
        <boxGeometry args={[1.5, 0.08, 1.94]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#F5C542"
          emissiveIntensity={0.35}
          metalness={0.8}
        />
      </mesh>

      {/* Gold Runners */}
      <mesh position={[0.64, -0.05, 0.1]}>
        <boxGeometry args={[0.09, 0.1, 2.3]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#F5C542"
          emissiveIntensity={0.65}
          metalness={0.8}
        />
      </mesh>
      <mesh position={[-0.64, -0.05, 0.1]}>
        <boxGeometry args={[0.09, 0.1, 2.3]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#F5C542"
          emissiveIntensity={0.65}
          metalness={0.8}
        />
      </mesh>

      {/* Big Sack in Carriage before Santa picks it up */}
      {(mode === 'village' || phase === 'ARRIVE' || phase === 'LAND') && (
        <mesh position={[0, 0.75, -0.35]}>
          <sphereGeometry args={[0.45, 10, 10]} />
          <meshStandardMaterial color="#7c2d12" roughness={0.9} />
        </mesh>
      )}

      {/* Seated Santa riding in the sleigh during arrival & landing */}
      {showSeatedSanta && (
        <group position={[0, 0.66, 0.22]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.26, 0.34, 0.6, 10]} />
            <meshStandardMaterial color="#B3202A" />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshStandardMaterial color="#fbd3b6" />
          </mesh>
          <mesh position={[0, 0.96, -0.03]} rotation={[-0.2, 0, 0]}>
            <coneGeometry args={[0.2, 0.4, 8]} />
            <meshStandardMaterial color="#B3202A" />
          </mesh>
        </group>
      )}

      {/* V-shaped Reindeer Team (rendered in intro mode) */}
      {mode === 'intro' && (
        <>
          <mesh position={[-0.3, 0.52, 2.8]}>
            <boxGeometry args={[0.03, 0.03, 4.4]} />
            <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.7} />
          </mesh>
          <mesh position={[0.3, 0.52, 2.8]}>
            <boxGeometry args={[0.03, 0.03, 4.4]} />
            <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.7} />
          </mesh>

          {reindeerPositions.map((pos, idx) => (
            <Reindeer
              key={idx}
              position={pos}
              isLead={idx === reindeerPositions.length - 1}
              galloping={isGalloping}
              phaseOffset={idx * 0.45}
            />
          ))}
        </>
      )}
    </group>
  );
}
