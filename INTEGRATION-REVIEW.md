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
