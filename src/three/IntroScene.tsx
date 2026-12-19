import { Stars } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { IntroPhase } from '../hooks/useIntroTimeline';
import { GiftPour } from './GiftPour';
import { Santa } from './Santa';
import { Sleigh } from './Sleigh';
import { Snow } from './Snow';
import { SnowPuff } from './SnowPuff';
import { Sparkles } from './Sparkles';
import { StoryCamera } from './StoryCamera';
import { Village } from './Village';

interface IntroSceneProps {
  phase: IntroPhase;
  elapsed: number;
  scrollProgress: number;
  snowIntensity: number;
  timeOfDay: 'dusk' | 'day';
  isCompact: boolean;
  smartDrawShuffling: boolean;
  blockedDemoPair: [string, string] | null;
}

const DEMO_NAMES = ['Alex', 'Priya', 'Liam', 'Maya', 'Sam'];
const DEMO_COLORS = ['#B3202A', '#0F5132', '#F5C542', '#1D4ED8', '#9333EA'];

function StoryStations3D({
  scrollProgress,
  smartDrawShuffling,
  blockedDemoPair,
}: {
  scrollProgress: number;
  smartDrawShuffling: boolean;
  blockedDemoPair: [string, string] | null;
}) {
  const stepBoxesRef = useRef<THREE.Group>(null);
  const vortexRef = useRef<THREE.Group>(null);
  const privacySwapRef = useRef<THREE.Group>(null);
  const shootingStarRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (stepBoxesRef.current) {
      stepBoxesRef.current.children.forEach((child, idx) => {
        child.position.y = 0.65 + Math.sin(t * 2.2 + idx * 0.9) * 0.12;
        child.rotation.y = t * 0.7 + idx;
      });
    }

    if (vortexRef.current) {
      vortexRef.current.children.forEach((child, idx) => {
        const baseAngle = (idx / 5) * Math.PI * 2;
        const angle = smartDrawShuffling ? baseAngle + t * 4.5 : baseAngle + t * 0.35;
        const radius = smartDrawShuffling ? 1.1 + Math.sin(t * 6 + idx) * 0.25 : 1.75;
        child.position.set(
          Math.cos(angle) * radius,
          0.95 + Math.sin(t * 2.5 + idx) * 0.18,
          Math.sin(angle) * radius,
        );
        child.rotation.y = smartDrawShuffling ? t * 6 : Math.sin(t + idx) * 0.3;
      });
    }

    if (privacySwapRef.current) {
      const swapper = privacySwapRef.current.children[0];
      if (swapper) {
        const cycle = (Math.sin(t * 1.4) + 1) * 0.5;
        swapper.position.x = THREE.MathUtils.lerp(-0.9, 0.9, cycle);
        swapper.position.y = 0.7 + Math.sin(cycle * Math.PI) * 0.5;
      }
    }

    if (shootingStarRef.current) {
      const active = scrollProgress > 0.78;
      shootingStarRef.current.visible = active;
      if (active) {
        const cycle = (t * 0.45) % 1;
        shootingStarRef.current.position.set(
          THREE.MathUtils.lerp(-18, 18, cycle),
          THREE.MathUtils.lerp(13, 6, cycle),
          -20,
        );
      }
    }
  });

  return (
    <>
      <group ref={stepBoxesRef} position={[6.4, 0, -0.4]}>
        {['#B3202A', '#0F5132', '#F5C542', '#1D4ED8'].map((color, idx) => (
          <group key={color} position={[(idx - 1.5) * 1.15, 0.65, 0]}>
            <mesh>
              <boxGeometry args={[0.55, 0.5, 0.55]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh>
              <boxGeometry args={[0.58, 0.52, 0.14]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
            </mesh>
          </group>
        ))}
      </group>

      <group ref={vortexRef} position={[0, 0, 4.2]}>
        {DEMO_NAMES.map((name, idx) => {
          const isBlocked = blockedDemoPair?.includes(name);
          const color = DEMO_COLORS[idx]!;
          return (
            <group key={name}>
              <mesh>
                <boxGeometry args={[0.52, 0.48, 0.52]} />
                <meshStandardMaterial color={isBlocked ? '#fecdd3' : '#f8fafc'} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.55, 0.5, 0.14]} />
                <meshStandardMaterial
                  color={isBlocked ? '#B3202A' : color}
                  emissive={isBlocked ? '#B3202A' : color}
                  emissiveIntensity={isBlocked ? 0.8 : 0.25}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      <group ref={privacySwapRef} position={[-5.4, 0, 2.4]}>
        <mesh position={[-0.9, 0.7, 0]}>
          <boxGeometry args={[0.62, 0.58, 0.62]} />
          <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={0.45} />
        </mesh>
        {[-1.4, 0, 1.4].map((x, idx) => (
          <mesh key={idx} position={[x, 0.55, -0.9]}>
            <boxGeometry args={[0.48, 0.48, 0.48]} />
            <meshStandardMaterial color="#0F5132" />
          </mesh>
        ))}
        <mesh position={[0, 1.35, 0]} rotation={[0, 0.3, 0]}>
          <torusGeometry args={[0.42, 0.07, 10, 24]} />
          <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={1.6} />
        </mesh>
      </group>

      <mesh ref={shootingStarRef} visible={false} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[2.2, 0.08, 0.08]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#fffbeb"
          emissiveIntensity={3.5}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

export default function IntroScene({
  phase,
  elapsed,
  scrollProgress,
  snowIntensity,
  timeOfDay,
  isCompact,
  smartDrawShuffling,
  blockedDemoPair,
}: IntroSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tabVisible, setTabVisible] = useState(true);
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        setOnScreen(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const reindeerNostrils = useMemo<[number, number, number][]>(
    () => [
      [-0.6, 0.9, 2.7],
      [0.6, 0.9, 2.7],
      [0, 0.9, 6.9],
    ],
    [],
  );

  const effectiveNight = timeOfDay === 'dusk' || scrollProgress > 0.72;
  const skyColor = effectiveNight ? '#0B1B3A' : '#3b6ea5';
  const fogColor = effectiveNight ? '#11224d' : '#6b9ac4';

  return (
    <div ref={containerRef} className="fixed inset-0 -z-10" aria-hidden="true">
      <Canvas
        dpr={[1, 2]}
        frameloop={tabVisible && onScreen ? 'always' : 'never'}
        camera={{ position: [0, 3.8, 12.2], fov: 46 }}
      >
        <color attach="background" args={[skyColor]} />
        <fog attach="fog" args={[fogColor, 14, 34]} />

        <ambientLight intensity={effectiveNight ? 0.5 : 1.05} />
        <directionalLight
          position={[8, 12, 6]}
          intensity={effectiveNight ? 0.85 : 1.35}
          color={effectiveNight ? '#fde68a' : '#fffbeb'}
        />
        <pointLight position={[0, 3.5, 0]} intensity={1.3} color="#F5C542" />

        {effectiveNight && (
          <Stars radius={48} depth={26} count={1600} factor={3.4} saturation={0.25} fade />
        )}

        <Village timeOfDay={effectiveNight ? 'dusk' : 'day'} />
        <Snow intensity={snowIntensity} />

        <Sleigh mode="intro" phase={phase} elapsed={elapsed} teamCount={isCompact ? 4 : 7} />

        <Santa mode="intro" phase={phase} elapsed={elapsed} scrollProgress={scrollProgress} />

        <GiftPour phase={phase} elapsed={elapsed} isCompact={isCompact} />

        <SnowPuff
          landingTriggered={phase === 'LAND'}
          reindeerSettled={phase !== 'ARRIVE' && phase !== 'LAND'}
          reindeerNostrils={reindeerNostrils}
        />

        <Sparkles
          center={[0, 0.2, -1.2]}
          spread={3.1}
          active={phase === 'ARRIVE' || phase === 'POUR' || phase === 'TITLE' || phase === 'IDLE'}
        />

        <StoryStations3D
          scrollProgress={scrollProgress}
          smartDrawShuffling={smartDrawShuffling}
          blockedDemoPair={blockedDemoPair}
        />

        <StoryCamera
          phase={phase}
          elapsed={elapsed}
          scrollProgress={scrollProgress}
          isCompact={isCompact}
        />

        <EffectComposer>
          <Bloom intensity={0.6} luminanceThreshold={0.82} mipmapBlur />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
