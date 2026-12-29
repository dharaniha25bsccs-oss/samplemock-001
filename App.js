import React from 'react';
import WelcomeScreen from './src/screens/WelcomeScreen';

export default function App() {
  const handleLogin = () => {
    // Wire up navigation to the Login screen here.
    console.log('Navigate to Login');
  };

  const handleRegister = () => {
    // Wire up navigation to the Register screen here.
    console.log('Navigate to Register');
  };

  return <WelcomeScreen onLogin={handleLogin} onRegister={handleRegister} />;
}
