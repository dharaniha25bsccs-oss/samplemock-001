import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import {
  STORAGE_ERROR_CODES,
  enqueueStorageTask,
  getJsonItem,
  isStorageErrorCode,
  setJsonItem,
} from '../utils/storage';
import { useAuth } from './AuthContext';

// Each user gets an isolated storage bucket keyed by their user id.
export const getAssetsStorageKey = (userId) =>
  `@homeinventory/assets/${encodeURIComponent(String(userId))}`;

export const ASSET_ACTIONS = {
  ADD_ASSET: 'ADD_ASSET',
  UPDATE_ASSET: 'UPDATE_ASSET',
  DELETE_ASSET: 'DELETE_ASSET',
  REPLACE_ASSETS: 'REPLACE_ASSETS',
  HYDRATE_START: 'HYDRATE_START',
  HYDRATE_SUCCESS: 'HYDRATE_SUCCESS',
  HYDRATE_ERROR: 'HYDRATE_ERROR',
  SET_ERROR: 'SET_ERROR',
};

const initialState = {
  assets: [],
  isLoading: true,
  error: null,
  // The user id currently selected (state is cleared immediately when it changes).
  userId: null,
  // Only set once that user's stored assets were read successfully; gates all writes
  // so a failed read can never overwrite existing data.
  loadedUserId: null,
  loadErrorKind: null, // 'read' | 'corrupt' | null
};

const isPlainAssetObject = (item) =>
  item !== null && typeof item === 'object' && !Array.isArray(item);

export function assetsReducer(state, action) {
  switch (action.type) {
    case ASSET_ACTIONS.ADD_ASSET: {
      const item = action.payload;
      if (!isPlainAssetObject(item) || !item.id) return state;
      if (state.assets.some((asset) => asset.id === item.id)) return state;
      return {
        ...state,
        assets: [item, ...state.assets],
        error: null,
      };
    }

    case ASSET_ACTIONS.UPDATE_ASSET: {
      const payload = action.payload;
      if (!payload) return state;
      const assetId = payload.id || payload.assetId;
      if (!assetId) return state;
      const fields =
        payload.updates && typeof payload.updates === 'object' ? payload.updates : payload;
      return {
        ...state,
        assets: state.assets.map((asset) =>
          asset.id === assetId ? { ...asset, ...fields, id: assetId } : asset,
        ),
        error: null,
      };
    }

    case ASSET_ACTIONS.DELETE_ASSET: {
      const assetId =
        action.payload && typeof action.payload === 'object'
          ? action.payload.id
          : action.payload;
      if (assetId === undefined || assetId === null || assetId === '') return state;
      return {
        ...state,
        assets: state.assets.filter((asset) => asset.id !== assetId),
        error: null,
      };
    }

    case ASSET_ACTIONS.REPLACE_ASSETS: {
      const { userId, assets } = action.payload || {};
      if (!userId || state.userId !== userId || state.loadedUserId !== userId) {
        return state;
      }
      return {
        ...state,
        assets: Array.isArray(assets) ? assets : state.assets,
        error: null,
      };
    }

    case ASSET_ACTIONS.HYDRATE_START: {
      const { userId } = action.payload;
      return {
        ...state,
        userId,
        loadedUserId: null,
        // Clear immediately when switching users or logging out so no data leaks.
        assets: [],
        isLoading: Boolean(userId),
        error: null,
        loadErrorKind: null,
      };
    }

    case ASSET_ACTIONS.HYDRATE_SUCCESS: {
      const { userId, assets } = action.payload;
      if (state.userId !== userId) return state;
      return {
        ...state,
        assets: Array.isArray(assets) ? assets : [],
        loadedUserId: userId,
        isLoading: false,
        error: null,
        loadErrorKind: null,
      };
    }

    case ASSET_ACTIONS.HYDRATE_ERROR: {
      const { userId, error, kind } = action.payload;
      if (state.userId !== userId) return state;
      return {
        ...state,
        assets: [],
        loadedUserId: null,
        isLoading: false,
        error,
        loadErrorKind: kind || 'read',
      };
    }

    case ASSET_ACTIONS.SET_ERROR:
      return { ...state, error: typeof action.payload === 'string' ? action.payload : null };

    default:
      return state;
  }
}

