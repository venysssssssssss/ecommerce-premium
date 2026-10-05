'use client';

import { Component, useEffect, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Rig } from './rig';
import { HeroScene } from './hero-scene';
import { SaleScene } from './sale-scene';
import { StoresScene } from './stores-scene';
import { RoomScene } from './room-scene';
import { InsightScene } from './insight-scene';
import { LoopScene } from './loop-scene';
import { ScaleScene } from './scale-scene';
import { FinalScene } from './final-scene';
import { CAPTURES } from './scenes';
import { useWebGLCap } from './use-webgl-cap';

// preload das capturas reais (mesma origem)
Object.values(CAPTURES).forEach((u) => useTexture.preload(u));

/** Sem WebGL (ou falha de contexto) → página segue íntegra só com DOM/CSS. */
class GlBoundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  render() {
    return this.state.err ? null : this.props.children;
  }
}

function useMedia(q: string) {
  const [v, setV] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    setV(mq.matches);
    const fn = (e: MediaQueryListEvent) => setV(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [q]);
  return v;
}

/**
 * Canvas persistente da experiência espacial. Decorativo: toda a
 * comunicação do produto vive no DOM (aria-hidden aqui).
 * prefers-reduced-motion → não monta WebGL (a página fica estática e íntegra).
 */
export default function Experience() {
  const cap = useWebGLCap();
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const lite = useMedia('(max-width: 767px)');
  if (!cap || reduced) return null;
  return (
    <GlBoundary>
      <Canvas
        aria-hidden="true"
        dpr={[1, 1.5]}
        camera={{ fov: 40, position: [0, 0.15, 8.2], near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
      >
        <ambientLight intensity={1.15} />
        <directionalLight position={[4, 7, 6]} intensity={1.15} />
        <Rig />
        <HeroScene lite={lite} />
        <SaleScene />
        <StoresScene lite={lite} />
        <RoomScene />
        <InsightScene />
        <LoopScene />
        <ScaleScene />
        <FinalScene />
      </Canvas>
    </GlBoundary>
  );
}
