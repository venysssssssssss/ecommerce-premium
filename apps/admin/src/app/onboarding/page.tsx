'use client';

import { OnboardingProvider, useOnboarding } from '@/components/onboarding/useOnboarding';
import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';
import { Confetti } from '@/components/onboarding/Confetti';
import { StepStoreData } from '@/components/onboarding/StepStoreData';
import { StepTemplate } from '@/components/onboarding/StepTemplate';
import { StepTheme } from '@/components/onboarding/StepTheme';
import { StepProducts } from '@/components/onboarding/StepProducts';
import { StepGoLive } from '@/components/onboarding/StepGoLive';

function OnboardingFlow() {
  const { step, published } = useOnboarding();

  return (
    <>
      {published && <Confetti />}
      <OnboardingLayout>
        {step === 'store' && <StepStoreData />}
        {step === 'template' && <StepTemplate />}
        {step === 'theme' && <StepTheme />}
        {step === 'products' && <StepProducts />}
        {step === 'golive' && <StepGoLive />}
      </OnboardingLayout>
    </>
  );
}

export default function OnboardingPage() {
  return (
    <OnboardingProvider>
      <OnboardingFlow />
    </OnboardingProvider>
  );
}
