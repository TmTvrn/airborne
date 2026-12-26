# Where the game stands, and what comes next

State of 26 December 2026. [GAME.md](GAME.md) is the plan, [docs/balance.md](docs/balance.md) the numbers, [docs/levels.md](docs/levels.md) the levels.

**Done:** 12 levels, 4 bosses, 8 side doors, Midnight Feast, daily dish, map, pantry, cabinet, photo mode, scenes, story, music, trophies, controller support, desktop packages, store pages and a trailer.

**Checked by machine only.** Nobody has played it with their hands, listened to it, or run it on a real graphics card, a Steam Deck or a real controller. That comes before everything else.

## Performance, from first principles

Ordered by the owner, with few tests. Done: nearest things are painted first (`src/core/order.js`), `auto` quality counts pixels (`src/app/quality.js`). Not started, best first:

1. **Pixels.** The clearing and the galleries fill the picture in full physical materials. They never move and the camera is fixed. Ask which of their texture lookups anybody can see.
2. **Puppets on twos.** Poses change twelve times a second. Bones, matrices and bone textures of a puppet only need work in the picture in which its pose changes.
3. **The intruder** takes about 27 draws. Parts that share a material and move together can be one mesh.
4. **The crowd** on the bridges takes 5 instanced draws in physical materials for creatures a few pixels high. A simpler material will do.
5. **Rules:** `foes` was the largest single cost with 48 on stage.

## Stopped half way

- The fairness audit. Its tools exist and run: `tools/hits.mjs` (was that hit fair?), `tools/cheap.mjs` (lazy tricks), `tools/fuzz.mjs` (random buttons, 60 worlds without a fault). The planned look at 200 hits and the 500 worlds were not done.
- The last polish of stage and screens: a full viewing of all 20 levels, `guest.cjs` (three guests with a real pointer, not tried yet), a read through every word.
- The trailer and the store pictures are older than the scenes and the last balance. `store/page.md` tells how to renew them.

## Only the owner can do

Steam account and app id, price, date, signing certificates, Steam's question about AI (draft answer in `store/page.md`), and the word to merge this branch into `main`.
