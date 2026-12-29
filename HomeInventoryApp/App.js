import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import WelcomeScreen from './src/screens/WelcomeScreen';
import LoginScreen from './src/screens/LoginScreen';

export default function App() {
  const [screen, setScreen] = useState('welcome');

  const handleRegister = () => {
    // Wire up navigation to the Register screen here.
    console.log('Navigate to Register');
  };

  return (
    <>
      <StatusBar style="dark" />
      {screen === 'login' ? (
        <LoginScreen
          onBack={() => setScreen('welcome')}
          onRegister={handleRegister}
        />
      ) : (
        <WelcomeScreen
          onLogin={() => setScreen('login')}
          onRegister={handleRegister}
        />
      )}
    </>
  );
}
