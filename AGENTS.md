# AGENTS.md

This file defines the development standards, workflows, and conventions for AI agents working on this project.

## Project Overview

**Serverbro's: Crime City** - A top-down open-world multiplayer crime game built with TypeScript, Phaser 3, Colyseus, and React.

## Development Standards

### Code Style
- **TypeScript Strict Mode** - Always enabled, no `any` types
- **ESLint + Prettier** - Run before commits
- **Conventional Commits** - `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`
- **Semantic Versioning** - MAJOR.MINOR.PATCH
- **Small Functions** - Single responsibility, max 50 lines
- **Explicit Types** - No implicit `any`, prefer interfaces over type aliases

### Architecture Principles
- **Modular Monolith** - Single deployable unit, logical separation
- **Server-Authoritative** - Client predicts, server validates
- **Data-Driven** - Content in JSON, validated by Zod schemas
- **Shared Physics** - Same simulation on client (prediction) and server (authoritative)
- **Interest Management** - Only sync relevant entities to each client

### Package Structure
```
packages/
├── shared/          # Constants, math, utilities (no external deps)
├── protocol/        # Network message schemas (Zod)
├── physics/         # Physics engine (shared client/server)
└── content-schema/  # Game content definitions (Zod)
```

## Workflows

### Feature Development
1. Create feature branch from `develop`
2. Implement feature with tests
3. Run `pnpm lint && pnpm test`
4. Create PR with conventional commit messages
5. Code review required
6. Squash merge to `develop`

### Release Process
1. Create release branch from `develop`
2. Version bump: `pnpm version <major|minor|patch>`
3. Update CHANGELOG.md
4. Tag release: `git tag v1.0.0`
5. GitHub Actions builds and publishes Docker image
6. Create GitHub Release with assets
7. Merge to `main`

### Database Changes
1. Modify schema in `apps/server/src/database/schema.ts`
2. Generate migration: `pnpm db:generate`
3. Review generated SQL
4. Apply in development: `pnpm db:migrate`
5. Include migration in PR

### Content Changes
1. Add/modify JSON in `content/`
2. Validate: `pnpm content:validate`
3. Schema in `packages/content-schema/src/index.ts`
4. Content loaded at server startup

## Agent Conventions

### When Implementing Features
- **Complete implementations** - No stubs or TODOs in production code
- **Error handling** - All paths covered, meaningful messages
- **Validation** - Input validated at boundaries (Zod schemas)
- **Logging** - Structured logs with context (Winston)
- **Tests** - Unit tests for logic, integration for API

### File Organization
- One class/component per file
- Co-locate tests (`*.test.ts`)
- Barrel exports in `index.ts`
- Private helpers prefixed with `_`

### Network Protocol
- All messages validated with Zod
- Sequence numbers for input ordering
- Client sends inputs, server sends state
- Delta compression for entity updates
- Protocol version in handshake

### Physics
- Fixed timestep (1/30s)
- Deterministic simulation
- Broad phase: Spatial hash
- Narrow phase: SAT for OBB, circle vs AABB
- Collision response: Impulse-based with friction

### Database
- SQLite WAL mode
- Drizzle ORM for type-safe queries
- Migrations for schema changes
- Indexes on foreign keys
- Soft deletes where appropriate

## Quality Gates

### Pre-commit
- `pnpm lint` passes
- `pnpm format --check` passes
- `pnpm test:unit` passes

### CI Pipeline
1. Lint & TypeCheck
2. Unit Tests
3. Build all packages
4. Docker build
5. Security scan (Trivy)
6. Dependency review

### Release Requirements
- All CI checks pass
- CHANGELOG updated
- Version bumped
- Docker image published
- GitHub Release created

## Security Guidelines

- **Never** commit secrets, tokens, or credentials
- **Always** validate network messages with Zod
- **Use** parameterized queries (Drizzle)
- **Hash** passwords with Argon2id
- **Rate limit** authentication endpoints
- **Sanitize** all user input
- **CSP** headers for HTTP responses
- **Secure** cookies with HttpOnly, SameSite

## Performance Targets

- **Server**: 30 Hz tick, < 16ms per tick at 32 players
- **Client**: 60 FPS at 1080p on modern hardware
- **Network**: < 100KB/s per player
- **Memory**: < 512MB server, < 200MB client
- **Database**: < 10ms query latency

## Documentation

- Update README for user-facing changes
- Update ARCHITECTURE.md for structural changes
- Document API changes in NETWORK_PROTOCOL.md
- Add JSDoc for public APIs
- Keep AGENTS.md current

## Communication

- **German** for user-facing text
- **English** for code, comments, documentation
- **Direct** communication - no unnecessary pleasantries
- **Action-oriented** - implement, don't just plan