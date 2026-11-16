# Vinayak — Loading and Discover, second evaluation

## Run

Use Node.js 20 or newer. From this project folder, run `npm start`, then open http://localhost:3000. No package installation is needed. Double-clicking an HTML file or using a static-only preview will not run the JSON-saving endpoints.

## Your contribution

- Loading: four stages, progress from 0 to 100, transition to registration or Discover based on the existing session, responsive styles, reduced-motion handling. Progress is now exposed as an accessible progress indicator; reduced-motion users receive a shorter sequence.
- Discover: linked navigation, validated Create Gem form, optional JPG/PNG/WEBP image up to 5 MB, image preview, immediate feed updates, search, likes, bookmarks, and comments.
- Create Gem sends a POST request to `/api/gems`. The server validates fields and saves the record, ID, timestamp, and optional image to `data/gems.json` before returning success.
- Comments send a POST request to `/api/comments` and save to `data/comments.json`, associated with their stable Gem ID.
- Refresh loads server Gems and comments. Existing browser Gems are still displayed without overwriting or deleting them. They are not automatically migrated into the JSON file. Likes and bookmarks continue to use browser storage.
- Failed submissions preserve entered text. The server serializes writes and replaces files only after a complete temporary file has been written. Invalid JSON is reported and preserved rather than overwritten.

## Evaluation demonstration

1. Start the server and open `/` to show loading, then register/log in using the existing prototype flow.
2. Open Discover and submit an empty Create Gem form to demonstrate inline validation.
3. Enter a valid title (3–80), location (2–120), category, and description (20–1000); optionally choose an image. Submit.
4. Show the new card and inspect `data/gems.json` in the editor.
5. Search for its title, like/bookmark it, and add a comment. Show `data/comments.json`.
6. Refresh and restart the server to demonstrate persistence.
7. Follow navigation to the other project pages. Teammate integration is a separate phase.

## Checks performed

- Five automated API tests pass: invalid input, concurrent writes and restart persistence, comment JSON saving, corrupted-file preservation, public-page serving/private-file isolation.
- Browser: loading-to-registration transition; accessible loading progress; empty Gem validation; valid Gem save and feed insertion; comment submission; search; likes/bookmarks after refresh; Gem form retains inputs when file saving fails and succeeds on retry after repair.
- Discover tested at 390×844 and 1366×768: no horizontal page overflow. Mobile form opens and its existing scrollable layout remains usable. Loading and its transition were also checked at mobile width.
- Existing JavaScript syntax checks and Git whitespace check pass.

## Scope and integration notes

This work is based on evaluation-base commit d157dcbe998430d9727c79f9db19494852f2ad27. The tested changes have now been applied to the original Unveil-HTML checkout on vinayak-work. A backup/evaluation-base-before-discover-20261116 branch preserves the starting point. The changes are committed on the personal work branch for GitHub publication. main and evaluation-base are unchanged.

Only index.html, discover.html, assets/js/app.js, the new server, package metadata, data files, tests, and this document change. Explore, Guides, Profile, Leaderboard, CSS, and registration logic retain their baseline versions.

Registration remains the existing browser-only prototype and is outside this phase. Teammates' APIs and server files have not been merged. External sample images still need internet access. The JSON writer is designed for one local server process for the college demonstration; backend authentication and deployment remain group integration work.

## Group integration update

The later group-integration branch connects registration/login to the shared server and adds Explore, Guides, Profile, Leaderboard and Crew behavior. Refer to README.md and INTEGRATION-REVIEW.md for current behavior; the earlier browser-only registration scope notes above describe the Vinayak-only checkpoint.
