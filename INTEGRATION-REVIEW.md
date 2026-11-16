# Unveil group integration review

## Starting points and recovery

The combined implementation starts from Vinayak's pushed commit `da9ab18`, including the multipage conversion and all loading/Discover work. Work is isolated on `group-integration-second-evaluation`.

Recovery branches in the original VS Code checkout:

- `backup/evaluation-base-before-group-integration-20261116`: `d157dcb`.
- `backup/main-before-group-integration-20261116`: remote main at `8158802`.

No merge or push to main is part of this integration. No teammate branch is rewritten.

## Branch audit and disposition

| Branch | Audited tip | Disposition |
| --- | --- | --- |
| vinayak-work | da9ab18 | Integration foundation; retain loading, Discover validation, image uploads, JSON saving, comments and browser interactions. |
| evaluation-base | d157dcb | Preserved recovery point; not changed during preparation. |
| arjit-profile-guide | c16c62b | Already in the foundation; preserve Profile/Guides structure. |
| arjit-travel-guides | 6b5d3e5 | Adapt Guides JSON API and schema into the common server; connect the previously disconnected Create Guide form, filters and details. Retain the existing multipage design instead of applying the branch's global stylesheet. Carry over the non-test Manali guide; exclude two records explicitly named Test Guide/API Test Guide. |
| shivaas-explore | a0904e6 | Already in the foundation. |
| shivaas-explore-evaluation2 | 2ae302a | Port Explore interactions, details, filtering, map styles and submitted Gems loading. Reuse Vinayak's validated Gem form and common API instead of the older monolithic form/server. Correct missing coordinates being interpreted as zero, duplicate map initialization and unguarded storage. |
| sanskriti-profile-guide | 73913ec | Port server registration/login, profile identity and logout into the current loading/registration UI. Save accounts as hashed local JSON to match evaluation requirements; use one cookie session instead of incompatible loggedInUser/unveil_session clients. Preserve profile editing and correct Leaderboard ranks/heading without malformed older markup. |
| registration | 7846ff6 | Covered by the later Sanskriti branch; do not integrate twice. |
| preksha-profile-guide | 9d9fb5c | Reviewed. Its pending content changes include invalid unquoted property names and a malformed value in an old monolithic map block. Do not copy these regressions; preserve the equivalent valid Explore data and the current Discover feed. |
| main | 8158802 | Diverges from the multipage foundation; its useful registration changes are covered by the later Sanskriti branch. Review final reconciliation separately before any main merge. |

This is a selective feature integration, not a series of blind Git merges. Older branch heads will not all become ancestors merely because their functionality has been ported. The table records what was used and what was deliberately superseded.

## Connected behavior

- One server handles registration, login, logout, profile updates, Gems, comments, Guides and crews.
- Registration establishes a real server session. The loader checks it before redirecting. Identity carries across pages; editing profile saves the current user's data.
- Discover and Explore save and load the same Gems JSON. Uploaded images are supported in both pages. Explore details and map coordinates work with submitted Gems.
- Submitted Gem likes/bookmarks use matching browser keys in Discover and Explore. Profile shows saved submitted Gems and Discover sample bookmarks.
- Guide creation saves its title, destination, duration, category, description, budget, tags and type. New Guides are searchable/filterable immediately and after refresh. Destination filtering now filters cards instead of only changing the heading.
- The Crew form saves to JSON and renders a persistent list on Leaderboard. Weekly/monthly/annual filters compute registered-account Gem counts. Existing featured explorers are explicitly labelled as examples.
- Local links, error feedback, optional storage, public asset routes and JSON-file protection are retained. Main-page sharing copies a direct Gem/Profile link.

## Validation

- Ten API tests: original Discover validation/concurrent writes/restart/comment/corrupt-file/private-file checks plus shared registration, hashed accounts, cookie sessions, duplicate accounts, linked authorship, Guides and crews persistence, invalid requests, profile updates, logout/login and all-page asset serving.
- Browser checks with isolated test data: registration through the existing loading UI; Gem with uploaded image; cross-page Gem visibility; Explore search, saved state, details, creation with coordinates and map markers; Guide creation and destination/duration filtering/details; saved Gems in Profile; profile editing; live leaderboard and period selection; Crew creation; comments; sign-in after restarting the server.
- Mobile 390×844 and desktop 1366×768: all five content pages checked for horizontal overflow. JS syntax, local page/assets links, duplicate IDs and whitespace checks pass.
- Test accounts and browser-created records stay in a separate preview data folder, not the committed project data.

## Review boundaries

This completes the connected second-evaluation scope. Remaining limitations: one local server process, internet-dependent sample imagery/map tiles, browser-local likes/bookmarks, no import of a separate SQLite deployment, and no production deployment hardening. Submitted map markers require optional coordinates; no automatic external geocoding is performed. Featured sample cards and real submissions are distinguishable in the leaderboard.

## Proposed merge to main

1. Review this branch against current evaluation-base and confirm the browser demonstration.
2. Bring the reviewed integration into evaluation-base and repeat the final smoke check.
3. Refresh main and review the combined diff, including the superseded standalone login/register/server files from old main.
4. Only after explicit user approval, reconcile and merge into main. Verify the final tree rather than assuming a conflict-free merge preserves the multipage design. Push only the approved target.

## Latest teammate update — 16 November 2026

Reviewed GitHub PR #11 (Preksha, f1550b1) and PR #10 (Shivaas, 282f0db). Both target main and are based on older page/server layouts, so their finished functionality was selectively integrated rather than overwriting the unified implementation.

Preksha: added a linked crew.html page with destination, description, start/end dates and member limits. Crew creation uses the existing JSON writer. Join/leave now saves authenticated membership to data/crews.json instead of only changing the page in memory. The server validates dates and capacity, prevents duplicate memberships, and serializes concurrent joins so a crew cannot overfill. The current user's existing JSON submissions are not replaced with the branch's example crews.json file.

Shivaas: adopted the standard OpenStreetMap tile host, warmer Explore styles, saved featured Gems in Profile, removal of saved Gems, and Like/Save actions inside details. Both the previous featured-save keys and his newer array keys are supported. Added opt-in live location, accuracy/status feedback, per-card straight-line distances and nearest visible Gem. Stopping location or leaving the page clears the watcher. Coordinates are not saved or sent to the app server; displaying the map may request tiles around the shown location from OpenStreetMap.

The static-only preview command from Shivaas's older branch is replaced by npm run preview as an alias for the actual Node server, so registration and JSON endpoints keep working. Errors from Live Server now explain how to open the full site on localhost:3000.

Validation: 15 tests pass, including concurrent Crew capacity, idempotent joins, leave persistence, malformed dates, distance math, permission-denial handling and watcher cleanup using synthetic positions. Browser-tested Crew create/leave/rejoin after refresh, featured Explore Save/Details, Profile saved count/removal and six-page navigation. Six pages checked at 390×844; Explore/Profile/Crews checked at 1366×768. Real location permission was not requested during testing. Existing user comments and Guides are backed up and preserved locally, not committed or pushed.

The raw PRs remain open because they target main. The final reviewed candidate retains main's history and the tested integration tree, replacing obsolete standalone server/login/register files with the unified implementation. Merging/pushing main still requires the user's explicit approval.
