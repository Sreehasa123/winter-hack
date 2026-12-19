import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { PHASE_TIMINGS, type IntroPhase } from '../hooks/useIntroTimeline';

interface StoryCameraProps {
  phase: IntroPhase;
  elapsed: number;
  scrollProgress: number;
  isCompact: boolean;
}

export function StoryCamera({ phase, elapsed, scrollProgress, isCompact }: StoryCameraProps) {
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);

  const cameraPath = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        isCompact
          ? [
              new THREE.Vector3(0, 3.8, 14.5), // 0: Hero
              new THREE.Vector3(-2.6, 2.8, 4.2), // 1: Tradition
              new THREE.Vector3(3.6, 3.1, 6.8), // 2: How it works
              new THREE.Vector3(0.2, 3.2, 10.2), // 3: Smart Draw Demo
              new THREE.Vector3(-3.2, 2.8, 7.8), // 4: Privacy
              new THREE.Vector3(0, 5.2, 14.0), // 5: Features & Trust
              new THREE.Vector3(0, 2.8, 11.4), // 6: Final CTA
            ]
          : [
              new THREE.Vector3(0, 3.8, 12.2), // 0: Hero
              new THREE.Vector3(-4.0, 2.5, 0.5), // 1: Tradition (cottage porch)
              new THREE.Vector3(6.8, 2.9, 4.8), // 2: How it works
              new THREE.Vector3(0.4, 3.1, 9.2), // 3: Smart Draw Demo
              new THREE.Vector3(-5.8, 2.6, 6.2), // 4: Privacy / Locked Swap
              new THREE.Vector3(0, 5.4, 13.5), // 5: Features & Trust
              new THREE.Vector3(0, 2.6, 10.2), // 6: Final CTA Night Sky
            ],
      ),
    [isCompact],
  );

  const lookPath = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.1, -0.5),
        new THREE.Vector3(-7.0, 1.1, -5.2),
        new THREE.Vector3(6.4, 1.1, -0.4),
        new THREE.Vector3(0, 1.1, 4.2),
        new THREE.Vector3(-5.4, 1.1, 2.4),
        new THREE.Vector3(0, 1.0, 0),
        new THREE.Vector3(0, 2.8, -4.5),
      ]),
    [],
  );

  useFrame(({ camera, clock }) => {
    const t = clock.getElapsedTime();

    if (phase === 'ARRIVE') {
      const u = THREE.MathUtils.clamp(elapsed / PHASE_TIMINGS.ARRIVE_END, 0, 1);
      targetPos.set(THREE.MathUtils.lerp(-5.5, 0.8, u), THREE.MathUtils.lerp(4.8, 3.1, u), 10.8);
      targetLook.set(
        THREE.MathUtils.lerp(-8, 0, u),
        THREE.MathUtils.lerp(4.5, 0.8, u),
        -2 * (1 - u),
      );
    } else if (phase === 'LAND') {
      const shakeDecay = Math.max(0, 1 - (elapsed - PHASE_TIMINGS.ARRIVE_END) / 0.8);
      const shakeX = Math.sin(t * 42) * 0.16 * shakeDecay;
      const shakeY = Math.cos(t * 37) * 0.12 * shakeDecay;
      targetPos.set(0.8 + shakeX, 3.0 + shakeY, 10.4);
      targetLook.set(0, 0.8, 0);
    } else if (phase === 'STEP_DOWN' || phase === 'POUR') {
      targetPos.set(0.5, 2.8, 8.8);
      targetLook.set(-0.2, 0.9, -0.8);
    } else if (phase === 'TITLE') {
      const u = THREE.MathUtils.clamp(
        (elapsed - PHASE_TIMINGS.POUR_END) / (PHASE_TIMINGS.TITLE_END - PHASE_TIMINGS.POUR_END),
        0,
        1,
      );
      targetPos.set(
        THREE.MathUtils.lerp(0.5, 0, u),
        THREE.MathUtils.lerp(2.8, 3.8, u),
        THREE.MathUtils.lerp(8.8, isCompact ? 14.5 : 12.2, u),
      );
      targetLook.set(0, THREE.MathUtils.lerp(0.9, 1.1, u), THREE.MathUtils.lerp(-0.8, -0.5, u));
    } else {
      // Scroll-driven story path
      const clamped = THREE.MathUtils.clamp(scrollProgress, 0, 1);
      cameraPath.getPointAt(clamped, targetPos);
      lookPath.getPointAt(clamped, targetLook);
    }

    camera.position.lerp(targetPos, 0.08);
    camera.lookAt(targetLook);
  });

  return null;
}
