import dynamic from 'next/dynamic';
import { Nav } from '@/components/Nav';
import { Hero } from '@/components/Hero';
import { Chaos } from '@/components/Chaos';
import { Insights } from '@/components/Insights';
import { Infra } from '@/components/Infra';
import { Themes } from '@/components/Themes';
import { Pricing } from '@/components/Pricing';
import { Closing } from '@/components/Closing';
import { SceneObserver } from '@/three/scene-observer';

// WebGL só no cliente; DOM pinta primeiro, o 3D aprimora.
const Experience = dynamic(() => import('@/three/experience'), { ssr: false });

const APP_URL = process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001';

export default function LandingPage() {
  return (
    <>
      <SceneObserver />
      <div id="fs-canvas" aria-hidden="true">
        <Experience />
      </div>
      <Nav appUrl={APP_URL} />
      <main id="top">
        <Hero appUrl={APP_URL} />
        <Chaos />
        <Insights />
        <Infra />
        <Themes />
        <Pricing appUrl={APP_URL} />
        <Closing appUrl={APP_URL} />
      </main>
    </>
  );
}
