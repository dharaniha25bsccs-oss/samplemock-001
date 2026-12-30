import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { DEFAULT_DEPRECIATION_CONFIG } from '../utils/depreciation';

const SETTINGS_STORAGE_PREFIX = '@homeinventory/depreciationSettings/';
export const DEFAULT_COVERAGE_RATE = 0.8;

export const getDepreciationSettingsStorageKey = (userId) =>
  `${SETTINGS_STORAGE_PREFIX}${encodeURIComponent(String(userId))}`;

const DepreciationSettingsContext = createContext(null);

const clampFraction = (value, fallback, min = 0, max = 1) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
};

const buildDefaultRates = () => {
  const result = {};
  Object.entries(DEFAULT_DEPRECIATION_CONFIG).forEach(([category, cfg]) => {
    result[category] = { annualRate: cfg.annualRate, maxDepreciation: cfg.maxDepreciation };
  });
  return result;
};

const buildDefaultState = (userId) => ({
  userId,
  rates: buildDefaultRates(),
  coverageRate: DEFAULT_COVERAGE_RATE,
  isLoading: Boolean(userId),
  hydrated: false,
  error: null,
});

const sanitizeRates = (rawRates) => {
  const defaults = buildDefaultRates();
  if (!rawRates || typeof rawRates !== 'object') return defaults;

  Object.keys(defaults).forEach((category) => {
    const incoming = rawRates[category];
    if (!incoming || typeof incoming !== 'object') return;
    defaults[category] = {
      annualRate: clampFraction(incoming.annualRate, defaults[category].annualRate, 0, 1),
      maxDepreciation: clampFraction(
        incoming.maxDepreciation,
        defaults[category].maxDepreciation,
        0,
        1,
      ),
    };
  });

  return defaults;
};

export function DepreciationSettingsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;

  // Track which user the state belongs to so switching accounts immediately shows
  // that user's defaults without leaking the previous user's assumptions.
  const [settingsState, setSettingsState] = useState(() => buildDefaultState(userId));

  const isCurrentUserState = settingsState.userId === userId;
  const activeState = isCurrentUserState ? settingsState : buildDefaultState(userId);
  const { rates, coverageRate, isLoading, hydrated, error } = activeState;

  // Load saved assumptions asynchronously whenever the logged-in user changes.
  useEffect(() => {
    let cancelled = false;

    if (!userId) {
      return () => {
        cancelled = true;
      };
    }

    const storageKey = getDepreciationSettingsStorageKey(userId);

    const loadSettings = async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (cancelled) return;

        let nextRates = buildDefaultRates();
        let nextCoverageRate = DEFAULT_COVERAGE_RATE;

        if (raw) {
          const parsed = JSON.parse(raw);
          nextRates = sanitizeRates(parsed?.rates);
          nextCoverageRate = clampFraction(parsed?.coverageRate, DEFAULT_COVERAGE_RATE, 0.01, 1);
        }

        if (!cancelled) {
          setSettingsState({
            userId,
            rates: nextRates,
            coverageRate: nextCoverageRate,
            isLoading: false,
            hydrated: true,
            error: null,
          });
        }
      } catch (loadError) {
        console.error('Failed to load depreciation assumptions:', loadError);
        if (!cancelled) {
          setSettingsState({
            ...buildDefaultState(userId),
            isLoading: false,
            hydrated: true,
            error: 'Could not load saved depreciation settings. Defaults are shown for now.',
          });
        }
      }
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Persist assumptions automatically once loaded for the current user.
  useEffect(() => {
    if (!userId || !isCurrentUserState || !hydrated || isLoading) return undefined;

    let cancelled = false;
    const storageKey = getDepreciationSettingsStorageKey(userId);

    const saveSettings = async () => {
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify({ rates, coverageRate }));
      } catch (saveError) {
        console.error('Failed to save depreciation assumptions:', saveError);
        if (!cancelled) {
          setSettingsState((prev) =>
            prev.userId === userId
              ? {
                  ...prev,
                  error: 'Could not save depreciation assumptions to storage. Please try again.',
                }
              : prev,
          );
        }
      }
    };

    saveSettings();

    return () => {
      cancelled = true;
    };
  }, [userId, isCurrentUserState, hydrated, isLoading, rates, coverageRate]);

  const updateSettings = useCallback(
    (updater) => {
      setSettingsState((prev) => {
        const base =
          prev.userId === userId && userId ? prev : { ...buildDefaultState(userId), isLoading: false, hydrated: true };
        return { ...base, ...updater(base) };
      });
    },
    [userId],
  );

  const setAnnualRate = useCallback(
    (category, value) => {
      updateSettings((state) => {
        if (!state.rates[category]) return {};
        return {
          rates: {
            ...state.rates,
            [category]: {
              ...state.rates[category],
              annualRate: clampFraction(value, state.rates[category].annualRate, 0, 1),
            },
          },
          error: null,
        };
      });
    },
    [updateSettings],
  );

  const setMaxDepreciation = useCallback(
    (category, value) => {
      updateSettings((state) => {
        if (!state.rates[category]) return {};
        return {
          rates: {
            ...state.rates,
            [category]: {
              ...state.rates[category],
              maxDepreciation: clampFraction(value, state.rates[category].maxDepreciation, 0, 1),
            },
          },
          error: null,
        };
      });
    },
    [updateSettings],
  );

  const setCoverageRate = useCallback(
    (value) => {
      updateSettings((state) => ({
        coverageRate: clampFraction(value, state.coverageRate, 0.01, 1),
        error: null,
      }));
    },
    [updateSettings],
  );

  const resetSettings = useCallback(() => {
    updateSettings(() => ({
      rates: buildDefaultRates(),
      coverageRate: DEFAULT_COVERAGE_RATE,
      error: null,
    }));
  }, [updateSettings]);

  const value = {
    depreciationRates: rates,
    coverageRate,
    isLoading,
    error,
    setAnnualRate,
    setMaxDepreciation,
    setCoverageRate,
    resetSettings,
  };

  return (
    <DepreciationSettingsContext.Provider value={value}>
      {children}
    </DepreciationSettingsContext.Provider>
  );
}

export function useDepreciationSettings() {
  const context = useContext(DepreciationSettingsContext);
  if (!context) {
    throw new Error(
      'useDepreciationSettings must be used inside a DepreciationSettingsProvider',
    );
  }
  return context;
}

export default DepreciationSettingsContext;
