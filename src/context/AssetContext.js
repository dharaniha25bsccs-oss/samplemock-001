import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sampleAssets } from '../utils/sampleAssets';

const ASSETS_STORAGE_KEY = '@homeinventory/assets';

export const ASSET_ACTIONS = {
  ADD_ASSET: 'ADD_ASSET',
  UPDATE_ASSET: 'UPDATE_ASSET',
  DELETE_ASSET: 'DELETE_ASSET',
  SET_ASSETS: 'SET_ASSETS',
  SET_LOADING: 'SET_LOADING',
  SET_ERROR: 'SET_ERROR',
};

const initialState = {
  assets: [],
  isLoading: true,
  error: null,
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
      const updatedAsset = action.payload;
      if (!updatedAsset || !updatedAsset.id) return state;
      return {
        ...state,
        assets: state.assets.map((asset) =>
          asset.id === updatedAsset.id ? { ...asset, ...updatedAsset } : asset,
        ),
        error: null,
      };
    }

    case ASSET_ACTIONS.DELETE_ASSET:
      return {
        ...state,
        assets: state.assets.filter((asset) => asset.id !== action.payload),
        error: null,
      };

    case ASSET_ACTIONS.SET_ASSETS:
      return {
        ...state,
        assets: Array.isArray(action.payload) ? action.payload : [],
        isLoading: false,
        error: null,
      };

    case ASSET_ACTIONS.SET_LOADING:
      return { ...state, isLoading: action.payload };

    case ASSET_ACTIONS.SET_ERROR:
      return { ...state, error: action.payload, isLoading: false };

    default:
      return state;
  }
}

const loadStoredAssets = async () => {
  const rawAssets = await AsyncStorage.getItem(ASSETS_STORAGE_KEY);
  if (!rawAssets) return sampleAssets;
  const parsed = JSON.parse(rawAssets);
  return Array.isArray(parsed) ? parsed : sampleAssets;
};

const persistAssets = (assets) =>
  AsyncStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(assets));

const createAssetId = () =>
  `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const AssetContext = createContext(null);

export function AssetProvider({ children }) {
  const [state, dispatch] = useReducer(assetsReducer, initialState);
  // Keep a mutable ref so async actions never read a stale asset list.
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let isMounted = true;

    const hydrateAssets = async () => {
      try {
        const storedAssets = await loadStoredAssets();
        if (isMounted) {
          dispatch({ type: ASSET_ACTIONS.SET_ASSETS, payload: storedAssets });
        }
      } catch (error) {
        console.error('Failed to load assets:', error);
        if (isMounted) {
          dispatch({
            type: ASSET_ACTIONS.SET_ERROR,
            payload: 'Could not load your assets.',
          });
        }
      }
    };

    hydrateAssets();

    return () => {
      isMounted = false;
    };
  }, []);

  const addAsset = useCallback(async (assetInput = {}) => {
    const newAsset = {
      ...assetInput,
      id: assetInput.id || createAssetId(),
      createdAt: assetInput.createdAt || new Date().toISOString(),
    };
    const nextAssets = [newAsset, ...stateRef.current.assets];

    stateRef.current = { ...stateRef.current, assets: nextAssets };
    dispatch({ type: ASSET_ACTIONS.ADD_ASSET, payload: newAsset });

    try {
      await persistAssets(nextAssets);
      return { success: true, asset: newAsset };
    } catch (error) {
      console.error('Failed to save asset:', error);
      const message = 'Could not save the asset. Please try again.';
      dispatch({ type: ASSET_ACTIONS.SET_ERROR, payload: message });
      return { success: false, error: message };
    }
  }, []);

  const updateAsset = useCallback(async (assetIdOrUpdates, maybeUpdates) => {
    const updates =
      typeof assetIdOrUpdates === 'object' && assetIdOrUpdates !== null
        ? assetIdOrUpdates
        : { ...maybeUpdates, id: assetIdOrUpdates };
    const assetId = updates.id;

    if (!assetId) {
      return { success: false, error: 'Asset id is required.' };
    }

    const nextAssets = stateRef.current.assets.map((asset) =>
      asset.id === assetId ? { ...asset, ...updates, id: assetId } : asset,
    );

    stateRef.current = { ...stateRef.current, assets: nextAssets };
    dispatch({ type: ASSET_ACTIONS.UPDATE_ASSET, payload: updates });

    try {
      await persistAssets(nextAssets);
      return { success: true };
    } catch (error) {
      console.error('Failed to update asset:', error);
      const message = 'Could not update the asset. Please try again.';
      dispatch({ type: ASSET_ACTIONS.SET_ERROR, payload: message });
      return { success: false, error: message };
    }
  }, []);

  const deleteAsset = useCallback(async (assetId) => {
    const nextAssets = stateRef.current.assets.filter((asset) => asset.id !== assetId);

    stateRef.current = { ...stateRef.current, assets: nextAssets };
    dispatch({ type: ASSET_ACTIONS.DELETE_ASSET, payload: assetId });

    try {
      await persistAssets(nextAssets);
      return { success: true };
    } catch (error) {
      console.error('Failed to delete asset:', error);
      const message = 'Could not delete the asset. Please try again.';
      dispatch({ type: ASSET_ACTIONS.SET_ERROR, payload: message });
      return { success: false, error: message };
    }
  }, []);

  const getAssetById = useCallback(
    (assetId) => state.assets.find((asset) => asset.id === assetId) || null,
    [state.assets],
  );

  const value = {
    assets: state.assets,
    isLoading: state.isLoading,
    error: state.error,
    dispatch,
    addAsset,
    updateAsset,
    deleteAsset,
    getAssetById,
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
