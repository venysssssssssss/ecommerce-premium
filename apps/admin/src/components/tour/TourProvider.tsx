'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { usePathname } from 'next/navigation';
import { useTour, useTourStore } from '@/hooks/useTour';
import { TourOverlay } from './TourOverlay';
import { TourHighlight } from './TourHighlight';
import { TourStep } from './TourStep';

export function TourProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const {
    activeTour,
    currentStep,
    currentStepIdx,
    totalSteps,
    isTourVisible,
    nextStep,
    prevStep,
    skipTour,
    initUser,
    completedTours,
    startTour,
    loading,
  } = useTour();

  // Load completed tours from server preferences on auth success
  useEffect(() => {
    if (user?.id) {
      initUser(user.id);
    }
  }, [user?.id, initUser]);

  // Auto-start tours if not completed
  useEffect(() => {
    if (user?.id && !loading && !activeTour) {
      if (pathname === '/' && !completedTours.includes('first-access')) {
        startTour('first-access');
      } else if (pathname === '/produtos/novo' && !completedTours.includes('create-product')) {
        startTour('create-product');
      } else if (pathname === '/pedidos' && !completedTours.includes('manage-order')) {
        startTour('manage-order');
      } else if (pathname === '/configuracoes' && !completedTours.includes('configure-payment')) {
        startTour('configure-payment');
      }
    }
  }, [user?.id, loading, activeTour, pathname, completedTours, startTour]);

  // Keyboard navigation support
  useEffect(() => {
    if (!isTourVisible) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        skipTour();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        nextStep();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTourVisible, nextStep, prevStep, skipTour]);

  return (
    <>
      {children}
      {isTourVisible && currentStep && (
        <div className="fixed inset-0 z-50 pointer-events-none">
          <TourOverlay targetSelector={currentStep.target} />
          <TourHighlight targetSelector={currentStep.target} />
          <TourStep
            step={currentStep}
            stepIdx={currentStepIdx}
            totalSteps={totalSteps}
            onNext={nextStep}
            onPrev={prevStep}
            onSkip={skipTour}
          />
        </div>
      )}
    </>
  );
}
