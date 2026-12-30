import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  STORAGE_ERROR_CODES,
  StorageError,
  enqueueStorageTask,
  enqueueWriteJson,
  getJsonItem,
  isStorageErrorCode,
  removeStorageItem,
  setJsonItem,
} from '../utils/storage';
import {
  createPasswordRecord,
  needsPasswordMigration,
  verifyPassword,
} from '../utils/passwordHash';
import { FIELD_LIMITS, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../utils/validation';

export const USERS_STORAGE_KEY = '@homeinventory/users';
export const SESSION_STORAGE_KEY = '@homeinventory/currentUser';

const SESSION_PERSIST_WARNING =
  'You are signed in for this session, but the session could not be saved on this device. You may need to log in again after closing the app.';

const AuthContext = createContext(null);

// Never expose stored password credentials (hashed or legacy) in app state / session storage.
const toPublicUser = (storedUser) => ({
  id: storedUser.id,
  fullName: storedUser.fullName,
  email: storedUser.email,
  createdAt: storedUser.createdAt,
});

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const sanitizeStoredUser = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isNonEmptyString(raw.id) || !isNonEmptyString(raw.email)) return null;

  const base = {
    id: raw.id.trim(),
    fullName: isNonEmptyString(raw.fullName) ? raw.fullName.trim() : raw.email.split('@')[0],
    email: raw.email.trim().toLowerCase(),
    createdAt: isNonEmptyString(raw.createdAt) ? raw.createdAt : new Date(0).toISOString(),
  };

  if (isNonEmptyString(raw.passwordHash) && isNonEmptyString(raw.passwordSalt)) {
    return { ...base, passwordHash: raw.passwordHash, passwordSalt: raw.passwordSalt };
  }
  if (typeof raw.password === 'string' && raw.password.length > 0) {
    return { ...base, password: raw.password };
  }
  return null;
};

const dedupeUsersByEmail = (users) => {
  const seen = new Set();
  const result = [];
  for (const user of users) {
    if (!user || seen.has(user.email)) continue;
    seen.add(user.email);
    result.push(user);
  }
  return result;
};

/**
 * Reads and validates the user list. Must be called inside an enqueueStorageTask
 * on USERS_STORAGE_KEY when followed by a write. Never mutates storage on its own.
 * Throws StorageError on native read failure or unparseable user list.
 */
const readUsersList = async () => {
  const result = await getJsonItem(USERS_STORAGE_KEY);
  if (result.status === 'missing') return [];
  if (result.status === 'corrupt' || !Array.isArray(result.value)) {
    throw new StorageError(
      STORAGE_ERROR_CODES.CORRUPT,
      'Stored account records could not be parsed.',
    );
  }
  return dedupeUsersByEmail(result.value.map(sanitizeStoredUser).filter(Boolean));
};

/**
 * Atomic read-modify-write on the users list, serialized per storage key.
 * `mutator(users)` returns { nextUsers?, response }. Users list is only written
 * when `nextUsers` is provided, and `response` is only returned after the write succeeds.
 */
const mutateUsers = (mutator) =>
  enqueueStorageTask(USERS_STORAGE_KEY, async () => {
    const users = await readUsersList();
    const outcome = await mutator(users);
    if (outcome && Array.isArray(outcome.nextUsers)) {
      await setJsonItem(USERS_STORAGE_KEY, outcome.nextUsers);
    }
    return outcome ? outcome.response : null;
  });

let userIdCounter = 0;
const createUserId = () => {
  userIdCounter = (userIdCounter + 1) % 100000;
  return `user-${Date.now()}-${userIdCounter}-${Math.random().toString(36).slice(2, 10)}`;
};

