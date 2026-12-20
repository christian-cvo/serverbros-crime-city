// Main App Component

import { lazy, Suspense, useEffect, useState } from "react";
import { MainMenu } from "./ui/MainMenu";
import { LoadingScreen } from "./ui/LoadingScreen";

import { useGameStore } from "./stores/gameStore";
import {
  connectToServer,
  disconnectFromServer,
} from "./network/colyseusClient";

// Only load the 3D renderer when a character actually enters the city.
const GameCanvas = lazy(async () => ({
  default: (await import("./game/GameCanvas")).GameCanvas,
}));

export function App() {
  const [gameState, setGameState] = useState<"loading" | "menu" | "playing">(
    "loading",
  );
  const { currentCharacter } = useGameStore();

  useEffect(() => {
    // Initialize game
    const init = async () => {
      try {
        // Always connect to the lobby (session restore when a token exists,
        // otherwise an anonymous lobby connection so register/login work)
        const sessionToken = localStorage.getItem("sessionToken");
        const connected = await connectToServer(sessionToken || undefined);
        if (!connected) {
          console.warn("[app] Could not connect to lobby");
        }
        setGameState("menu");
      } catch (error) {
        console.error("Failed to initialize:", error);
        setGameState("menu");
      }
    };

    init();

    return () => {
      disconnectFromServer();
    };
  }, []);

  // Listen for game state changes
  useEffect(() => {
    if (currentCharacter) {
      setGameState("playing");
    } else if (gameState === "playing") {
      setGameState("menu");
    }
  }, [currentCharacter, gameState]);

  return (
    <div id="app" className={gameState}>
      {gameState === "loading" && <LoadingScreen />}
      {gameState === "menu" && <MainMenu />}
      {gameState === "playing" && (
        <Suspense fallback={<LoadingScreen />}>
          <GameCanvas />
        </Suspense>
      )}
    </div>
  );
}
