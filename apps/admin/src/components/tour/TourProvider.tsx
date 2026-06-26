'use client';

import React, { useCallback, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { usePathname } from 'next/navigation';
import { useTour, useTourStore, type TourId } from '@/hooks/useTour';
import { TourOverlay } from './TourOverlay';
import { TourHighlight } from './TourHighlight';
import { TourStep } from './TourStep';

const TOUR_AUTOSTARTED_KEY = 'thuram_tours_autostarted';

function getAutostartedTours(): string[] {
  try {
    const raw = localStorage.getItem(TOUR_AUTOSTARTED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function markTourAutostarted(tourId: string) {
  try {
    const tours = [...new Set([...getAutostartedTours(), tourId])];
    localStorage.setItem(TOUR_AUTOSTARTED_KEY, JSON.stringify(tours));
  } catch {
    // localStorage unavailable; allow normal in-memory tour behavior.
  }
}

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

  const maybeStartTour = useCallback((tourId: TourId) => {
    const autostartedTours = getAutostartedTours();
    if (completedTours.includes(tourId) || autostartedTours.includes(tourId)) return;
    markTourAutostarted(tourId);
    startTour(tourId);
  }, [completedTours, startTour]);

  // Load completed tours from server preferences on auth success
  useEffect(() => {
    if (user?.id) {
      initUser(user.id);
    }
  }, [user?.id, initUser]);

  // Auto-start tours if not completed
  useEffect(() => {
    if (user?.id && !loading && !activeTour) {
      if (pathname === '/') {
        maybeStartTour('first-access');
      } else if (pathname === '/produtos/novo') {
        maybeStartTour('create-product');
      } else if (pathname === '/pedidos') {
        maybeStartTour('manage-order');
      } else if (pathname === '/configuracoes') {
        const settingsTab = new URLSearchParams(window.location.search).get('tab');
        maybeStartTour(settingsTab === 'email' ? 'configure-email' : 'configure-payment');
      }
    }
  }, [user?.id, loading, activeTour, pathname, maybeStartTour]);

  useEffect(() => {
    if (!user?.id || loading || activeTour || pathname !== '/configuracoes') return;

    function handleSettingsTabChange(event: Event) {
      const tab = (event as CustomEvent<{ tab?: string }>).detail?.tab;
      if (tab === 'email') {
        window.setTimeout(() => maybeStartTour('configure-email'), 100);
      } else if (tab === 'payment') {
        window.setTimeout(() => maybeStartTour('configure-payment'), 100);
      }
    }

    window.addEventListener('thuram-settings-tab-change', handleSettingsTabChange);
    return () => {
      window.removeEventListener('thuram-settings-tab-change', handleSettingsTabChange);
    };
  }, [user?.id, loading, activeTour, pathname, maybeStartTour]);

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
