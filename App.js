import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import WelcomeScreen from './src/screens/WelcomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';

export default function App() {
  const [screen, setScreen] = useState('welcome');

  return (
    <>
      <StatusBar style="dark" />
      {screen === 'login' ? (
        <LoginScreen
          onBack={() => setScreen('welcome')}
          onRegister={() => setScreen('register')}
        />
      ) : screen === 'register' ? (
        <RegisterScreen
          onBack={() => setScreen('welcome')}
          onLogin={() => setScreen('login')}
        />
      ) : (
        <WelcomeScreen
          onLogin={() => setScreen('login')}
          onRegister={() => setScreen('register')}
        />
      )}
    </>
  );
}
