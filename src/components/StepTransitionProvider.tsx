'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { StepCartoonTransition } from '@/components/StepCartoonTransition';

interface TransitionState {
  id: number;
  fromIdx: number;
  toIdx: number;
  href: string;
}

interface StepTransitionContextValue {
  navigateWithBaymax: (href: string, fromIdx: number, toIdx: number) => void;
}

const StepTransitionContext = createContext<StepTransitionContextValue>({
  navigateWithBaymax: () => {},
});

export function useStepTransition() {
  return useContext(StepTransitionContext);
}

/**
 * Persistent root-level provider for the Baymax winking step transition.
 * Mounted once in RootLayout so Next.js App Router navigation between
 * /paste, /verify, /brief, and /export NEVER unmounts the animation mid-wink.
 */
export function StepTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [transition, setTransition] = useState<TransitionState | null>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (navTimerRef.current) {
      clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const navigateWithBaymax = useCallback(
    (href: string, fromIdx: number, toIdx: number) => {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        router.push(href);
        return;
      }

      clearTimers();

      // Prefetch target route immediately so navigation is instant on Vercel
      try {
        router.prefetch(href);
      } catch {}

      const id = ++seqRef.current;
      setTransition({ id, fromIdx, toIdx, href });

      // Navigate while Baymax holds full peek; overlay stays mounted above the new page
      navTimerRef.current = setTimeout(() => {
        router.push(href);
      }, 520);

      // Cleanly unmount overlay AFTER the full 1.4s animation & wink finish
      clearTimerRef.current = setTimeout(() => {
        setTransition((cur) => (cur && cur.id === id ? null : cur));
      }, 1480);
    },
    [router, clearTimers]
  );

  return (
    <StepTransitionContext.Provider value={{ navigateWithBaymax }}>
      {children}
      {transition && (
        <StepCartoonTransition
          key={transition.id}
          fromIdx={transition.fromIdx}
          toIdx={transition.toIdx}
          targetHref={transition.href}
        />
      )}
    </StepTransitionContext.Provider>
  );
}