const normalizeStoredAssets = (rawList) => {
  const list = [];
  rawList.forEach((item, index) => {
    if (!isPlainAssetObject(item)) return;
    const id =
      item.id !== undefined && item.id !== null && String(item.id).trim() !== ''
        ? String(item.id)
        : `legacy-asset-${index}`;
    list.push(item.id === id ? item : { ...item, id });
  });
  return list;
};

const SAVE_FAILURE_MESSAGE =
  'Could not save changes to device storage (storage may be full or temporarily unavailable). Your saved inventory was not changed — please try again.';

let assetIdCounter = 0;
const createAssetId = () => {
  assetIdCounter = (assetIdCounter + 1) % 100000;
  return `asset-${Date.now()}-${assetIdCounter}-${Math.random().toString(36).slice(2, 9)}`;
};

const AssetContext = createContext(null);

export function AssetProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const [state, dispatch] = useReducer(assetsReducer, initialState);

  // Refs for race-free access inside serialized storage tasks.
  const currentAuthUserIdRef = useRef(userId);
  const hydratedUserRef = useRef(null);
  const assetsSnapshotRef = useRef([]);
  const loadGenerationRef = useRef(0);
  const refreshPromiseRef = useRef(null);

  // Reset per-user snapshot refs whenever account changes (runs before loadAssets below).
  useEffect(() => {
    currentAuthUserIdRef.current = userId;
    hydratedUserRef.current = null;
    assetsSnapshotRef.current = [];
    if (refreshPromiseRef.current) {
      refreshPromiseRef.current = null;
    }
  }, [userId]);

  const loadAssets = useCallback((targetUserId, isCancelled = () => false) => {
    const gen = ++loadGenerationRef.current;

    dispatch({ type: ASSET_ACTIONS.HYDRATE_START, payload: { userId: targetUserId } });

    if (!targetUserId) {
      hydratedUserRef.current = null;
      assetsSnapshotRef.current = [];
      return Promise.resolve();
    }

    const storageKey = getAssetsStorageKey(targetUserId);
    const isStillCurrent = () =>
      !isCancelled() &&
      gen === loadGenerationRef.current &&
      currentAuthUserIdRef.current === targetUserId;

    return enqueueStorageTask(storageKey, async () => {
      try {
        const result = await getJsonItem(storageKey);
        if (result.status === 'corrupt') {
          const corruptErr = new Error('Asset storage JSON is corrupt.');
          corruptErr.code = STORAGE_ERROR_CODES.CORRUPT;
          throw corruptErr;
        }
        if (result.status === 'ok' && !Array.isArray(result.value)) {
          const shapeErr = new Error('Asset storage value is not a list.');
          shapeErr.code = STORAGE_ERROR_CODES.CORRUPT;
          throw shapeErr;
        }

        const storedAssets =
          result.status === 'ok' ? normalizeStoredAssets(result.value) : [];

        if (!isStillCurrent()) return;

        assetsSnapshotRef.current = storedAssets;
        hydratedUserRef.current = targetUserId;
        dispatch({
          type: ASSET_ACTIONS.HYDRATE_SUCCESS,
          payload: { userId: targetUserId, assets: storedAssets },
        });
      } catch (error) {
        console.error('Failed to load assets from storage:', error?.code || error);
        if (!isStillCurrent()) return;

        // CRITICAL: never write to storage here. Neither a native read failure nor
        // corrupt JSON is ever overwritten with an empty list automatically.
        hydratedUserRef.current = null;
        const isCorrupt = isStorageErrorCode(error, STORAGE_ERROR_CODES.CORRUPT);
        dispatch({
          type: ASSET_ACTIONS.HYDRATE_ERROR,
          payload: {
            userId: targetUserId,
            kind: isCorrupt ? 'corrupt' : 'read',
            error: isCorrupt
              ? 'Your saved inventory data could not be read properly. Nothing has been overwritten. Tap Retry to try loading it again, or Reset Inventory if you want to start fresh.'
              : 'Could not load your saved assets from storage. Your saved data has not been changed. Tap Retry to try again.',
          },
        });
      }
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAssets(userId, () => cancelled);

    return () => {
      cancelled = true;
      loadGenerationRef.current += 1;
      hydratedUserRef.current = null;
    };
  }, [userId, loadAssets]);

  /**
   * Runs `mutator(currentItems)` inside the serialized per-user storage queue:
   *  1. Verifies hydration succeeded for the current user.
   *  2. Writes the next list to AsyncStorage FIRST.
   *  3. Only after the write resolves, commits the new list to React state.
   * This guarantees callers never receive { success: true } for an unsaved change
   * and that overlapping taps can never write out of order.
   */
  const runAssetMutation = useCallback(
    (targetUserId, mutator) => {
      if (!targetUserId || currentAuthUserIdRef.current !== targetUserId) {
        return Promise.resolve({
          success: false,
          error: 'Please log in again before changing your inventory.',
        });
      }

      const storageKey = getAssetsStorageKey(targetUserId);

      return enqueueStorageTask(storageKey, async () => {
        try {
          if (currentAuthUserIdRef.current !== targetUserId) {
            return {
              success: false,
              error: 'Your account changed before this action finished. Please try again.',
            };
          }
          if (hydratedUserRef.current !== targetUserId) {
            return {
              success: false,
              error:
                'Your inventory has not finished loading (or failed to load from storage). Please open My Assets, tap Retry, and try again.',
            };
          }

          const currentItems = assetsSnapshotRef.current;
          const outcome = mutator(currentItems);
          if (!outcome || !Array.isArray(outcome.nextItems)) {
            return {
              success: false,
              error: outcome?.error || 'Could not update your inventory. Please try again.',
            };
          }

          try {
            await setJsonItem(storageKey, outcome.nextItems);
          } catch (writeError) {
            console.error('Failed to persist asset changes:', writeError?.code || writeError);
            if (currentAuthUserIdRef.current === targetUserId) {
              dispatch({
                type: ASSET_ACTIONS.SET_ERROR,
                payload: SAVE_FAILURE_MESSAGE,
              });
            }
            return { success: false, error: SAVE_FAILURE_MESSAGE };
          }

          if (currentAuthUserIdRef.current === targetUserId) {
            assetsSnapshotRef.current = outcome.nextItems;
            dispatch({
              type: ASSET_ACTIONS.REPLACE_ASSETS,
              payload: { userId: targetUserId, assets: outcome.nextItems },
            });
          }

          return outcome.response || { success: true };
        } catch (unexpectedError) {
          console.error('Unexpected asset mutation error:', unexpectedError);
          return {
            success: false,
            error: 'Something went wrong while updating your inventory. Please try again.',
          };
        }
      });
    },
    [],
  );

  const addAsset = useCallback(
    (assetInput = {}) => {
      const targetUserId = userId;
      const safeInput = isPlainAssetObject(assetInput) ? { ...assetInput } : {};
      // Never trust caller-supplied ids (prevents collisions or cross-asset overwrite).
      delete safeInput.id;

      return runAssetMutation(targetUserId, (currentItems) => {
        let newId = createAssetId();
        while (currentItems.some((asset) => asset.id === newId)) {
          newId = createAssetId();
        }
        const newAsset = {
          ...safeInput,
          id: newId,
          createdAt: new Date().toISOString(),
        };
        return {
          nextItems: [newAsset, ...currentItems],
          response: { success: true, asset: newAsset },
        };
      });
    },
    [userId, runAssetMutation],
  );

  const updateAsset = useCallback(
    (assetIdOrUpdates, maybeUpdates) => {
      const updates =
        assetIdOrUpdates && typeof assetIdOrUpdates === 'object' && !Array.isArray(assetIdOrUpdates)
          ? { ...assetIdOrUpdates }
          : { ...(maybeUpdates || {}), id: assetIdOrUpdates };

      const targetId = updates.id !== undefined && updates.id !== null ? String(updates.id) : '';
      if (!targetId) {
        return Promise.resolve({ success: false, error: 'Asset id is required.' });
      }

      const targetUserId = userId;
      return runAssetMutation(targetUserId, (currentItems) => {
        const existing = currentItems.find((asset) => String(asset.id) === targetId);
        if (!existing) {
          return { error: 'This asset could not be found — it may have already been deleted.' };
        }
        const mergedFields = { ...updates };
        delete mergedFields.id;
        const updatedAsset = {
          ...existing,
          ...mergedFields,
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: new Date().toISOString(),
        };
        return {
          nextItems: currentItems.map((asset) =>
            String(asset.id) === targetId ? updatedAsset : asset,
          ),
          response: { success: true, asset: updatedAsset },
        };
      });
    },
    [userId, runAssetMutation],
  );

  const deleteAsset = useCallback(
    (assetId) => {
      if (assetId === undefined || assetId === null || String(assetId).trim() === '') {
        return Promise.resolve({ success: false, error: 'Asset id is required.' });
      }
      const targetId = String(assetId);
      const targetUserId = userId;

      return runAssetMutation(targetUserId, (currentItems) => {
        if (!currentItems.some((asset) => String(asset.id) === targetId)) {
          return { error: 'This asset was already removed or could not be found.' };
        }
        const nextItems = currentItems.filter((asset) => String(asset.id) !== targetId);
        return {
          nextItems,
          response: { success: true },
        };
      });
    },
    [userId, runAssetMutation],
  );

  const refreshAssets = useCallback(() => {
    if (!userId) return Promise.resolve();
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const promise = loadAssets(userId, () => currentAuthUserIdRef.current !== userId).finally(
      () => {
        if (refreshPromiseRef.current === promise) {
          refreshPromiseRef.current = null;
        }
      },
    );
    refreshPromiseRef.current = promise;
    return promise;
  }, [userId, loadAssets]);

  // Explicit, user-confirmed recovery for corrupted storage only.
  const resetUserAssets = useCallback(() => {
    if (!userId || currentAuthUserIdRef.current !== userId) {
      return Promise.resolve({ success: false, error: 'Please log in first.' });
    }
    const storageKey = getAssetsStorageKey(userId);
    return enqueueStorageTask(storageKey, async () => {
      try {
        await setJsonItem(storageKey, []);
        if (currentAuthUserIdRef.current === userId) {
          assetsSnapshotRef.current = [];
          hydratedUserRef.current = userId;
          dispatch({
            type: ASSET_ACTIONS.HYDRATE_SUCCESS,
            payload: { userId, assets: [] },
          });
        }
        return { success: true };
      } catch (error) {
        console.error('Could not reset inventory storage:', error?.code || error);
        return { success: false, error: SAVE_FAILURE_MESSAGE };
      }
    });
  }, [userId]);

  const clearError = useCallback(() => {
    dispatch({ type: ASSET_ACTIONS.SET_ERROR, payload: null });
  }, []);

  const isCurrentUserState = state.userId === userId;
  const visibleAssets = useMemo(
    () => (userId && isCurrentUserState ? state.assets : []),
    [userId, isCurrentUserState, state.assets],
  );
  const visibleIsLoading = Boolean(userId) && (!isCurrentUserState || state.isLoading);
  const visibleError = isCurrentUserState ? state.error : null;
  const visibleLoadErrorKind = isCurrentUserState ? state.loadErrorKind : null;

  const getAssetById = useCallback(
    (assetId) =>
      visibleAssets.find((asset) => String(asset.id) === String(assetId)) || null,
    [visibleAssets],
  );

  const value = useMemo(
    () => ({
      assets: visibleAssets,
      isLoading: visibleIsLoading,
      error: visibleError,
      loadErrorKind: visibleLoadErrorKind,
      isHydrated:
        Boolean(userId) &&
        state.userId === userId &&
        state.loadedUserId === userId &&
        state.loadErrorKind === null,
      userId,
      storageKey: userId ? getAssetsStorageKey(userId) : null,
      canModifyAssets:
        Boolean(userId) &&
        state.userId === userId &&
        state.loadedUserId === userId &&
        !state.isLoading,
      addAsset,
      updateAsset,
      deleteAsset,
      getAssetById,
      refreshAssets,
      resetUserAssets,
      clearError,
    }),
    [
      visibleAssets,
      visibleIsLoading,
      visibleError,
      visibleLoadErrorKind,
      userId,
      state.userId,
      state.loadedUserId,
      state.loadErrorKind,
      state.isLoading,
      addAsset,
      updateAsset,
      deleteAsset,
      getAssetById,
      refreshAssets,
      resetUserAssets,
      clearError,
    ],
  );

  return <AssetContext.Provider value={value}>{children}</AssetContext.Provider>;
}

export function useAsset() {
  const context = useContext(AssetContext);
  if (!context) {
    throw new Error('useAsset must be used inside an AssetProvider');
  }
  return context;
}

export const useAssets = useAsset;

export default AssetContext;
