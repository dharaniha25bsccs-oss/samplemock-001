import { useCallback, useEffect, useRef } from 'react';

/**
 * Returns a ref that tracks whether the component is still mounted.
 * Use after `await` before calling setState, Alert.alert, or navigation calls.
 */
export function useMountedRef() {
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return mountedRef;
}

/**
 * A synchronous single-flight lock (useRef-based so two taps in the same frame
 * cannot both pass before React re-renders `disabled` state) plus a busy counter.
 */
export function useSingleFlight() {
  const locksRef = useRef(new Set());
  const mountedRef = useMountedRef();

  const runExclusive = useCallback(
    async (key, task) => {
      const lockKey = String(key);
      if (locksRef.current.has(lockKey)) return { skipped: true };
      locksRef.current.add(lockKey);
      try {
        return await task();
      } finally {
        locksRef.current.delete(lockKey);
      }
    },
    [],
  );

  return { runExclusive, mountedRef };
}
