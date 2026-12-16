# B-Town

[Play B-Town on btown.no](https://btown.no/). Sign in or register with a public username and a B-Town password. All players share the same 1,003 businesses in Bergen. List a business at a fixed price, send a private bid or negotiate a counteroffer. All balances and prices are fictional.

## Deployment

GitHub Pages at btown.no takes visitors directly to the public B-Town Worker. The login form, account creation and market operate on its HTTPS origin. GitHub Pages cannot run server code. The Site is deployed separately. To reproduce the source, copy the contents of multiplayer along with game.js, terrain.js, bergen.json and favicon.svg from the repository root.

The Worker uses D1 binding DB for market data, salted password verifiers and expiring server-side sessions. Each session cookie is HttpOnly and Secure. There is no email or password recovery. The old hosted sign-in is used only as proof of ownership when setting the first password for a pre-existing player. Keep this on the original Site and never trust unverified identity headers from clients. Preserve the migrations and apply them in order. No player data is included in this mirror.

## Testing

Use a temporary copy as described above. Create .openai/hosting.json with the target Site project ID and D1 binding. Run `node build.mjs` and `node test.mjs` with Node 24. Tests run in memory, never against the live database.

## Map data

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provided the map and business data. The derived database [bergen.json](bergen.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). It covers part of central Bergen and may contain missing or outdated places.

The Byfjellene view uses representative mountain positions from [Kartverket’s place name register](https://api.kartverket.no/stedsnavn/v1/) and simplified terrain from [Mapzen elevation tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) © Kartverket. The elevation bands start at 90, 145, 205, 275, 355, 445, 545 and 620 metres. Summit symbols are illustrative. The viewpoint Fløyen is shown separately from Fløyfjellet. Park and inner coastline geometry in [terrain.js](terrain.js) is derived from OpenStreetMap under ODbL 1.0. The terrain layer is for gameplay only.
