// Game Canvas - Phaser Game Integration

import { useEffect, useRef } from "react";
import { getGameRoom } from "../network/colyseusClient";
import { mount } from "./play";
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const room = getGameRoom();
    if (ref.current && room) return mount(ref.current, room);
  }, []);
  return <div ref={ref} />;
}
