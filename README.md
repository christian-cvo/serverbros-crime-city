# Serverbro's: Crime City

**One city. No rules.**

A multiplayer open-world crime survival sandbox, playable in your browser.

[![CI](https://github.com/christian-cvo/serverbros-crime-city/workflows/CI/badge.svg)](https://github.com/christian-cvo/serverbros-crime-city/actions/workflows/ci.yml)
[![Release](https://github.com/christian-cvo/serverbros-crime-city/workflows/Release/badge.svg)](https://github.com/christian-cvo/serverbros-crime-city/actions/workflows/release.yml)
[![Docker](https://img.shields.io/badge/docker-ghcr.io%2Fchristian--cvo%2Fserverbros--crime--city-blue)](https://ghcr.io/christian-cvo/serverbros-crime-city)
[![License](https://img.shields.io/badge/license-UNLICENSED-red)](LICENSE)

## Overview

Serverbro's: Crime City is a top-down open-world crime survival game built for the browser. Experience the thrill of a living city with vehicles, gangs, missions, and a persistent world - all without installing any client software.

### Features

- **Top-Down 2.5D Graphics** - High-resolution sprites with perspective buildings, dynamic lighting, and weather
- **Real-time Multiplayer** - Up to 32 players per server with authoritative server simulation
- **Arcade Vehicle Physics** - top-down drift driving with handbrake turns and vehicle damage
- **Living City** - NPCs with daily routines, traffic systems, police with wanted levels
- **Gang Warfare** - Three factions battling for territory control
- **Mission System** - Story missions, random events, and cooperative multiplayer missions
- **Persistent Economy** - Cash, banking, vehicle/property ownership, player trading
- **Self-Hosted** - Deploy on your own infrastructure via Pelican Panel
- **Browser-Based** - Play instantly at https://scc.serverbro.de

### Starting a session

- Open `/` and choose **Vera, Chris, Nova, Arne or Jules**. Click, tap or press Enter on the character to join the multiplayer room directly. No login, lobby or second confirmation. Press **Esc** to return (first closes the map if open).
- These are guest sessions, not access to a similarly named account. Multiple players may choose the same outfit. To use a persistent character explicitly open `/?konto`. `/?gast` still auto-assigns a guest and `/?training` runs the solo practice game.
- The action renders on the menu are separate from the live arena meshes. The five picks share existing voice banks. Original save IDs still work. Bangers on the menu: [OFL license](apps/client/public/assets/crew/bangers-OFL.txt).
- To test the full flow, serve matching server and client builds on a private, empty test instance. From the repository root run `node tools/crew-start-smoke.cjs http://127.0.0.1:3231` with the instance's local port. An optional last argument is a screenshot directory.

### Arena controls

- One character ID determines the portrait, outfit and voice for everyone, including older saves. Only HUD status is viewer-specific.
- **B** opens the expanded city map. The raised sidewalks include marked parallel parking bays and a separate walking strip. Stop inside the markings for the green parking indicator; **E** sets the parking brake on exit. On foot, **E** also activates nearby supplies and collects cash.
- **V** plays one of 105 German lines in the current character's voice. **Alt+V** calls up the five original Chris radio clips. Both use a shared five-second cooldown and shuffled decks. Only visible players receive the cue; the client downloads the corresponding clip on demand. [Voice credits](apps/client/public/assets/shouts/CREDITS.txt).
- **F3** toggles the local FPS counter below the kill count. The counter measures rendered frames over half-second windows, not server ticks. The setting is remembered per browser.
- Each visible zombie has a directional groan when rising and a short snarl before biting. The three outfits use different [nonverbal edits of Chris’s voice](apps/client/public/assets/walkers/CREDITS.txt). If a clip is unavailable, you still hear a synthesized warning.
- Master volume starts at **30%**. Adjust it at the top left or use **Alt+M** and the arrow keys. **M** mutes/restores sound. Preferences are stored in this browser, not the room.

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker (for production)

### Development

```bash
# Clone repository
git clone https://github.com/christian-cvo/serverbros-crime-city.git
cd serverbros-crime-city

# Install dependencies
pnpm install

# Copy environment config
cp .env.example .env

# Start development servers
pnpm dev
```

This starts:
- Game server at http://localhost:3000
- Client dev server at http://localhost:5173

### Docker Development

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f game-server
```

### Production Deployment

#### Via Pelican Panel (Recommended)

1. Download the egg: `pelican/egg-serverbros-crime-city.json`
2. Import in Pelican Panel → Nests → Import Egg
3. Create a new server with the egg
4. Configure environment variables
5. Start server
6. Configure reverse proxy (Nginx Proxy Manager) for your domain
7. Access at your domain

#### Manual Docker

```bash
# Build image
docker build -t ghcr.io/christian-cvo/serverbros-crime-city:latest .

# Run container
docker run -d \
  --name scc-server \
  -p 3000:3000 \
  -e PUBLIC_URL=https://your-domain.com \
  -e PUBLIC_HOST=your-domain.com \
  -e ALLOWED_ORIGINS=https://your-domain.com \
  -e TRUST_PROXY=true \
  -v scc-data:/app/data \
  ghcr.io/christian-cvo/serverbros-crime-city:latest
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser Client                         │
│  React UI + Phaser 3 Game Engine + Colyseus.js Client      │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS/WSS
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    Nginx Reverse Proxy                      │
│              TLS Termination + WebSocket Proxy              │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP/WS
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Pelican Wings + Docker                     │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Game Server (Node.js)                  │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │   │
│  │  │ Express │ │ Colyseus│ │ Physics │ │ SQLite  │   │   │
│  │  │  HTTP   │ │  Rooms  │ │ Engine  │ │  (WAL)  │   │   │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Tech Stack

| Component | Technology |
|-----------|------------|
| Language | TypeScript (Strict Mode) |
| Game Engine | Phaser 3 (WebGL) |
| Multiplayer | Colyseus (WebSocket) |
| Server Runtime | Node.js LTS |
| HTTP Server | Express |
| UI Framework | React 18 |
| Build Tool | Vite |
| Package Manager | pnpm (Monorepo) |
| Database | SQLite (WAL Mode) |
| ORM | Drizzle ORM |
| Validation | Zod |
| Containerization | Docker |
| Panel | Pelican Panel |
| CI/CD | GitHub Actions |

## Project Structure

```
serverbros-crime-city/
├── apps/
│   ├── client/          # React + Phaser browser client
│   └── server/          # Node.js + Colyseus game server
├── packages/
│   ├── shared/          # Shared constants, math utilities
│   ├── protocol/        # Network message schemas (Zod)
│   ├── physics/         # Shared physics engine (client prediction + server auth)
│   └── content-schema/  # Data-driven content definitions
├── assets/              # Game assets (sprites, audio, etc.)
├── maps/                # Tiled map files
├── content/             # JSON content definitions
├── pelican/             # Pelican Panel egg definition
├── docker/              # Docker configuration
├── .github/workflows/   # CI/CD pipelines
└── docs/                # Documentation
```

## Development

### Commands

```bash
# Development
pnpm dev                 # Start both client and server
pnpm dev:client          # Client only (Vite)
pnpm dev:server          # Server only (tsx watch)

# Building
pnpm build               # Build all packages
pnpm build:client        # Build client
pnpm build:server        # Build server

# Testing
pnpm test                # Run all tests
pnpm test:unit           # Unit tests (Vitest)
pnpm test:e2e            # E2E tests (Playwright)

# Code Quality
pnpm lint                # ESLint
pnpm format              # Prettier format
pnpm format --check      # Check formatting

# Database
pnpm db:generate         # Generate migrations
pnpm db:migrate          # Run migrations
pnpm db:studio           # Open Drizzle Studio

# Docker
pnpm docker:build        # Build production image
pnpm docker:push         # Push to GHCR
```

### Adding Content

Content is data-driven. Add new vehicles, weapons, missions, etc. in `content/`:

```json
// content/vehicles/my_car.json
{
  "id": "my_car",
  "name": "My Custom Car",
  "category": "sports",
  "physics": { "mass": 1200, "maxSpeed": 220, ... },
  "spriteSheet": "vehicles/my_car.png",
  "price": 50000
}
```

Run validation: `pnpm content:validate`

## Pelican Panel Integration

The included egg (`pelican/egg-serverbros-crime-city.json`) provides:

- Automatic Docker image pulls from GHCR
- Configurable environment variables
- Persistent data volume for SQLite database
- Health checks for server monitoring
- Console commands for administration
- Backup/restore support

### Admin Console Commands

| Command | Description |
|---------|-------------|
| `help` | Show all commands |
| `status` | Server status |
| `players` | List online players |
| `kick <name>` | Kick a player |
| `ban <name> [duration] [reason]` | Ban a player |
| `unban <name>` | Unban a player |
| `announce <message>` | Server-wide announcement |
| `save` | Save world state |
| `backup` | Create database backup |
| `teleport <name> <x> <y>` | Teleport player |
| `give <name> <item> [qty]` | Give item |
| `money <name> <amount> [cash\|bank]` | Modify money |
| `spawn <type> [x] [y]` | Spawn entity |
| `weather <type>` | Change weather |
| `time <0-24>` | Set time of day |
| `shutdown` | Graceful shutdown |

## Reverse Proxy Configuration

### Nginx Proxy Manager

1. Create Proxy Host
2. Domain: `scc.yourdomain.com`
3. Scheme: `http`
4. Forward Hostname/IP: Your server IP
5. Forward Port: `3000` (or Pelican assigned port)
6. ✅ WebSocket Support
7. ✅ Force SSL
8. ✅ HTTP/2 Support
9. SSL: Let's Encrypt

### Manual Nginx

```nginx
server {
    listen 443 ssl http2;
    server_name scc.yourdomain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

## License

UNLICENSED - All rights reserved.

## Links

- **Game**: https://scc.serverbro.de
- **Repository**: https://github.com/christian-cvo/serverbros-crime-city
- **Docker**: https://ghcr.io/christian-cvo/serverbros-crime-city
- **Issues**: https://github.com/christian-cvo/serverbros-crime-city/issues

---

**Serverbro's: Crime City** - *One city. No rules.*
