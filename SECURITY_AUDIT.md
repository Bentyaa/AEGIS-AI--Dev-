# Security Audit
Least-privilege bot (no Administrator, Guilds+GuildMessages only), L3 approval hash-bound single-use anti-self-approve, kill switch, guild isolation, OAuth allowlist+state+CSRF+httpOnly session, secrets env-only + secret scan in lint, rate limit API, injection guard, no auto destructive moderation, EVOSTATE untouched.
Residual: token passed via chat historically (rotate when Bent says stable), credential-like message in AEGIS Dev #general deletion unconfirmed, dashboard read endpoints rely on API key/session configuration.
