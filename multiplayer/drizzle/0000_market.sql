CREATE TABLE players (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 identity_key TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL,
 name_key TEXT NOT NULL UNIQUE,
 cash INTEGER NOT NULL CHECK(cash >= 0),
 saved INTEGER NOT NULL,
 missions TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE shops (
 id TEXT PRIMARY KEY,
 owner INTEGER NOT NULL REFERENCES players(id),
 level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 3),
 price INTEGER,
 rev INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE deals (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 shop TEXT NOT NULL REFERENCES shops(id),
 buyer INTEGER NOT NULL REFERENCES players(id),
 seller INTEGER NOT NULL REFERENCES players(id),
 author INTEGER NOT NULL,
 price INTEGER NOT NULL,
 status TEXT NOT NULL,
 rev INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_active ON deals(shop,buyer) WHERE status='open';
--> statement-breakpoint
CREATE INDEX inbox ON deals(seller,status,rev);
--> statement-breakpoint
CREATE INDEX outbox ON deals(buyer,status,rev);
--> statement-breakpoint
CREATE TABLE turns (rev INTEGER PRIMARY KEY, ts INTEGER NOT NULL);
