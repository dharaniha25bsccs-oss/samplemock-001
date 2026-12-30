import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_DEPRECIATION_CONFIG } from '../utils/depreciation';
import {
  STORAGE_ERROR_CODES,
  enqueueStorageTask,
  getJsonItem,
  setJsonItem,
} from '../utils/storage';
import { useAuth } from './AuthContext';

const SETTINGS_STORAGE_PREFIX = '@homeinventory/depreciationSettings/';
export const DEFAULT_COVERAGE_RATE = 0.8;

export const getDepreciationSettingsStorageKey = (userId) =>
  `${SETTINGS_STORAGE_PREFIX}${encodeURIComponent(String(userId))}`;

const DepreciationSettingsContext = createContext(null);

const isBlankOrNonNumeric = (value) =>
  value === null ||
  value === undefined ||
  typeof value === 'boolean' ||
  (typeof value === 'string' && value.trim() === '');

export const clampFraction = (value, fallback, min = 0, max = 1) => {
  if (isBlankOrNonNumeric(value)) return fallback;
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

const buildDefaultState = (userId, loadKey) => ({
  userId,
  loadKey,
  rates: buildDefaultRates(),
  coverageRate: DEFAULT_COVERAGE_RATE,
  isLoading: Boolean(userId),
  hydrated: false,
  dirty: false,
  error: null,
});

const GUEST_STATE = {
  userId: null,
  loadKey: 'guest',
  rates: buildDefaultRates(),
  coverageRate: DEFAULT_COVERAGE_RATE,
  isLoading: false,
  hydrated: false,
  dirty: false,
  error: null,
};

const sanitizeRates = (rawRates) => {
  const defaults = buildDefaultRates();
  if (!rawRates || typeof rawRates !== 'object' || Array.isArray(rawRates)) return defaults;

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
  const [reloadToken, setReloadToken] = useState(0);
  const loadKey = userId ? `${userId}::${reloadToken}` : 'guest';

  const [settingsState, setSettingsState] = useState(() =>
    userId ? buildDefaultState(userId, loadKey) : GUEST_STATE,
  );

  // Derive the visible state for this user + load attempt synchronously during render.
  // Switching accounts or tapping Retry never displays the previous load's data,
  // and never runs a persistence write for an un-hydrated state.
  const isCurrentLoad = Boolean(userId) && settingsState.loadKey === loadKey;
  const activeState = !userId
    ? GUEST_STATE
    : isCurrentLoad
      ? settingsState
      : buildDefaultState(userId, loadKey);
  const { rates, coverageRate, isLoading, hydrated, dirty, error } = activeState;

  // Load saved assumptions asynchronously for the active user / reload request.
  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;
    const storageKey = getDepreciationSettingsStorageKey(userId);

    const loadSettings = async () => {
      try {
        const result = await enqueueStorageTask(storageKey, () => getJsonItem(storageKey));
        if (cancelled) return;

        if (result.status === 'corrupt') {
          const err = new Error('Settings JSON is corrupt.');
          err.code = STORAGE_ERROR_CODES.CORRUPT;
          throw err;
        }

        let nextRates = buildDefaultRates();
        let nextCoverageRate = DEFAULT_COVERAGE_RATE;

        if (result.status === 'ok') {
          const parsed = result.value;
          if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
            const err = new Error('Settings value is not an object.');
            err.code = STORAGE_ERROR_CODES.CORRUPT;
            throw err;
          }
          nextRates = sanitizeRates(parsed.rates);
          nextCoverageRate = clampFraction(
            parsed.coverageRate,
            DEFAULT_COVERAGE_RATE,
            0.01,
            1,
          );
        }

        if (!cancelled) {
          setSettingsState({
            userId,
            loadKey,
            rates: nextRates,
            coverageRate: nextCoverageRate,
            isLoading: false,
            hydrated: true,
            dirty: false,
            error: null,
          });
        }
      } catch (loadError) {
        console.error('Failed to load depreciation assumptions:', loadError?.code || loadError);
        if (!cancelled) {
          // hydrated: false prevents auto-saving defaults over unreadable saved settings.
          setSettingsState({
            ...buildDefaultState(userId, loadKey),
            isLoading: false,
            hydrated: false,
            dirty: false,
            error:
              'Could not load saved depreciation settings. Your saved values have not been overwritten. Tap Retry to reload them, or Reset to Defaults to replace them with defaults.',
          });
        }
      }
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [userId, loadKey]);

  // Persist assumptions automatically only after user edits (dirty === true) on a hydrated state.
  useEffect(() => {
    if (!userId || !isCurrentLoad || !hydrated || isLoading || !dirty) return undefined;

    let cancelled = false;
    const storageKey = getDepreciationSettingsStorageKey(userId);
    const snapshotRates = rates;
    const snapshotCoverage = coverageRate;

    enqueueStorageTask(storageKey, () =>
      setJsonItem(storageKey, { rates: snapshotRates, coverageRate: snapshotCoverage }),
    )
      .then(() => {
        if (cancelled) return;
        setSettingsState((prev) => {
          if (prev.loadKey !== loadKey) return prev;
          const unchanged =
            prev.rates === snapshotRates && prev.coverageRate === snapshotCoverage;
          return {
            ...prev,
            dirty: unchanged ? false : prev.dirty,
            error: unchanged ? null : prev.error,
          };
        });
      })
      .catch((saveError) => {
        console.error('Failed to save depreciation assumptions:', saveError?.code || saveError);
        if (!cancelled) {
          setSettingsState((prev) =>
            prev.loadKey === loadKey
              ? {
                  ...prev,
                  dirty: false,
                  saveFailed: true,
                  error:
                    'Could not save depreciation assumptions to storage (device storage may be full). Tap Retry to save again.',
                }
              : prev,
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId, loadKey, isCurrentLoad, hydrated, isLoading, dirty, rates, coverageRate]);

  const updateSettings = useCallback(
    (updater) => {
      setSettingsState((prev) => {
        // Never allow updates while loading or before hydration — prevents account-switch races.
        if (!userId || prev.userId !== userId || prev.isLoading || !prev.hydrated) {
          return prev;
        }
        const changes = updater(prev);
        if (!changes || Object.keys(changes).length === 0) return prev;
        return { ...prev, ...changes, dirty: true };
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
          saveFailed: false,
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
          saveFailed: false,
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
        saveFailed: false,
      }));
    },
    [updateSettings],
  );

  // Explicit user action: replaces current settings with defaults and persists them.
  // Works even after a load error (that is the user's explicit "Reset to Defaults" choice).
  const resetSettings = useCallback(() => {
    setSettingsState((prev) => {
      if (!userId || prev.userId !== userId || prev.isLoading) return prev;
      return {
        ...prev,
        loadKey,
        rates: buildDefaultRates(),
        coverageRate: DEFAULT_COVERAGE_RATE,
        isLoading: false,
        hydrated: true,
        dirty: true,
        error: null,
        saveFailed: false,
      };
    });
  }, [userId, loadKey]);

  const reloadSettings = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  const retrySaveSettings = useCallback(() => {
    setSettingsState((prev) =>
      prev.userId === userId && prev.loadKey === loadKey && prev.hydrated
        ? { ...prev, dirty: true, error: null, saveFailed: false }
        : prev,
    );
  }, [userId, loadKey]);

  const saveFailed = Boolean(isCurrentLoad && settingsState.saveFailed);

  const value = useMemo(
    () => ({
      depreciationRates: rates,
      coverageRate,
      isLoading,
      hydrated: isCurrentLoad ? hydrated : false,
      error,
      saveFailed,
      setAnnualRate,
      setMaxDepreciation,
      setCoverageRate,
      resetSettings,
      reloadSettings,
      retrySaveSettings,
    }),
    [
      rates,
      coverageRate,
      isLoading,
      isCurrentLoad,
      hydrated,
      error,
      saveFailed,
      setAnnualRate,
      setMaxDepreciation,
      setCoverageRate,
      resetSettings,
      reloadSettings,
      retrySaveSettings,
    ],
  );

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
