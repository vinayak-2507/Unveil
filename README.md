# Third-evaluation update — Loading and Discover

The current work branch adds Express, real local MongoDB CRUD for published Gems, private JSON drafts and external destination weather. Run `npm ci` once, then `npm start`. The first start downloads MongoDB; later starts reuse the local database. See [THIRD-EVALUATION.md](THIRD-EVALUATION.md) for setup, route details, preservation rules and the demonstration. The earlier group-integration notes below describe the second-evaluation baseline; published Gems now use MongoDB instead of JSON.

# Unveil

Unveil is a multi-page travel discovery project with a shared local Node.js server.

## Run

Use Node.js 20 or newer. Run `npm start` in the project folder, then open http://localhost:3000. Install dependencies with `npm ci` before the first start. HTML files must be served by this server for form submissions and account sessions to work.

If port 3000 is occupied, stop the previous preview or run `PORT=3002 npm start` and open http://localhost:3002. For browser testing without changing your project data, set `UNVEIL_DATA_DIR` to a separate folder.

## Pages

- `index.html`: staged loading, registration, login and returning-session detection.
- `discover.html`: create Gems with validated image uploads, persistent feed, comments, search, likes and bookmarks.
- `explore.html`: featured discoveries, shared submitted Gems, search and category filters, details, likes, saved Gems and a Leaflet map. Optional coordinates place submitted Gems on the map.
- `guides.html`: create and save Guides; filter by destination, category, duration or text, sort, and open details.
- `profile.html`: logged-in identity, edit profile, logout, recent Gems and saved Gems.
- `leaderboard.html`: period filters for registered explorers' submitted Gems, labelled featured examples, and community-crew links.
- `crew.html`: validated trip creation, dates and member limits, plus persistent account-aware join/leave membership.

## Data

Submissions save in `data/gems.json`, `data/comments.json`, `data/guides.json` and `data/crews.json`. Server validation runs before saving; writes are serialized and replace the file only after a complete temporary file has been written. Damaged JSON is preserved and produces an error rather than being overwritten.

Registration and profile data save to `data/users.json`, which is ignored by Git and is never served as a public file. Passwords use salted scrypt hashes. Login uses an HttpOnly cookie and a server-side session lasting up to 24 hours. Restarting the server invalidates sessions; sign in again with the same saved account. This is a local college-project demonstration, not a production deployment.

A verified browser-only account from the earlier prototype can be moved to this server on its first successful login. Existing browser Gems remain visible on Discover without automatic migration. Browser-only account records are preserved. Existing SQLite databases from separate teammate deployments are not imported by this integration.

Likes and bookmarks are browser-local. Shared submitted Gems use matching IDs on Discover, Explore and Profile. Featured Explore sample saves also appear in Profile and can be removed there. Legacy saved-state keys remain supported. Leaderboard counts use server submissions by registered accounts, not the viewer's browser-local likes. Sample images, map tiles and Leaflet require internet access; cards and filtering remain usable when the map cannot load. Location names are not sent to a third-party geocoder automatically. Live location starts only after clicking its button and allowing the browser permission. It displays straight-line distances, not directions. Location coordinates are not saved by the app; map tile requests may reveal the displayed map area to OpenStreetMap. Stop the feature to end the watcher.

## Checks

Run `npm test` for the 15-test API/persistence/location integration suite. `npm run preview` starts the same full server as `npm start`. See `INTEGRATION-REVIEW.md` for source branches, integration decisions, browser checks and the proposed merge plan.
