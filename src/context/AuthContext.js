import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const USERS_STORAGE_KEY = '@homeinventory/users';
const SESSION_STORAGE_KEY = '@homeinventory/currentUser';

const AuthContext = createContext(null);

// Never expose the stored password in app state / session storage.
const toPublicUser = (storedUser) => ({
  id: storedUser.id,
  fullName: storedUser.fullName,
  email: storedUser.email,
  createdAt: storedUser.createdAt,
});

const getStoredUsers = async () => {
  const rawUsers = await AsyncStorage.getItem(USERS_STORAGE_KEY);
  if (!rawUsers) return [];
  try {
    const parsed = JSON.parse(rawUsers);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveUsers = (users) => AsyncStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore any saved session when the app starts.
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const savedSession = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
        if (isMounted && savedSession) {
          setUser(JSON.parse(savedSession));
        }
      } catch {
        await AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => {});
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const persistSession = async (safeUser) => {
    await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeUser));
    setUser(safeUser);
  };

  const register = async ({ fullName, email, password }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const cleanedName = (fullName || '').trim();

    try {
      const existingUsers = await getStoredUsers();
      const duplicate = existingUsers.some(
        (storedUser) => storedUser.email.toLowerCase() === normalizedEmail,
      );

      if (duplicate) {
        return {
          success: false,
          field: 'email',
          error: 'An account with this email already exists. Please log in instead.',
        };
      }

      const newUser = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fullName: cleanedName,
        email: normalizedEmail,
        // Local-only demo storage (no backend). Passwords are not encrypted in AsyncStorage.
        password,
        createdAt: new Date().toISOString(),
      };

      await saveUsers([...existingUsers, newUser]);

      const safeUser = toPublicUser(newUser);
      await persistSession(safeUser);

      return { success: true, user: safeUser };
    } catch (error) {
      console.error('Registration failed:', error);
      return {
        success: false,
        field: null,
        error: 'Could not create your account right now. Please try again.',
      };
    }
  };

  const login = async ({ email, password }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();

    try {
      const existingUsers = await getStoredUsers();
      const foundUser = existingUsers.find(
        (storedUser) => storedUser.email.toLowerCase() === normalizedEmail,
      );

      if (!foundUser) {
        return {
          success: false,
          field: 'email',
          error: 'No account found with this email. Please register first.',
        };
      }

      if (foundUser.password !== password) {
        return {
          success: false,
          field: 'password',
          error: 'Incorrect password. Please try again.',
        };
      }

      const safeUser = toPublicUser(foundUser);
      await persistSession(safeUser);

      return { success: true, user: safeUser };
    } catch (error) {
      console.error('Login failed:', error);
      return {
        success: false,
        field: null,
        error: 'Could not log in right now. Please try again.',
      };
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    } finally {
      setUser(null);
    }
    return { success: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        register,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}

export default AuthContext;