const describeAuthStorageError = (error, fallbackMessage) => {
  if (isStorageErrorCode(error, STORAGE_ERROR_CODES.WRITE_FAILED)) {
    return 'Could not save changes because device storage is full or unavailable. Please free up some space and try again.';
  }
  if (
    isStorageErrorCode(error, STORAGE_ERROR_CODES.CORRUPT) ||
    isStorageErrorCode(error, STORAGE_ERROR_CODES.READ_FAILED)
  ) {
    return 'Saved account data on this device could not be read. Please restart the app and try again.';
  }
  return fallbackMessage;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState(null);

  // Synchronous in-flight locks prevent overlapping register/login/logout calls
  // even when two taps arrive in the same React render batch.
  const registerInFlightRef = useRef(false);
  const loginInFlightRef = useRef(false);
  const logoutInFlightRef = useRef(false);

  // Restore and validate any saved session when the app starts.
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const rawSession = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
        if (!rawSession) {
          if (isMounted) setUser(null);
          return;
        }

        let parsed = null;
        try {
          parsed = JSON.parse(rawSession);
        } catch {
          parsed = null;
        }

        const validShape =
          parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed) &&
          isNonEmptyString(parsed.id) &&
          isNonEmptyString(parsed.email);

        if (!validShape) {
          await enqueueStorageTask(SESSION_STORAGE_KEY, () =>
            removeStorageItem(SESSION_STORAGE_KEY),
          ).catch(() => {});
          if (isMounted) setUser(null);
          return;
        }

        // Cross-check session against registered accounts so a stale or forged
        // session object cannot authenticate a non-existent user.
        const users = await enqueueStorageTask(USERS_STORAGE_KEY, readUsersList);
        const matched = users.find(
          (u) =>
            u.id === parsed.id.trim() &&
            u.email === parsed.email.trim().toLowerCase(),
        );

        if (matched) {
          if (isMounted) setUser(toPublicUser(matched));
        } else {
          await enqueueStorageTask(SESSION_STORAGE_KEY, () =>
            removeStorageItem(SESSION_STORAGE_KEY),
          ).catch(() => {});
          if (isMounted) setUser(null);
        }
      } catch (error) {
        console.warn('Session restore could not complete:', error?.code || error);
        if (isMounted) setUser(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Set the in-memory session immediately, then persist it best-effort.
  // A session persistence hiccup never blocks a successful login/registration.
  const startSession = useCallback(async (safeUser) => {
    setSessionNotice(null);
    setUser(safeUser);
    try {
      await enqueueWriteJson(SESSION_STORAGE_KEY, safeUser);
      return { persisted: true };
    } catch (error) {
      console.warn('Could not persist session for next launch:', error?.code || error);
      return { persisted: false };
    }
  }, []);

  const register = useCallback(
    async ({ fullName, email, password } = {}) => {
      if (registerInFlightRef.current) {
        return {
          success: false,
          field: null,
          error: 'Account creation is already in progress. Please wait.',
        };
      }

      const normalizedEmail = String(email || '').trim().toLowerCase();
      const cleanedName = String(fullName || '').trim();

      if (
        !cleanedName ||
        cleanedName.length > FIELD_LIMITS.fullName ||
        !isNonEmptyString(normalizedEmail) ||
        normalizedEmail.length > FIELD_LIMITS.email ||
        typeof password !== 'string' ||
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
      ) {
        return {
          success: false,
          field: null,
          error: 'Please check your name, email, and password and try again.',
        };
      }

      registerInFlightRef.current = true;
      try {
        const outcome = await mutateUsers((existingUsers) => {
          const duplicate = existingUsers.some((u) => u.email === normalizedEmail);
          if (duplicate) {
            return {
              response: {
                success: false,
                field: 'email',
                error: 'An account with this email already exists. Please log in instead.',
              },
            };
          }

          const newUser = {
            id: createUserId(),
            fullName: cleanedName,
            email: normalizedEmail,
            // Only salted hash + salt are persisted — never the plaintext password.
            ...createPasswordRecord(password),
            createdAt: new Date().toISOString(),
          };

          return {
            nextUsers: [...existingUsers, newUser],
            response: { success: true, storedUser: newUser },
          };
        });

        if (!outcome?.success) {
          return outcome || { success: false, field: null, error: 'Could not create your account.' };
        }

        const safeUser = toPublicUser(outcome.storedUser);
        const sessionResult = await startSession(safeUser);
        return {
          success: true,
          user: safeUser,
          warning: sessionResult.persisted ? undefined : SESSION_PERSIST_WARNING,
        };
      } catch (error) {
        console.error('Registration failed:', error?.code || error);
        return {
          success: false,
          field: null,
          error: describeAuthStorageError(
            error,
            'Could not create your account right now. Please try again.',
          ),
        };
      } finally {
        registerInFlightRef.current = false;
      }
    },
    [startSession],
  );

  const login = useCallback(
    async ({ email, password } = {}) => {
      if (loginInFlightRef.current) {
        return {
          success: false,
          field: null,
          error: 'Login is already in progress. Please wait.',
        };
      }

      const normalizedEmail = String(email || '').trim().toLowerCase();
      loginInFlightRef.current = true;

      try {
        const existingUsers = await enqueueStorageTask(USERS_STORAGE_KEY, readUsersList);
        const foundUser = existingUsers.find((u) => u.email === normalizedEmail);

        if (!foundUser) {
          return {
            success: false,
            field: 'email',
            error: 'No account found with this email. Please register first.',
          };
        }

        if (typeof password !== 'string' || !verifyPassword(foundUser, password)) {
          return {
            success: false,
            field: 'password',
            error: 'Incorrect password. Please try again.',
          };
        }

        // Transparently migrate legacy plaintext credentials to a salted hash.
        let effectiveStoredUser = foundUser;
        if (needsPasswordMigration(foundUser)) {
          const passwordRecord = createPasswordRecord(password);
          effectiveStoredUser = {
            id: foundUser.id,
            fullName: foundUser.fullName,
            email: foundUser.email,
            createdAt: foundUser.createdAt,
            ...passwordRecord,
          };
          const toStore = effectiveStoredUser;
          await mutateUsers((latestUsers) => {
            if (!latestUsers.some((u) => u.id === toStore.id)) {
              return { response: null };
            }
            return {
              nextUsers: latestUsers.map((u) => (u.id === toStore.id ? toStore : u)),
              response: null,
            };
          }).catch((migrationError) => {
            console.warn('Password hash migration skipped:', migrationError?.code || migrationError);
          });
        }

        const safeUser = toPublicUser(effectiveStoredUser);
        const sessionResult = await startSession(safeUser);
        return {
          success: true,
          user: safeUser,
          warning: sessionResult.persisted ? undefined : SESSION_PERSIST_WARNING,
        };
      } catch (error) {
        console.error('Login failed:', error?.code || error);
        return {
          success: false,
          field: null,
          error: describeAuthStorageError(
            error,
            'Could not log in right now. Please try again.',
          ),
        };
      } finally {
        loginInFlightRef.current = false;
      }
    },
    [startSession],
  );

  const clearPersistedSessionVerified = useCallback(async () => {
    // Attempt 1: remove the key and verify it is gone.
    try {
      await enqueueStorageTask(SESSION_STORAGE_KEY, () =>
        removeStorageItem(SESSION_STORAGE_KEY),
      );
      const remaining = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
      if (remaining === null || remaining === '') return true;
    } catch {
      // Fall through to overwrite fallback below.
    }

    // Attempt 2 (fallback when removeItem fails on a device): overwrite with empty string.
    try {
      await enqueueStorageTask(SESSION_STORAGE_KEY, async () => {
        await AsyncStorage.setItem(SESSION_STORAGE_KEY, '');
      });
      const remaining = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
      return remaining === null || remaining === '';
    } catch {
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    if (logoutInFlightRef.current) {
      return { success: true };
    }
    logoutInFlightRef.current = true;

    let storageCleared = false;
    try {
      // Clear persisted session before releasing in-memory data so a crash during
      // logout cannot restore the previous user's account on next launch.
      storageCleared = await clearPersistedSessionVerified();
    } finally {
      setUser(null); // Always lock the in-memory session immediately.
      logoutInFlightRef.current = false;
    }

    if (!storageCleared) {
      const message =
        'You have been signed out on this device, but storage would not let us erase the saved login token. If you share this phone, restart the app once to verify you stay signed out.';
      setSessionNotice(message);
      return { success: false, error: message };
    }

    setSessionNotice(null);
    return { success: true };
  }, [clearPersistedSessionVerified]);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user && isNonEmptyString(user.id)),
      isLoading,
      sessionNotice,
      clearSessionNotice,
      register,
      login,
      logout,
    }),
    [user, isLoading, sessionNotice, clearSessionNotice, register, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}

export default AuthContext;
