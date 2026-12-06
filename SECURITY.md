# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | ✅                 |
| < 1.0   | ❌ (Development)   |

## Reporting a Vulnerability

Please report security vulnerabilities privately via:

- **Email**: security@serverbro.de
- **GitHub Security Advisories**: https://github.com/christian-cvo/serverbros-crime-city/security/advisories

Do NOT create public issues for security vulnerabilities.

### Response Timeline

- **Acknowledgment**: Within 48 hours
- **Initial Assessment**: Within 1 week
- **Fix Development**: Within 2 weeks (critical), 4 weeks (high)
- **Release**: As soon as fix is verified

## Security Measures

### Authentication & Authorization
- Argon2id password hashing (memory-hard, configurable)
- JWT session tokens with expiration
- Role-based access control (player, moderator, admin)
- Rate limiting on auth endpoints (100 req/min)
- Secure password requirements (min 8 chars)

### Network Security
- Zod schema validation for ALL network messages
- Sequence numbers prevent replay attacks
- Message size limits (64KB max)
- Rate limiting per connection (100 msg/tick)
- Origin header verification for WebSocket
- No trust in client-provided game state

### Data Protection
- SQLite with WAL mode (atomic transactions)
- Parameterized queries via Drizzle ORM (no SQL injection)
- No PII in logs
- Encrypted password storage
- Configurable data retention

### Infrastructure
- Non-root Docker containers
- Read-only filesystem where possible
- Dropped capabilities (no NET_RAW, no SYS_ADMIN)
- Security headers via Helmet.js
- CSP for HTTP responses
- Secure cookies (HttpOnly, SameSite, Secure)

### Anti-Cheat
- Server-authoritative simulation
- Input validation and sanitization
- Speed/teleport detection via physics bounds
- Integrity checks on critical game state
- No client-side anti-cheat (privacy-respecting)

## Security Checklist for Contributors

- [ ] No secrets in code or config
- [ ] All inputs validated with Zod
- [ ] Parameterized database queries
- [ ] Proper error handling (no info leakage)
- [ ] Rate limiting on new endpoints
- [ ] Authentication checks on admin routes
- [ ] CSP headers for new HTTP routes
- [ ] Secure WebSocket origin checks

## Known Security Considerations

### Development Mode
- `TRUST_PROXY=false` by default
- CORS allows localhost
- Detailed error messages
- Admin monitor enabled

### Production Mode
- `TRUST_PROXY=true` behind reverse proxy
- CORS restricted to configured domains
- Generic error messages
- Admin monitor disabled
- TLS required (HTTPS/WSS)

## Compliance

- **No** external tracking/analytics
- **No** mandatory telemetry
- **No** third-party data sharing
- **GDPR-ready**: Data export, deletion, minimization
- **Self-hosted**: Full data sovereignty

## Contact

Security Team: security@serverbro.de
PGP Key: Available on request