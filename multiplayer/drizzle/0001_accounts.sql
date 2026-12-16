CREATE TABLE passwords (
 identity_key TEXT PRIMARY KEY REFERENCES players(identity_key),
 salt TEXT NOT NULL,
 verifier TEXT NOT NULL,
 version INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
 digest TEXT PRIMARY KEY,
 identity_key TEXT NOT NULL REFERENCES players(identity_key),
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX session_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE login_limits (
 bucket TEXT PRIMARY KEY,
 attempts INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX limit_expiry ON login_limits(expires);
