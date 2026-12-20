// HUD Component

import { useGameStore } from "../stores/gameStore";

export function HUD() {
  const {
    currentCharacter,
    weaponName,
    ammo,
    magSize,
    reloading,
    players,
    playerId,
  } = useGameStore();
  const player = currentCharacter;

  if (!player) return null;

  // health comes from the authoritative snapshot, not from the character record
  const me = playerId ? players.get(playerId) : undefined;
  const hp = Math.max(0, Math.round(me?.health ?? player.health));
  const armor = Math.max(0, Math.round(me?.armor ?? player.armor));
  const stamina = Math.max(0, Math.round(player.stamina));
  const dead = !!me?.dead;
  const wanted = Math.max(
    0,
    Math.min(6, me?.wantedLevel ?? player.wantedLevel),
  );

  return (
    <div className="hud">
      {/* Top Left - Health, Armor, Stamina */}
      <div className="hud-top-left">
        <div className="hud-panel">
          <div className="hud-row">
            <span className="hud-label">HP</span>
            <div className="health-bar" style={{ flex: 1 }}>
              <div
                className="bar-fill health-fill"
                style={{ width: `${Math.min(100, hp)}%` }}
              ></div>
            </div>
            <span className="hud-value">{hp}</span>
          </div>
          <div className="hud-row">
            <span className="hud-label">ARMOR</span>
            <div className="armor-bar" style={{ flex: 1 }}>
              <div
                className="bar-fill armor-fill"
                style={{ width: `${Math.min(100, armor)}%` }}
              ></div>
            </div>
            <span className="hud-value">{armor}</span>
          </div>
          <div className="hud-row">
            <span className="hud-label">STAMINA</span>
            <div className="stamina-bar" style={{ flex: 1 }}>
              <div
                className="bar-fill stamina-fill"
                style={{ width: `${Math.min(100, stamina)}%` }}
              ></div>
            </div>
            <span className="hud-value">{stamina}</span>
          </div>
        </div>
      </div>

      {/* Top Right - Cash, Wanted Level */}
      <div className="hud-top-right">
        <div className="hud-panel">
          <div className="hud-row">
            <span className="hud-label">CASH</span>
            <span className="hud-value success">
              ${player.cash.toLocaleString()}
            </span>
          </div>
          <div className="hud-row">
            <span className="hud-label">BANK</span>
            <span className="hud-value">${player.bank.toLocaleString()}</span>
          </div>
        </div>
        {wanted > 0 && (
          <div className="hud-panel">
            <div className="hud-row">
              <span className="hud-label">WANTED</span>
              <div className="wanted-bar" style={{ flex: 1 }}>
                <div
                  className="bar-fill wanted-fill"
                  style={{ width: `${(wanted / 6) * 100}%` }}
                ></div>
              </div>
              <span className="hud-value danger">
                {"★".repeat(wanted) || "—"}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Left - Weapon, Ammo, Vehicle */}
      <div className="hud-bottom-left">
        <div className="hud-panel compact">
          <div className="hud-row">
            <span className="hud-label">WEAPON</span>
            <span className="hud-value">{weaponName}</span>
          </div>
          <div className="hud-row">
            <span className="hud-label">AMMO</span>
            <span className={`hud-value${reloading ? " danger" : ""}`}>
              {reloading ? "NACH…" : `${ammo} / ${magSize}`}
            </span>
          </div>
        </div>
        {player.isInVehicle && (
          <div className="hud-panel compact">
            <div className="hud-row">
              <span className="hud-label">VEHICLE</span>
              <span className="hud-value">Streetrunner</span>
            </div>
            <div className="hud-row">
              <span className="hud-label">SPEED</span>
              <span className="hud-value">0 km/h</span>
            </div>
            <div className="hud-row">
              <span className="hud-label">FUEL</span>
              <span className="hud-value">100%</span>
            </div>
            <div className="hud-row">
              <span className="hud-label">HP</span>
              <span className="hud-value">1000</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Right - Minimap */}
      <div className="hud-bottom-right">
        <div className="minimap">
          <canvas id="minimap-canvas" width="200" height="200"></canvas>
        </div>
      </div>

      {/* Player List (Tab) */}
      {/* TODO: Implement player list overlay */}

      {/* Death overlay */}
      {dead && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 50% 50%, rgba(120,0,0,0.25), rgba(90,0,0,0.75))",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            zIndex: 40,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: "Anton, sans-serif",
              fontSize: "2.4rem",
              color: "#ff4d4d",
              letterSpacing: "2px",
              textShadow: "0 2px 12px #000",
            }}
          >
            AUSGESCHALTET
          </div>
          <div style={{ color: "#ffd9d9", fontSize: "0.95rem" }}>
            Respawning…
          </div>
        </div>
      )}

      {/* Notifications */}
      <Notifications />
    </div>
  );
}

function Notifications() {
  const { notifications, removeNotification } = useGameStore();

  if (notifications.length === 0) return null;

  return (
    <div className="notifications">
      {notifications.map((notif) => (
        <div
          key={notif.id}
          className={`notification ${notif.level}`}
          onClick={() => removeNotification(notif.id)}
        >
          <div className="notification-title">{notif.title}</div>
          <div className="notification-message">{notif.message}</div>
        </div>
      ))}
    </div>
  );
}
