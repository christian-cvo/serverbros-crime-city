// Main Menu Component

import { useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { sendAuthenticate, sendRegister, sendCharacterSelect, sendCharacterCreate, sendCharacterDelete, connectToServer } from '../network/colyseusClient';

export function MainMenu() {
  const { state, characters, isConnected } = useGameStore();
  const [view, setView] = useState<'main' | 'login' | 'register' | 'characterSelect' | 'characterCreate'>('main');
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [registerForm, setRegisterForm] = useState({ username: '', password: '', email: '', confirmPassword: '' });
  const [createForm, setCreateForm] = useState({ name: '', skinId: 'default' });
  const [error, setError] = useState('');
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await connectToServer();
      // Wait a bit for connection
      await new Promise(r => setTimeout(r, 500));
      sendAuthenticate(loginForm.username, loginForm.password);
    } catch (err) {
      setError('Connection failed');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (registerForm.password !== registerForm.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    sendRegister(registerForm.username, registerForm.password, registerForm.email);
  };

  const handleCreateCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (createForm.name.length < 1) {
      setError('Name required');
      return;
    }
    sendCharacterCreate(createForm.name, { skinId: createForm.skinId });
  };

  const handleSelectCharacter = (characterId: string) => {
    sendCharacterSelect(characterId);
  };

  const handleDeleteCharacter = (characterId: string) => {
    if (window.confirm('Type DELETE to confirm character deletion')) {
      sendCharacterDelete(characterId, 'DELETE');
    }
  };

  if (view === 'main') {
    return (
      <div className="main-menu">
        <div className="menu-header">
          <h1 className="menu-title">Serverbro's: Crime City</h1>
          <p className="menu-slogan">One city. No rules.</p>
        </div>
        <div className="menu-server-info">
          <span>Status: {isConnected ? '🟢 Connected' : '🔴 Disconnected'}</span>
          <span>Players: {characters.length}/32</span>
        </div>
        <div className="menu-buttons">
          <button className="menu-btn primary" onClick={() => setView('characterSelect')}>
            Play
          </button>
          <button className="menu-btn secondary" onClick={() => setView('login')}>
            Login
          </button>
          <button className="menu-btn secondary" onClick={() => setView('register')}>
            Register
          </button>
          <button className="menu-btn secondary" onClick={() => window.open('https://github.com/christian-cvo/serverbros-crime-city', '_blank')}>
            GitHub
          </button>
        </div>
        <div className="menu-footer">
          v0.1.0-alpha | https://scc.serverbro.de
        </div>
      </div>
    );
  }

  if (view === 'login') {
    return (
      <div className="auth-form">
        <h2>Login</h2>
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={loginForm.username}
              onChange={e => setLoginForm({ ...loginForm, username: e.target.value })}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={loginForm.password}
              onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
              required
            />
          </div>
          {error && <div className="form-error">{error}</div>}
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Login</button>
            <button type="button" className="btn btn-secondary" onClick={() => setView('main')} style={{ flex: 1 }}>Back</button>
          </div>
        </form>
      </div>
    );
  }

  if (view === 'register') {
    return (
      <div className="auth-form">
        <h2>Register</h2>
        <form onSubmit={handleRegister}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={registerForm.username}
              onChange={e => setRegisterForm({ ...registerForm, username: e.target.value })}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Email (optional)</label>
            <input
              type="email"
              value={registerForm.email}
              onChange={e => setRegisterForm({ ...registerForm, email: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={registerForm.password}
              onChange={e => setRegisterForm({ ...registerForm, password: e.target.value })}
              required
              minLength={8}
            />
          </div>
          <div className="form-group">
            <label>Confirm Password</label>
            <input
              type="password"
              value={registerForm.confirmPassword}
              onChange={e => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
              required
            />
          </div>
          {error && <div className="form-error">{error}</div>}
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Register</button>
            <button type="button" className="btn btn-secondary" onClick={() => setView('main')} style={{ flex: 1 }}>Back</button>
          </div>
        </form>
      </div>
    );
  }

  if (view === 'characterSelect') {
    return (
      <div className="auth-form" style={{ maxWidth: '800px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>Select Character</h2>
          <button className="btn btn-primary" onClick={() => setView('characterCreate')}>Create New</button>
        </div>
        {characters.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            No characters yet. Create your first character!
          </div>
        ) : (
          <div className="character-list">
            {characters.map(char => (
              <div
                key={char.id}
                className={`character-card ${selectedCharacter === char.id ? 'selected' : ''}`}
                onClick={() => setSelectedCharacter(char.id)}
              >
                <div className="character-name">{char.characterName}</div>
                <div className="character-stats">
                  <span>Level {Math.max(1, Math.floor((char.cash / 10000) + 1))}</span>
                  <span>${char.cash.toLocaleString()}</span>
                  <span>Gang: {char.gangId || 'None'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => selectedCharacter && handleSelectCharacter(selectedCharacter)}
            disabled={!selectedCharacter}
          >
            Enter Game
          </button>
          <button
            className="btn btn-danger"
            style={{ flex: 1 }}
            onClick={() => selectedCharacter && handleDeleteCharacter(selectedCharacter!)}
            disabled={!selectedCharacter}
          >
            Delete
          </button>
          <button className="btn btn-secondary" onClick={() => setView('main')}>Back</button>
        </div>
      </div>
    );
  }

  if (view === 'characterCreate') {
    return (
      <div className="auth-form">
        <h2>Create Character</h2>
        <form onSubmit={handleCreateCharacter}>
          <div className="form-group">
            <label>Character Name</label>
            <input
              type="text"
              value={createForm.name}
              onChange={e => setCreateForm({ ...createForm, name: e.target.value })}
              required
              maxLength={32}
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Appearance</label>
            <select value={createForm.skinId} onChange={e => setCreateForm({ ...createForm, skinId: e.target.value })}>
              <option value="default">Default</option>
              <option value="skin_1">Skin 1</option>
              <option value="skin_2">Skin 2</option>
            </select>
          </div>
          {error && <div className="form-error">{error}</div>}
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Create</button>
            <button type="button" className="btn btn-secondary" onClick={() => setView('characterSelect')} style={{ flex: 1 }}>Back</button>
          </div>
        </form>
      </div>
    );
  }

  return null;
}