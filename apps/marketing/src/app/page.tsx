import dynamic from 'next/dynamic';
import { Nav } from '@/components/Nav';
import { Hero } from '@/components/Hero';
import { SaleJourney } from '@/components/SaleJourney';
import { StorefrontUniverse } from '@/components/StorefrontUniverse';
import { AssistedCommerce } from '@/components/AssistedCommerce';
import { ControlRoom } from '@/components/ControlRoom';
import { IntelligenceEngine } from '@/components/IntelligenceEngine';
import { RelationshipLoop } from '@/components/RelationshipLoop';
import { ScalePlatform } from '@/components/ScalePlatform';
import { OnboardingJourney } from '@/components/OnboardingJourney';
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
        {/* AT 10 — a vitrine e o signal */}
        <Hero appUrl={APP_URL} />
        {/* AT 01/02 — uma venda inteira */}
        <SaleJourney />
        {/* AT 03 — vitrines reais */}
        <StorefrontUniverse />
        {/* AT 04 — venda assistida / WhatsApp */}
        <AssistedCommerce />
        {/* AT 05 — sala de controle */}
        <ControlRoom />
        {/* AT 06 — cada número tem um próximo passo */}
        <IntelligenceEngine />
        {/* AT 07 — ciclo do relacionamento */}
        <RelationshipLoop />
        {/* AT 08 — escala */}
        <ScalePlatform />
        {/* AT 09 — onboarding */}
        <OnboardingJourney appUrl={APP_URL} />
        {/* AT 11 — planos */}
        <Pricing appUrl={APP_URL} />
        {/* AT 12 — resolução */}
        <Closing appUrl={APP_URL} />
      </main>
    </>
  );
}
