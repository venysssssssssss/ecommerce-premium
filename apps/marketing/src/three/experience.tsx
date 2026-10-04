'use client';

import { Component, useEffect, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Rig } from './rig';
import { HeroScene } from './hero-scene';
import { FlowScene } from './flow-scene';
import { ControlScene } from './control-scene';
import { InsightScene } from './insight-scene';
import { StoresScene } from './stores-scene';
import { FinalScene } from './final-scene';
import { CAPTURES } from './scenes';

// preload das 5 capturas reais (mesma origem)
Object.values(CAPTURES).forEach((u) => useTexture.preload(u));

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

/**
 * Canvas persistente da experiência espacial. Decorativo: toda a
 * comunicação do produto vive no DOM (aria-hidden aqui).
 * prefers-reduced-motion → não monta WebGL (a página fica estática e íntegra).
 */
function useWebGL() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    try {
      setOk(!!document.createElement('canvas').getContext('webgl2'));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

export default function Experience() {
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const lite = useMedia('(max-width: 767px)');
  const gl = useWebGL();
  if (reduced || !gl) return null;
  return (
    <GlBoundary>
      <Canvas
        aria-hidden="true"
        dpr={[1, 1.5]}
        camera={{ fov: 40, position: [0, 0.1, 8.4], near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
      >
        <ambientLight intensity={1.15} />
        <directionalLight position={[4, 7, 6]} intensity={1.15} />
        <Rig />
        <HeroScene lite={lite} />
        <FlowScene />
        <InsightScene />
        <ControlScene />
        <StoresScene lite={lite} />
        <FinalScene />
      </Canvas>
    </GlBoundary>
  );
}
