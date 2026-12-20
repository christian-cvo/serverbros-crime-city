// Loading Screen Component

import { useEffect, useState } from "react";

export function LoadingScreen() {
  const [progress, setProgress] = useState(0);
  const [text, setText] = useState("Initializing...");

  useEffect(() => {
    const steps = [
      { text: "Connecting to server...", progress: 20 },
      { text: "Loading assets...", progress: 50 },
      { text: "Preparing world...", progress: 80 },
      { text: "Ready!", progress: 100 },
    ];

    let currentStep = 0;
    const interval = setInterval(() => {
      if (currentStep < steps.length) {
        setText(steps[currentStep].text);
        setProgress(steps[currentStep].progress);
        currentStep++;
      } else {
        clearInterval(interval);
      }
    }, 500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="loading-screen">
      <div className="loading-logo">SCC</div>
      <div className="loading-bar">
        <div
          className="loading-progress"
          style={{ width: `${progress}%` }}
        ></div>
      </div>
      <div className="loading-text">{text}</div>
    </div>
  );
}
