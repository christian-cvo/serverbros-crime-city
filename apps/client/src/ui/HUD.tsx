// HUD Component

import { useGameStore } from '../stores/gameStore';

export function HUD() {
  const { currentCharacter, weaponName, ammo, magSize, reloading } = useGameStore();
  const player = currentCharacter;

  if (!player) return null;

  return (
    <div className="hud">
      {/* Top Left - Health, Armor, Stamina */}
      <div className="hud-top-left">
        <div className="hud-panel">
          <div className="hud-row">
            <span className="hud-label">HP</span>
            <div className="health-bar" style={{ flex: 1 }}>
              <div className="bar-fill health-fill" style={{ width: `${Math.min(100, Math.max(0, player.health))}%` }}></div>
            </div>
            <span className="hud-value">{Math.max(0, player.health)}</span>
          </div>
          <div className="hud-row">
            <span className="hud-label">ARMOR</span>
            <div className="armor-bar" style={{ flex: 1 }}>
              <div className="bar-fill armor-fill" style={{ width: `${Math.min(100, Math.max(0, player.armor))}%` }}></div>
            </div>
            <span className="hud-value">{Math.max(0, player.armor)}</span>
          </div>
          <div className="hud-row">
            <span className="hud-label">STAMINA</span>
            <div className="stamina-bar" style={{ flex: 1 }}>
              <div className="bar-fill stamina-fill" style={{ width: `${Math.min(100, Math.max(0, player.stamina))}%` }}></div>
            </div>
            <span className="hud-value">{Math.max(0, player.stamina)}</span>
          </div>
        </div>
      </div>

      {/* Top Right - Cash, Wanted Level */}
      <div className="hud-top-right">
        <div className="hud-panel">
          <div className="hud-row">
            <span className="hud-label">CASH</span>
            <span className="hud-value success">${player.cash.toLocaleString()}</span>
          </div>
          <div className="hud-row">
            <span className="hud-label">BANK</span>
            <span className="hud-value">${player.bank.toLocaleString()}</span>
          </div>
        </div>
        {player.wantedLevel > 0 && (
          <div className="hud-panel">
            <div className="hud-row">
              <span className="hud-label">WANTED</span>
              <div className="wanted-bar" style={{ flex: 1 }}>
                <div className="bar-fill wanted-fill" style={{ width: `${(player.wantedLevel / 6) * 100}%` }}></div>
              </div>
              <span className="hud-value danger">{'★'.repeat(player.wantedLevel)}</span>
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
            <span className={`hud-value${reloading ? ' danger' : ''}`}>{reloading ? 'NACH…' : `${ammo} / ${magSize}`}</span>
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
      {notifications.map(notif => (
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