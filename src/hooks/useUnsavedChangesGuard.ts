import { useEffect, RefObject } from 'react';
import { useBlocker } from 'react-router-dom';

export function useUnsavedChangesGuard(
  when: boolean,
  bypassRef?: RefObject<boolean>
) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!when || bypassRef?.current) return false;
    return currentLocation.pathname !== nextLocation.pathname;
  });

  useEffect(() => {
    if (!when) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (bypassRef?.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [when, bypassRef]);

  const stay = () => {
    if (blocker.state === 'blocked') {
      blocker.reset();
    }
  };

  const leave = () => {
    if (blocker.state === 'blocked') {
      blocker.proceed();
    }
  };

  return {
    isBlocked: blocker.state === 'blocked',
    stay,
    leave,
  };
}
