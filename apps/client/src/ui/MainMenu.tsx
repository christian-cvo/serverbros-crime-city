// Main Menu Component — Crime City themed auth screens

import { useState, useEffect } from "react";
import { useGameStore } from "../stores/gameStore";
import {
  sendAuthenticate,
  sendRegister,
  sendCharacterSelect,
  sendCharacterCreate,
  sendCharacterDelete,
  connectToServer,
  getLobbyRoom,
} from "../network/colyseusClient";
import {
  AuthScreen,
  FieldIcon,
  EyeIcon,
  CharacterPortrait,
  CHARACTER_MODELS,
  DEFAULT_MODEL,
} from "./AuthShell";

type View =
  "main" | "login" | "register" | "characterSelect" | "characterCreate";

export function MainMenu() {
  const {
    characters,
    isConnected,
    isAuthenticated,
    notifications,
    removeNotification,
  } = useGameStore();
  const [view, setView] = useState<View>("main");
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    username: "",
    password: "",
    email: "",
    confirmPassword: "",
  });
  const [createForm, setCreateForm] = useState({
    name: "",
    modelId: DEFAULT_MODEL.id,
  });
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(
    null,
  );

  // Auto-navigate once the server accepted login/registration
  useEffect(() => {
    if (isAuthenticated && (view === "login" || view === "register")) {
      setBusy(false);
      setView("characterSelect");
    }
  }, [isAuthenticated, view]);

  const ensureConnected = async (): Promise<boolean> => {
    if (isConnected && getLobbyRoom()) return true;
    setBusy(true);
    const ok = await connectToServer();
    setBusy(false);
    if (!ok) {
      setError("Verbindung zum Server fehlgeschlagen");
      return false;
    }
    return true;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!(await ensureConnected())) return;
      setBusy(false);
      const sent = sendAuthenticate(loginForm.username, loginForm.password);
      if (!sent) setError("Verbindung zum Server fehlgeschlagen");
    } catch {
      setBusy(false);
      setError("Verbindung zum Server fehlgeschlagen");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (registerForm.password !== registerForm.confirmPassword) {
      setError("Passwörter stimmen nicht überein");
      return;
    }
    if (registerForm.password.length < 8) {
      setError("Passwort muss mindestens 8 Zeichen haben");
      return;
    }
    setBusy(true);
    try {
      if (!(await ensureConnected())) return;
      setBusy(false);
      const sent = sendRegister(
        registerForm.username,
        registerForm.password,
        registerForm.email || undefined,
      );
      if (!sent) setError("Verbindung zum Server fehlgeschlagen");
    } catch {
      setBusy(false);
      setError("Verbindung zum Server fehlgeschlagen");
    }
  };

  const handleCreateCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (createForm.name.trim().length < 1) {
      setError("Name erforderlich");
      return;
    }
    if (!(await ensureConnected())) return;
    sendCharacterCreate(createForm.name.trim(), { skinId: createForm.modelId });
    setView("characterSelect");
  };

  const handlePlay = async () => {
    setError("");
    if (!(await ensureConnected())) return;
    setView(isAuthenticated ? "characterSelect" : "login");
  };

  const randomizeAppearance = () => {
    const pick = <T,>(list: T[]): T =>
      list[Math.floor(Math.random() * list.length)];
    setCreateForm((prev) => ({ ...prev, modelId: pick(CHARACTER_MODELS).id }));
  };

  const handleDeleteCharacter = (characterId: string) => {
    if (window.confirm("Charakter wirklich löschen? Bestätige mit OK")) {
      sendCharacterDelete(characterId, "DELETE");
    }
  };

  const notificationBar = notifications.length > 0 && (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        marginBottom: "10px",
      }}
    >
      {notifications.slice(-3).map((n) => (
        <div
          key={n.id}
          className={`cc-error ${n.level === "success" ? "success" : ""}`}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "10px",
          }}
        >
          <span>
            <strong>{n.title}</strong> {n.message}
          </span>
          <button
            type="button"
            onClick={() => removeNotification(n.id)}
            aria-label="Schließen"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );

  // ---------------------------------------------------------------- main

  if (view === "main") {
    return (
      <AuthScreen>
        <div className="cc-panel">
          {notificationBar}
          <div className="cc-form">
            <button
              className="cc-btn cc-btn-primary"
              onClick={handlePlay}
              disabled={busy}
            >
              {busy ? "Verbinde…" : "Mit Charakter spielen"}
            </button>
            <button
              className="cc-btn cc-btn-primary"
              onClick={() => location.assign("/")}
            >
              Charakter wählen
            </button>
            <button
              className="cc-btn cc-btn-ghost"
              onClick={() => location.assign("?training")}
            >
              Training gegen Bot
            </button>
            <button
              className="cc-btn cc-btn-ghost"
              onClick={() => setView("register")}
            >
              Registrieren
            </button>
          </div>
          <div className="cc-link-row cc-connhint">
            <span className={`cc-mini-dot ${isConnected ? "ok" : "off"}`} />
            {isConnected ? "Mit Server verbunden" : "Keine Verbindung"}
            {isAuthenticated ? " · Account: eingeloggt" : ""}
          </div>
        </div>
      </AuthScreen>
    );
  }

  // ---------------------------------------------------------------- login

  if (view === "login") {
    return (
      <AuthScreen>
        <div className="cc-panel">
          {notificationBar}
          <form className="cc-form" onSubmit={handleLogin}>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="user" />
              </span>
              <input
                type="text"
                placeholder="Benutzername"
                value={loginForm.username}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, username: e.target.value })
                }
                required
                minLength={3}
                maxLength={32}
                autoFocus
                autoComplete="username"
              />
            </div>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="lock" />
              </span>
              <input
                type={showLoginPassword ? "text" : "password"}
                placeholder="Passwort"
                value={loginForm.password}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, password: e.target.value })
                }
                required
                minLength={8}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="cc-eye"
                onClick={() => setShowLoginPassword((v) => !v)}
                aria-label={
                  showLoginPassword ? "Passwort verbergen" : "Passwort anzeigen"
                }
              >
                <EyeIcon open={showLoginPassword} />
              </button>
            </div>
            {error && <div className="cc-error">{error}</div>}
            <button
              type="submit"
              className="cc-btn cc-btn-primary"
              disabled={busy}
            >
              {busy ? "Verbinde…" : "Anmelden"}
            </button>
            <button
              type="button"
              className="cc-btn cc-btn-ghost"
              onClick={() => setView("register")}
            >
              Registrieren
            </button>
            <div className="cc-link-row">
              <button
                type="button"
                className="cc-link"
                onClick={() =>
                  setError("Passwort-Reset kommt mit dem nächsten Update.")
                }
              >
                Passwort vergessen?
              </button>
            </div>
          </form>
        </div>
      </AuthScreen>
    );
  }

  // ---------------------------------------------------------------- register

  if (view === "register") {
    return (
      <AuthScreen>
        <div className="cc-panel">
          {notificationBar}
          <form className="cc-form" onSubmit={handleRegister}>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="user" />
              </span>
              <input
                type="text"
                placeholder="Benutzername"
                value={registerForm.username}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, username: e.target.value })
                }
                required
                minLength={3}
                maxLength={32}
                autoFocus
                autoComplete="username"
              />
            </div>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="mail" />
              </span>
              <input
                type="email"
                placeholder="E-Mail (optional)"
                value={registerForm.email}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, email: e.target.value })
                }
                autoComplete="email"
              />
            </div>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="lock" />
              </span>
              <input
                type={showRegisterPassword ? "text" : "password"}
                placeholder="Passwort"
                value={registerForm.password}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, password: e.target.value })
                }
                required
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="cc-eye"
                onClick={() => setShowRegisterPassword((v) => !v)}
                aria-label={
                  showRegisterPassword
                    ? "Passwort verbergen"
                    : "Passwort anzeigen"
                }
              >
                <EyeIcon open={showRegisterPassword} />
              </button>
            </div>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="lock" />
              </span>
              <input
                type={showRegisterPassword ? "text" : "password"}
                placeholder="Passwort bestätigen"
                value={registerForm.confirmPassword}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    confirmPassword: e.target.value,
                  })
                }
                required
                autoComplete="new-password"
              />
            </div>
            {error && <div className="cc-error">{error}</div>}
            <button
              type="submit"
              className="cc-btn cc-btn-primary"
              disabled={busy}
            >
              {busy ? "Verbinde…" : "Konto erstellen"}
            </button>
            <button
              type="button"
              className="cc-btn cc-btn-ghost"
              onClick={() => setView("login")}
            >
              Zurück zum Login
            </button>
          </form>
        </div>
      </AuthScreen>
    );
  }

  // ---------------------------------------------------------------- characters

  if (view === "characterSelect") {
    return (
      <AuthScreen wide>
        <div className="cc-panel wide">
          {notificationBar}
          <div className="cc-head-row">
            <div className="cc-panel-title">
              Charakterauswahl{" "}
              <span className="cc-slotcount">{characters.length}/5</span>
            </div>
            <button
              className="cc-btn cc-btn-ghost"
              onClick={() => setView("characterCreate")}
            >
              Neu erstellen
            </button>
          </div>

          <div className="cc-char-grid">
            {characters.map((char, index) => (
              <div
                key={char.id}
                className={`cc-char-card ${selectedCharacter === char.id ? "selected" : ""}`}
                onClick={() => setSelectedCharacter(char.id)}
                onDoubleClick={() => sendCharacterSelect(char.id)}
              >
                <div className="cc-char-portrait">
                  <CharacterPortrait
                    seed={index}
                    appearance={char.appearance}
                  />
                  <div className="cc-char-level">
                    LV {Math.max(1, Math.floor(char.cash / 10000 + 1))}
                  </div>
                  <div className="cc-char-scanline" />
                </div>
                <div className="cc-char-info">
                  <div className="cc-char-name">{char.characterName}</div>
                  <div className="cc-char-stats">
                    <span className="cc-char-cash">
                      ${char.cash.toLocaleString()}
                    </span>
                    <span>Gang: {char.gangId || "Keine"}</span>
                  </div>
                </div>
              </div>
            ))}

            {characters.length < 5 && (
              <button
                className="cc-char-card cc-char-new"
                onClick={() => setView("characterCreate")}
              >
                <span className="cc-char-plus">+</span>
                <span className="cc-char-newlabel">Neuer Charakter</span>
              </button>
            )}
          </div>

          {characters.length === 0 && (
            <div className="cc-empty">
              Noch kein Charakter — leg deinen ersten an.
            </div>
          )}

          <div className="cc-row" style={{ marginTop: "14px" }}>
            <button
              className="cc-btn cc-btn-primary"
              onClick={() =>
                selectedCharacter && sendCharacterSelect(selectedCharacter)
              }
              disabled={!selectedCharacter}
            >
              Spiel betreten
            </button>
            <button
              className="cc-btn cc-btn-danger"
              onClick={() =>
                selectedCharacter && handleDeleteCharacter(selectedCharacter)
              }
              disabled={!selectedCharacter}
            >
              Löschen
            </button>
            <button
              className="cc-btn cc-btn-ghost"
              onClick={() => setView("main")}
            >
              Zurück
            </button>
          </div>
          <div className="cc-hint">
            Doppelklick auf einen Charakter betritt direkt die Stadt.
          </div>
        </div>
      </AuthScreen>
    );
  }

  // ---------------------------------------------------------------- create character

  return (
    <AuthScreen wide>
      <div className="cc-panel wide">
        {notificationBar}
        <div className="cc-head-row">
          <div className="cc-panel-title">Charakter erstellen</div>
          <div className="cc-head-actions">
            <button
              className="cc-btn cc-btn-ghost"
              onClick={randomizeAppearance}
            >
              Zufällig
            </button>
            <button
              className="cc-btn cc-btn-ghost"
              onClick={() => setView("characterSelect")}
            >
              Zurück
            </button>
          </div>
        </div>

        <div className="cc-create">
          <div className="cc-create-preview">
            <div className="cc-create-frame">
              <CharacterPortrait
                seed={0}
                appearance={{ skinId: createForm.modelId }}
              />
              <div className="cc-char-scanline" />
            </div>
            <div className="cc-create-nameplate">
              {createForm.name.trim() || "UNBENANNT"}
            </div>
            <div className="cc-create-sub">Vorschau</div>
          </div>

          <form className="cc-create-options" onSubmit={handleCreateCharacter}>
            <div className="cc-field">
              <span className="cc-field-icon">
                <FieldIcon name="user" />
              </span>
              <input
                type="text"
                placeholder="Name des Charakters"
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, name: e.target.value }))
                }
                required
                maxLength={32}
                autoFocus
              />
            </div>

            <div className="cc-optgroup">
              <div className="cc-optlabel">Charakter-Modell</div>
              <div className="cc-modelgrid">
                {CHARACTER_MODELS.map((model) => (
                  <button
                    type="button"
                    key={model.id}
                    className={`cc-model ${createForm.modelId === model.id ? "active" : ""}`}
                    onClick={() =>
                      setCreateForm((prev) => ({ ...prev, modelId: model.id }))
                    }
                    title={model.label}
                  >
                    <span className="cc-model-thumb">
                      <CharacterPortrait
                        seed={0}
                        appearance={{ skinId: model.id }}
                      />
                    </span>
                    <span className="cc-model-label">{model.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="cc-error">{error}</div>}
            <button type="submit" className="cc-btn cc-btn-primary">
              Erstellen
            </button>
            <div className="cc-hint">
              Alles kosmetisch — Aussehen ändert keine Werte.
            </div>
          </form>
        </div>
      </div>
    </AuthScreen>
  );
}
