# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Prefer hardware WebGPU for the Three.js arena, with automatic WebGL 2 fallback at launch and after device loss. Add reversible resolution scaling, a renderer readout on F3 and a local comparison at `/?benchmark`.
- Six spatial zombie vocal cues made from Chris’s voice, with per-outfit groans and short bite warnings.
- Initial project structure with monorepo setup
- TypeScript strict mode configuration
- Shared packages: constants, math utilities (Vec2, AABB)
- Network protocol with Zod validation (client/server messages)
- Physics engine with vehicle simulation and collision detection
- Content schema system for data-driven game content
- Game server with Express + Colyseus
- Lobby room for authentication and character management
- Game room with physics simulation and entity synchronization
- SQLite database with Drizzle ORM schema
- Authentication system with Argon2id password hashing
- JWT-based session management
- React + Phaser 3 browser client
- Main menu with login/register/character selection
- HUD with health, armor, stamina, cash, wanted level
- Minimap rendering
- Chat system with channels
- Docker multi-stage build
- Pelican Panel egg definition
- GitHub Actions CI/CD pipelines
- Comprehensive documentation

### Changed

- Separate game session, scene and presentation lifetimes. Support cancellation without disconnecting an existing account room.
- Build the monorepo topologically. Check all workspaces, the Pelican v3 egg and an isolated two-player browser duel in CI.

### Deprecated

- N/A

### Removed

- N/A

### Fixed

- Preserve pointer capture for repeated shots with the focus button held.
- Wait for complete SQLite backups and close multiplayer transports before closing the database.

### Security

- Require an active administrator for administrative routes and stop logging lobby join options.
- Remove unused server integrations and update production and test dependencies.
- Argon2id password hashing
- Zod schema validation for all network messages
- Rate limiting on HTTP endpoints
- Helmet.js security headers
- CORS configuration
- SQL injection prevention via parameterized queries

## [0.1.0] - 2026-XX-XX

### Added

- Initial release
- Basic multiplayer framework
- Character system
- Vehicle physics
- World simulation
