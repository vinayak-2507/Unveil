# Vinayak: Loading and Discover — Third Evaluation

## Run on this or another laptop

1. Install Node.js 20.19 or newer.
2. In the project folder run `npm ci`.
3. Run `npm start` and wait for the startup message.
4. Open http://localhost:3000. Do not use Live Server.

The first start downloads an official MongoDB binary using mongodb-memory-server-core. This package launches a real mongod process with WiredTiger disk storage in `.local/mongodb`; the database is not a mocked JavaScript object or a temporary JSON replacement. Subsequent starts reuse the binary and data. The local database is bound to loopback and is intended for the evaluation, not public hosting. Keep `.local/mongodb` to retain records. Use Ctrl+C to shut down cleanly.

For an existing MongoDB service or Atlas, copy `.env.example` to `.env` and set `MONGO_URI` privately. In that case startup connects to that database instead of starting another one. Never commit the URI. `MONGO_DB` defaults to `unveil`.

## Evaluation mapping

| Parameter | Implementation |
| --- | --- |
| External API | Discover's destination-weather form calls the Express weather endpoint. The server calls Open-Meteo geocoding and current-weather APIs and displays temperature, wind and update time with attribution. Results cache for ten minutes. Not-found, offline and upstream errors have explicit feedback. |
| Node + Express | Express 5 application in server.js with JSON parsing, routes, validation, ownership checks, same-origin write checks and error middleware. Existing teammate endpoints remain available. |
| Express save/fetch local JSON | POST and GET /api/discover/drafts write/read data/discover-drafts.json. Partial text drafts can be saved and continued. Drafts are visible only to their creator. Images are added when publishing. |
| MongoDB CRUD | Published Gems use the official MongoDB Node driver: insertOne, find/findOne, findOneAndUpdate and deleteOne. Discover provides Create, Read, Edit and confirmed Delete. Only the creator can edit/delete; author/ID/creation time cannot be changed by submitted payloads. |

## Published Gem routes

- GET `/api/gems`: fetch published Gems; compatible with Explore/Profile/Leaderboard.
- GET `/api/gems/:id`: fetch a single Gem.
- POST `/api/gems`: authenticated creation with title/location/category/description/image validation.
- PUT `/api/gems/:id`: authenticated creator-only update.
- DELETE `/api/gems/:id`: authenticated creator-only deletion, after UI confirmation.
- POST/GET `/api/discover/drafts`: save/fetch the signed-in user's local JSON drafts.
- GET `/api/discover/weather?city=Delhi`: external weather lookup through Express.

The frontend retains stable UUID `id` values for compatibility with comments/bookmarks and existing pages. MongoDB also stores its native `_id` field internally. Images remain validated JPEG/PNG/WEBP Data URLs, up to 5 MB, within MongoDB's document-size limit.

## Preservation and scope

Existing data/gems.json records are imported without altering the source file. An import ledger prevents duplicate imports, overwriting MongoDB edits, or resurrecting intentionally deleted imported records. Records without an author remain readable but cannot be claimed/edited by another user.

Existing browser-only Gems remain visible; only server-published owned records have management buttons. Likes/bookmarks remain browser-local; submitted comments and teammates' other records remain on the existing JSON routes. Profile, Explore, Guides, Crew and Leaderboard page source is unchanged in this phase. Loading's existing session check is preserved and now runs through Express. Accounts remain in the existing private JSON store; this scope moves published Gems to MongoDB, not every entity.

MongoDB is required for published Gems. A database outage reports an error; the server does not silently switch published records back to JSON. `UNVEIL_GEM_STORE=json` exists only for the original JSON regression tests and is never set by normal startup.

No main merge or GitHub push is required to run these local changes.

## Demo sequence

1. Start the site; show the loading stages and log in/register.
2. Open Create Gem, enter incomplete text, choose Save Draft; load and continue it.
3. Finish validation and publish. Show the Gem after refreshing.
4. Edit it, refresh, and show the updated fields.
5. Sign in with another account: edit/delete controls are absent and unauthorized API writes return 403.
6. Use the Delete confirmation on your own Gem and show it stays deleted.
7. Check weather for a city and identify the external API/provider.
8. Restart the app and show the remaining published Gems persist.

## Checks

`npm test` passes 26 checks covering the original teammate/JSON regressions, synthetic-DOM Discover edit/delete/draft/weather interactions, and real-MongoDB CRUD, ownership, protected fields, private draft JSON, idempotent migration, deletion persistence and a MongoDB process restart. Weather success/not-found/failure checks use deterministic provider responses; a live external request is checked separately when internet access is available. Test databases/accounts use isolated temporary directories.

References: https://expressjs.com/en/5x/starter/installing/ · https://www.mongodb.com/docs/drivers/node/current/crud/ · https://typegoose.github.io/mongodb-memory-server/docs/api/classes/mongo-memory-server/ · https://open-meteo.com/en/docs

A live Open-Meteo request returned current Delhi weather successfully during setup. The loading and signed-in Discover screens were opened in Chrome. Full automated browser control was unavailable; interaction coverage used DOM tests rather than a new full visual/mobile audit.
