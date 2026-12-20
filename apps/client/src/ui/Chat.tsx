// Chat Component

import { useState, useRef, useEffect } from "react";
import { useGameStore } from "../stores/gameStore";
import { sendChat } from "../network/colyseusClient";

export function Chat() {
  const { chatMessages } = useGameStore();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [channel, setChannel] = useState<"global" | "local" | "gang">("global");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendChat(channel, input.trim());
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="chat">
      <button className="chat-toggle" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? "Hide Chat" : `Chat (${chatMessages.length})`}
      </button>

      {isOpen && (
        <div className="chat-window">
          <div className="chat-messages">
            {chatMessages.slice(-50).map((msg, i) => (
              <div key={i} className={`chat-message ${msg.channel}`}>
                <span className="chat-sender">{msg.sender}:</span>
                <span>{msg.message}</span>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <form className="chat-input-container" onSubmit={handleSubmit}>
            <select
              value={channel}
              onChange={(e) => {
                const next = e.target.value;
                if (next === "global" || next === "local" || next === "gang")
                  setChannel(next);
              }}
              style={{
                padding: "0.25rem",
                borderRadius: "4px",
                background: "var(--bg-dark)",
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
              }}
            >
              <option value="global">Global</option>
              <option value="local">Local</option>
              <option value="gang">Gang</option>
            </select>
            <input
              type="text"
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              autoFocus
            />
          </form>
        </div>
      )}
    </div>
  );
}
