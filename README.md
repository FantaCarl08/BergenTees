# B-Town

[Play B-Town on btown.no](https://btown.no/). Choose a public player name after signing in. All players share the same 1,003 businesses in Bergen. List a business at a fixed price, send a private bid or negotiate a counteroffer. All balances and prices are fictional.

## Deployment

GitHub Pages serves the landing page at btown.no. Its sign-in link takes players to the B-Town Online Worker, which serves the multiplayer game on the same origin as the market API. The game requires authenticated visitor identity from the hosting platform. Do not run this Worker on a host that forwards client-supplied identity headers. The D1 binding is DB. Database records are not in this repository.

The deployed Worker is managed separately. The multiplayer folder mirrors its server source, game HTML, migration and tests. The matching game.js, bergen.json and favicon.svg are at the repository root. The root index.html is the Worker’s login.html. GitHub Pages cannot run server code. Changing the mirror alone does not deploy the Worker.

## Testing

In a temporary directory copy the contents of multiplayer, the three shared files and the root index.html (renamed login.html). Create .openai/hosting.json with the target Site project ID and D1 binding. Run `node build.mjs` and `node test.mjs` with Node 24. Tests run in memory, never against the live database.

## Map data

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provided the map and business data. The derived database [bergen.json](bergen.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). It covers part of central Bergen and may contain missing or outdated places.
