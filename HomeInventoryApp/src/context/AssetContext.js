import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

// Each user gets an isolated storage bucket keyed by their user id.
export const getAssetsStorageKey = (userId) =>
  `@homeinventory/assets/${encodeURIComponent(String(userId))}`;

export const ASSET_ACTIONS = {
  ADD_ASSET: 'ADD_ASSET',
  UPDATE_ASSET: 'UPDATE_ASSET',
  DELETE_ASSET: 'DELETE_ASSET',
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
  // Only set once that user's stored assets were read successfully; gates auto-save
  // so a failed read never overwrites existing data with an empty list.
  loadedUserId: null,
};

export function assetsReducer(state, action) {
  switch (action.type) {
    case ASSET_ACTIONS.ADD_ASSET:
      return {
        ...state,
        assets: [action.payload, ...state.assets],
        error: null,
      };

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
      return {
        ...state,
        assets: state.assets.filter((asset) => asset.id !== assetId),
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
      };
    }

    case ASSET_ACTIONS.HYDRATE_ERROR: {
      const { userId, error } = action.payload;
      if (state.userId !== userId) return state;
      return {
        ...state,
        assets: [],
        loadedUserId: null,
        isLoading: false,
        error,
      };
    }

    case ASSET_ACTIONS.SET_ERROR:
      return { ...state, error: action.payload };

    default:
      return state;
  }
}

const readUserAssets = async (userId) => {
  const rawAssets = await AsyncStorage.getItem(getAssetsStorageKey(userId));
  if (!rawAssets) return [];

  try {
    const parsed = JSON.parse(rawAssets);
    if (!Array.isArray(parsed)) {
      throw new Error('Stored assets value is not an array');
    }
    return parsed.filter((item) => item && typeof item === 'object');
  } catch (parseError) {
    console.warn('Corrupted asset storage, starting fresh for user:', userId, parseError);
    // Overwrite corrupted payload with a clean list so future saves succeed.
    await AsyncStorage.setItem(getAssetsStorageKey(userId), JSON.stringify([])).catch(() => {});
    return [];
  }
};

const createAssetId = () =>
  `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const AssetContext = createContext(null);

export function AssetProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const [state, dispatch] = useReducer(assetsReducer, initialState);

  // Load the logged-in user's assets after login, logout, or session restore.
  const loadAssets = useCallback(async (targetUserId, isCancelled = () => false) => {
    dispatch({ type: ASSET_ACTIONS.HYDRATE_START, payload: { userId: targetUserId } });

    if (!targetUserId) {
      return;
    }

    try {
      const storedAssets = await readUserAssets(targetUserId);
      if (!isCancelled()) {
        dispatch({
          type: ASSET_ACTIONS.HYDRATE_SUCCESS,
          payload: { userId: targetUserId, assets: storedAssets },
        });
      }
    } catch (error) {
      console.error('Failed to load assets from storage:', error);
      if (!isCancelled()) {
        dispatch({
          type: ASSET_ACTIONS.HYDRATE_ERROR,
          payload: {
            userId: targetUserId,
            error: 'Could not load your saved assets from storage. Tap Retry to try again.',
          },
        });
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAssets(userId, () => cancelled);

    return () => {
      cancelled = true;
    };
  }, [userId, loadAssets]);

  // Save changes automatically whenever this user's asset list changes after hydration.
  useEffect(() => {
    if (!userId || state.loadedUserId !== userId || state.isLoading) return undefined;

    let cancelled = false;
    const storageKey = getAssetsStorageKey(userId);

    const persist = async () => {
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(state.assets));
      } catch (error) {
        console.error('Failed to save assets to storage:', error);
        if (!cancelled) {
          dispatch({
            type: ASSET_ACTIONS.SET_ERROR,
            payload: 'Could not save your latest changes to storage. Please check device storage and try again.',
          });
        }
      }
    };

    persist();

    return () => {
      cancelled = true;
    };
  }, [userId, state.loadedUserId, state.isLoading, state.assets]);

  const addAsset = useCallback((assetInput = {}) => {
    const newAsset = {
      ...assetInput,
      id: assetInput.id || createAssetId(),
      createdAt: assetInput.createdAt || new Date().toISOString(),
    };
    dispatch({ type: ASSET_ACTIONS.ADD_ASSET, payload: newAsset });
    return { success: true, asset: newAsset };
  }, []);

  const updateAsset = useCallback((assetIdOrUpdates, maybeUpdates) => {
    const updates =
      typeof assetIdOrUpdates === 'object' && assetIdOrUpdates !== null
        ? assetIdOrUpdates
        : { ...maybeUpdates, id: assetIdOrUpdates };

    if (!updates.id) {
      return { success: false, error: 'Asset id is required.' };
    }

    dispatch({
      type: ASSET_ACTIONS.UPDATE_ASSET,
      payload: { ...updates, updatedAt: new Date().toISOString() },
    });
    return { success: true };
  }, []);

  const deleteAsset = useCallback((assetId) => {
    dispatch({ type: ASSET_ACTIONS.DELETE_ASSET, payload: assetId });
    return { success: true };
  }, []);

  const refreshAssets = useCallback(
    () => loadAssets(userId),
    [loadAssets, userId],
  );

  const getAssetById = useCallback(
    (assetId) => state.assets.find((asset) => asset.id === assetId) || null,
    [state.assets],
  );

  const value = {
    assets: state.assets,
    isLoading: state.isLoading,
    error: state.error,
    userId: state.userId,
    storageKey: userId ? getAssetsStorageKey(userId) : null,
    dispatch,
    addAsset,
    updateAsset,
    deleteAsset,
    getAssetById,
    refreshAssets,
    clearError: () => dispatch({ type: ASSET_ACTIONS.SET_ERROR, payload: null }),
  };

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
