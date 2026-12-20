import { Html, Stars } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { Gift, Sparkles as SparklesIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { MysteryRevealedSanta } from '../../amplify/functions/shared/types';
import { Snow } from './Snow';
import { Sparkles } from './Sparkles';

interface MysteryRevealSceneProps {
  revealAuthorized: boolean;
  revealPlaying: boolean;
  revealedSanta?: MysteryRevealedSanta;
  liteMode: boolean;
  reducedMotion: boolean;
  onRevealComplete: () => void;
}

function MysteryGiftStage({
  revealPlaying,
  revealedSanta,
  onOpened,
}: {
  revealPlaying: boolean;
  revealedSanta?: MysteryRevealedSanta;
  onOpened: () => void;
}) {
  const boxGroupRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const rayRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const revealElapsedRef = useRef(0);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!revealPlaying) {
      revealElapsedRef.current = 0;
      setOpened(false);
    }
  }, [revealPlaying]);

  useFrame(({ clock, camera }, delta) => {
    const t = clock.getElapsedTime();
    const box = boxGroupRef.current;

    if (!revealPlaying) {
      // Idle mysterious floating + subtle shake
      if (box) {
        box.position.y = 0.72 + Math.sin(t * 2.1) * 0.16;
        box.rotation.y = Math.sin(t * 0.65) * 0.35;
        box.rotation.z = Math.sin(t * 7.5) * 0.03;
      }
      if (lidRef.current) {
        lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, 0.64, 0.12);
        lidRef.current.position.z = THREE.MathUtils.lerp(lidRef.current.position.z, 0, 0.12);
        lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, 0, 0.12);
      }
      if (haloRef.current) {
        haloRef.current.rotation.z = t * 0.5;
        const pulse = 1 + Math.sin(t * 2.8) * 0.08;
        haloRef.current.scale.setScalar(pulse);
      }
      camera.position.lerp(new THREE.Vector3(0, 1.9, 5.8), 0.06);
      camera.lookAt(0, 0.85, 0);
      return;
    }

    // Dramatic reveal timeline
    revealElapsedRef.current += delta;
    const rt = revealElapsedRef.current;

    if (box) {
      if (rt < 1.8) {
        // Intense magical shake & float before opening
        const shakeStrength = 0.05 + (rt / 1.8) * 0.1;
        box.position.y = 0.78 + Math.sin(rt * 4) * 0.12 + (rt / 1.8) * 0.18;
        box.rotation.z = Math.sin(rt * 26) * shakeStrength;
        box.rotation.y = rt * 1.4;
      } else {
        box.position.y = THREE.MathUtils.lerp(box.position.y, 0.7, 0.08);
        box.rotation.z = THREE.MathUtils.lerp(box.rotation.z, 0, 0.12);
        box.rotation.y = THREE.MathUtils.lerp(box.rotation.y, 0, 0.08);
      }
    }

    const dolly = THREE.MathUtils.clamp((rt - 0.5) / 1.6, 0, 1);
    camera.position.lerp(new THREE.Vector3(0, 1.9 - dolly * 0.25, 5.8 - dolly * 1.9), 0.08);
    camera.lookAt(0, 0.9, 0);

    if (rt >= 1.85 && !opened) {
      setOpened(true);
      onOpened();
    }

    if (lidRef.current && opened) {
      lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, 1.85, 0.06);
      lidRef.current.position.z = THREE.MathUtils.lerp(lidRef.current.position.z, -0.95, 0.05);
      lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, -1.05, 0.06);
    }

    if (rayRef.current) {
      rayRef.current.visible = opened;
      if (opened) {
        rayRef.current.rotation.y += delta * 1.25;
      }
    }
  });

  const ribbonColor = revealedSanta?.ribbonColor ?? '#B3202A';

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 7, 5]} intensity={1.1} color="#fde68a" />
      <pointLight
        position={[0, 1.6, 0.8]}
        intensity={opened ? 5.2 : revealPlaying ? 3.2 : 1.9}
        color="#F5C542"
      />
      <pointLight position={[-2.5, 1.2, -1.5]} intensity={1.2} color="#B3202A" />
      <Stars radius={45} depth={30} count={1100} factor={3.2} fade />
      <Snow intensity={0.75} />
      <Sparkles center={[0, 0.85, 0]} spread={revealPlaying ? 3.6 : 2.3} active />

      {/* Snowy midnight stage */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <circleGeometry args={[12, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>

      {/* Glowing Magic Ring */}
      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[1.2, 1.5, 48]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#F5C542"
          emissiveIntensity={revealPlaying ? 2.4 : 1.1}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Glowing Mystery Gift Box */}
      <group ref={boxGroupRef} position={[0, 0.72, 0]}>
        <mesh>
          <boxGeometry args={[1.45, 1.18, 1.45]} />
          <meshStandardMaterial
            color="#111c3a"
            emissive="#1e3a8a"
            emissiveIntensity={0.28}
            roughness={0.28}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[1.48, 1.2, 0.28]} />
          <meshStandardMaterial
            color={ribbonColor}
            emissive={ribbonColor}
            emissiveIntensity={0.45}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[0.28, 1.2, 1.48]} />
          <meshStandardMaterial
            color={ribbonColor}
            emissive={ribbonColor}
            emissiveIntensity={0.45}
          />
        </mesh>

        {/* Slowly Opening Lid */}
        <group ref={lidRef} position={[0, 0.64, 0]}>
          <mesh>
            <boxGeometry args={[1.58, 0.24, 1.58]} />
            <meshStandardMaterial color="#172554" roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <torusKnotGeometry args={[0.2, 0.065, 28, 8]} />
            <meshStandardMaterial color="#F5C542" emissive="#F5C542" emissiveIntensity={1.4} />
          </mesh>
        </group>

        {/* Golden Light Rays */}
        <mesh ref={rayRef} position={[0, 1.45, 0]} visible={false}>
          <coneGeometry args={[1.35, 3.0, 20, 1, true]} />
          <meshBasicMaterial color="#F5C542" transparent opacity={0.32} side={THREE.DoubleSide} />
        </mesh>

        {!revealPlaying && (
          <Html position={[0, 1.45, 0]} center>
            <div className="pointer-events-none rounded-full border border-amber-300/60 bg-[#0B132B]/90 px-3.5 py-1 text-xs font-bold tracking-widest text-[#F5C542] shadow-lg backdrop-blur">
              ? MYSTERY SANTA ?
            </div>
          </Html>
        )}

        {opened && revealedSanta && (
          <Html position={[0, 1.65, 0]} center>
            <div className="w-64 animate-bounce rounded-2xl border border-amber-300/70 bg-[#0B132B]/95 px-5 py-4 text-center shadow-2xl backdrop-blur">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                Your Secret Santa Is...
              </div>
              <div className="mt-2 flex items-center justify-center gap-2.5">
                {revealedSanta.avatarUrl ? (
                  <img
                    src={revealedSanta.avatarUrl}
                    alt={revealedSanta.displayName}
                    className="h-9 w-9 rounded-full border-2 border-[#F5C542] object-cover"
                  />
                ) : (
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#F5C542] text-sm font-bold text-white"
                    style={{ backgroundColor: revealedSanta.ribbonColor }}
                  >
                    {revealedSanta.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="text-left">
                  <div className="font-display text-xl font-bold leading-tight text-white">
                    {revealedSanta.displayName}
                  </div>
                  <div className="text-xs text-emerald-300">{revealedSanta.city}</div>
                </div>
              </div>
            </div>
          </Html>
        )}
      </group>

      <EffectComposer>
        <Bloom intensity={0.75} luminanceThreshold={0.75} mipmapBlur />
      </EffectComposer>
    </>
  );
}

export function MysteryRevealScene({
  revealAuthorized,
  revealPlaying,
  revealedSanta,
  liteMode,
  reducedMotion,
  onRevealComplete,
}: MysteryRevealSceneProps) {
  const firedRef = useRef(false);

  useEffect(() => {
    if (!revealPlaying) {
      firedRef.current = false;
      return;
    }
    if ((liteMode || reducedMotion) && !firedRef.current) {
      firedRef.current = true;
      onRevealComplete();
    }
  }, [liteMode, onRevealComplete, reducedMotion, revealPlaying]);

  if (liteMode || reducedMotion) {
    return (
      <div className="relative flex h-72 w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-amber-300/40 bg-gradient-to-b from-[#070D1F] via-[#0B132B] to-[#162040] p-6 text-center">
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/60 bg-[#B3202A]/90 shadow-lg shadow-amber-500/20">
          {revealPlaying && revealedSanta ? (
            <SparklesIcon className="h-8 w-8 text-[#F5C542]" />
          ) : (
            <Gift className="h-8 w-8 text-[#F5C542]" />
          )}
        </div>
        {revealPlaying && revealedSanta ? (
          <>
            <div className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              Your Secret Santa Is...
            </div>
            <div className="mt-1 font-display text-3xl font-bold text-white">
              {revealedSanta.displayName}
            </div>
            <div className="text-sm text-emerald-300">{revealedSanta.city}</div>
          </>
        ) : (
          <>
            <div className="font-display text-xl font-bold text-white">
              {revealAuthorized ? 'Mystery Box Ready to Open!' : 'Sealed Mystery Gift Box'}
            </div>
            <p className="mt-1 max-w-md text-xs text-slate-300">
              {revealAuthorized
                ? 'Your Secret Santa identity is authorized for reveal.'
                : 'Gather clues and use your 3 guesses to unlock the identity inside.'}
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-amber-300/35 bg-[#070D1F] shadow-2xl sm:h-96">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 1.9, 5.8], fov: 45 }}>
        <color attach="background" args={['#070D1F']} />
        <MysteryGiftStage
          revealPlaying={revealPlaying}
          revealedSanta={revealedSanta}
          onOpened={() => {
            if (!firedRef.current) {
              firedRef.current = true;
              onRevealComplete();
            }
          }}
        />
      </Canvas>
    </div>
  );
}
