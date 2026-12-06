# Contributing to Serverbro's: Crime City

Thank you for your interest in contributing! This document outlines the process and standards for contributions.

## Code of Conduct

- Be respectful and inclusive
- Focus on constructive feedback
- No harassment or discrimination
- Follow the project's security guidelines

## Getting Started

### Prerequisites
- Node.js 20+
- pnpm 9+
- Git

### Setup
```bash
git clone https://github.com/christian-cvo/serverbros-crime-city.git
cd serverbros-crime-city
pnpm install
cp .env.example .env
pnpm dev
```

## Development Workflow

### Branch Strategy
- `main` - Stable releases only
- `develop` - Integration branch
- `feature/*` - New features
- `fix/*` - Bug fixes
- `docs/*` - Documentation
- `release/*` - Release preparation

### Commit Messages
Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>[scope]: <description>

[optional body]

[optional footer]
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `security`

Examples:
```
feat(vehicle): add handbrake drift mechanics
fix(network): prevent packet replay attacks
docs(readme): update docker deployment guide
```

### Pull Requests
1. Target `develop` branch
2. Clear title and description
3. Link related issues
4. Include tests for new functionality
5. Update documentation if needed
6. Ensure CI passes

## Coding Standards

### TypeScript
- Strict mode enabled
- No `any` types (use `unknown` if needed)
- Explicit return types for public functions
- Prefer `interface` over `type` for objects
- Use `const` assertions for literal types

### Testing
- Unit tests for pure logic (Vitest)
- Integration tests for API endpoints
- E2E tests for critical user flows (Playwright)
- Aim for >80% coverage on new code

### Documentation
- JSDoc for public APIs
- Update README for user-facing changes
- Update ARCHITECTURE.md for structural changes
- Comment complex algorithms

## Content Contributions

Game content (vehicles, weapons, missions, etc.) is defined in JSON files under `content/`.

### Adding Content
1. Create JSON file in appropriate `content/` subdirectory
2. Follow schema in `packages/content-schema/src/index.ts`
3. Validate: `pnpm content:validate`
4. Add assets to `assets/`
5. Test in-game

### Asset Guidelines
- Sprites: 128x128 base, power-of-2 dimensions
- Use SVG sources where possible
- Optimize PNG/WebP
- Consistent art style (top-down retro crime aesthetic)
- Document licenses for external assets

## Issue Reporting

### Bug Reports
Include:
- Steps to reproduce
- Expected vs actual behavior
- Screenshots/logs
- Environment (OS, browser, version)
- Minimal reproduction case

### Feature Requests
Include:
- Use case / problem statement
- Proposed solution
- Alternatives considered
- Implementation complexity estimate

## Security

See [SECURITY.md](SECURITY.md) for vulnerability reporting and security practices.

## License

By contributing, you agree that your contributions will be licensed under the project's license (UNLICENSED - All rights reserved).

## Questions?

- Open a GitHub Discussion
- Join our Discord (link in README)
- Email: dev@serverbro.de