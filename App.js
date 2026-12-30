import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AssetProvider } from './src/context/AssetContext';
import { DepreciationSettingsProvider } from './src/context/DepreciationSettingsContext';
import AuthStack from './src/navigation/AuthStack';
import AppStack from './src/navigation/AppStack';
import LoadingScreen from './src/screens/LoadingScreen';

function RootNavigator() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  // Key the entire navigator tree by account id so no navigation stack, route
  // params, or screen-local state can ever carry over between accounts.
  if (isAuthenticated && user?.id) {
    return <AppStack key={`app-${user.id}`} />;
  }

  return <AuthStack key="auth-guest" />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AssetProvider>
          <DepreciationSettingsProvider>
            <NavigationContainer>
              <RootNavigator />
            </NavigationContainer>
          </DepreciationSettingsProvider>
        </AssetProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
