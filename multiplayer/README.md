# Number Orbit — shared leaderboard edition

This review build preserves the original three rings, moving inner and outer rings, 1–50 sequence, wrong-tap feedback and personal practice countdown.

- **Practice** is unchanged and does not post a score.
- **Start ranked** takes a nickname, then times a complete run without a cutoff from another player's score.
- The fastest posted time gets the crown. The top 20 show one best time per nickname; a slower finish never replaces a personal best.
- **Share my time** generates a link to the specific finish, even if a later record is faster.
- A browser key controls the nickname. No email address, password or school account is collected. Clearing browser storage or changing devices loses the ability to post under that nickname; cross-device account recovery is not implemented.

## Try it locally

With Node.js 24 installed, extract this ZIP, open a terminal in the extracted folder and run:

    node test/local-server.mjs

Open http://127.0.0.1:8787. Two different browser profiles can play against the same board on that machine. Scores save in a local SQLite file. This review server is deliberately local-only and is not a production web server.

## Hosting

The original GitHub Pages copy and repository were not changed. GitHub Pages only serves static files; it cannot store shared scores. This build includes a Cloudflare Worker, static assets and a SQLite-backed Durable Object. You can retain GitHub as the code repository, then publish the multiplayer edition from a personal or otherwise approved Cloudflare account.

After authorising the CLI in the chosen account, from this folder:

    npx wrangler dev
    npx wrangler deploy

Confirm the account and Worker name first. Deployment creates a new publicly reachable game unless access protection is configured separately; it does not modify the original GitHub Pages website. Scores persist across production redeploys. Before sharing the new URL, repeat the two-profile test in production with clearly marked dummy nicknames. If publishing to an unrestricted audience, add edge rate limits and decide who can remove inappropriate nicknames. Timing, ownership and duplicate checks deter casual false submissions; this is not a cheat-proof competition system.

## Checks

    node --test test/leaderboard.test.mjs

The browser test uses Playwright and Chromium. With Playwright installed and a browser executable available, set CHROMIUM to that executable and run `node test/browser.mjs`. It uses an isolated local server and test board; it does not post test records to a live service.

### Keep the original GitHub Pages address

To keep https://ccctechpgil.github.io/Number-Orbit/, deploy the Worker only as the score service. The Worker is configured to accept cross-origin browser calls from https://ccctechpgil.github.io. After deployment:

1. Verify two dummy players on the hosted Worker and confirm the leaderboard and challenge links work.
2. From the multiplayer folder, run the command below using the real Worker URL. It checks that the live scoreboard responds and permits the GitHub Pages origin before exporting anything.

       node scripts/export-github-pages.mjs https://YOUR-WORKER.workers.dev ../index.html

3. Review the root index change and publish it to the branch GitHub Pages is actually configured to serve. Verify the original URL and repeat the two-profile test there. Leave the current root index in place if the live endpoint check fails.

The game and challenge links stay on the GitHub Pages address. Only leaderboard requests go to the Worker. The Worker will also serve its own copy of the game for deployment testing.
