// Main App Component

import { useEffect, useState } from 'react';
import { GameCanvas } from './game/GameCanvas';
import { MainMenu } from './ui/MainMenu';
import { LoadingScreen } from './ui/LoadingScreen';
import { HUD } from './ui/HUD';
import { Chat } from './ui/Chat';
import { useGameStore } from './stores/gameStore';
import { connectToServer, disconnectFromServer } from './network/colyseusClient';

export function App() {
  const [gameState, setGameState] = useState<'loading' | 'menu' | 'playing'>('loading');
  const { setState, state } = useGameStore();

  useEffect(() => {
    // Initialize game
    const init = async () => {
      try {
        // Try to restore session
        const sessionToken = localStorage.getItem('sessionToken');
        if (sessionToken) {
          const connected = await connectToServer(sessionToken);
          if (connected) {
            setGameState('menu');
            return;
          }
        }
        setGameState('menu');
      } catch (error) {
        console.error('Failed to initialize:', error);
        setGameState('menu');
      }
    };

    init();

    return () => {
      disconnectFromServer();
    };
  }, []);

  // Listen for game state changes
  useEffect(() => {
    if (state.currentCharacter) {
      setGameState('playing');
    } else if (gameState === 'playing') {
      setGameState('menu');
    }
  }, [state.currentCharacter, gameState]);

  return (
    <div id="app" className={gameState}>
      {gameState === 'loading' && <LoadingScreen />}
      {gameState === 'menu' && <MainMenu />}
      {gameState === 'playing' && (
        <>
          <GameCanvas />
          <HUD />
          <Chat />
        </>
      )}
    </div>
  );
}