# Store page

Everything here is true of the build of this commit. Numbers come from the game, estimates are marked.

## Short description (297 of 300 characters)

> You are the uninvited guest: huge, greedy and slightly ashamed. Something smells wonderful, and a tiny, furious people stands in the way. Spray, goop, swallow and spit them back at each other in an arcade shooter sewn from leaves and leather. Nobody dies. Everybody is offended. There may be cake.

## Long description

**They did not invite you. You could smell it anyway.**

Deep in an old forest live a tiny people with a big temper. Today they are guarding something that smells wonderful, and you have a very long nose. They come by parachute, on foot, on dragons, under a shared leaf and on each other's shoulders. You stay where you are. You are the problem.

**One nose, four bad ideas**

- **Acid** cuts them down from their seeds and swats their bombs out of the air.
- **Goop** rolls over crowds, cracks armor and leaves puddles nobody enjoys.
- **The vacuum** swallows small ones whole, and rips the leaf off those who thought it was a roof.
- **The longshot** reaches the ones in the back who feel safe.

**Then give them back**

Whoever you swallow looks angrily out of the windows in your nose. Three passengers are enough. Send them all home in one enormous ball and watch who knocks over whom.

**Mix everything**

The chain rewards variety: a different trick than last time counts double. It starts at Nibbling, goes on to Greedy and Shameless, and ends, for some, at Local Legend.

**Four hosts with opinions**

- *The Good Ship Enough*, a village on seven balloons
- *Everyone on Top*, a tower of friends under one large bomb
- *The Long Argument*, a dragon flown by seven crews who cannot agree
- *You, But Better*, a wooden copy of you that knocks first

**And no hard feelings**

Nobody is hurt in this game. Whoever is hit falls over, shakes a fist and goes home to complain.

## Features

- 12 levels in 4 places, each with one idea of its own, and 4 bosses with three rounds each
- 12 snacks that change how you play instead of adding percent
- 3 difficulties, changeable at any time, with the same rewards on all of them
- Midnight Feast, an endless mode, and one Dish of the Day with the same evening for everybody
- 8 crooked side doors, and behind each of them one rule is different
- 60 leaves to earn and 24 achievements to be quietly proud of
- Plays with mouse and keyboard or with a controller. Mouse buttons and keys can be changed
- A practice corner where the cast is paid
- Every picture, creature and sound is made by code, by hand. No download beyond the game, no account, no internet

First playthrough: about an hour (estimate from the length of the levels, 2.5 to 3.5 minutes each, with some repeats). All leaves: several hours (estimate).

## Tags, in this order

Arcade, Action, Shooter, Score Attack, Cute, Funny, Wave-based / Horde, Third Person, Fantasy, Stylized, Colorful, Boss Rush, Creature Protagonist, Controller, Singleplayer, Family Friendly, Endless, Short, Dark Humor, Indie

Check the spelling against Steam's own list when entering them. Genre fields: Action, Casual, Indie.

## Fields in Steamworks

| Field | Entry |
|---|---|
| Players | Single-player |
| Controller | Full support for Xbox and PlayStation controllers (tested with simulated ones only: try real ones before ticking the box) |
| Features | Steam Achievements, Steam Cloud. Tick them only after the steps in `desktop/README.md` |
| Languages | English: interface. There is no spoken language |
| Content | Cartoon slapstick. Creatures are splattered with slime and swallowed, and always walk home. No blood, no death |
| Made with AI | Steam asks. The game's code, writing and pictures were made with AI agents under a person's direction. Answer accordingly |
| Internet | Not needed, never used |

## Steam Deck

- Starts in fullscreen, reads as an Xbox controller, shows controller signs, saves in one small folder for the cloud.
- All screens were laid out for 1280 x 800 and checked there. The smallest text in play is about 13 pixels high on it.
- Fullscreen, pause on standby and every menu work without a mouse. No launcher, and nobody has to type anything.
- **Not tried on a real Deck yet.** Frame rate, battery and readable text at arm's length have to be checked before "Verified" is asked for. *Picture quality: By itself* gives something up when frames stay late.

## System requirements, all estimates

Measured so far is only the load: under 150 draws and 1.1 million triangles in a full stage, about 100 MB of textures. No list of real machines has been tried.

| | Minimum (estimate) | Recommended (estimate) |
|---|---|---|
| Windows | 10, 64 bit | 11, 64 bit |
| macOS | 13, Apple or Intel | 14, Apple |
| Linux | Ubuntu 22.04 or SteamOS 3 | the same |
| Processor | two cores, 2.5 GHz | four cores, 3 GHz |
| Memory | 4 GB | 8 GB |
| Graphics | Intel UHD 620 or like it, 720p, Low | GTX 1050, Apple M1 or like it, 1080p, High |
| Disk | 400 MB | 400 MB |

## Pictures

`node store/shots.mjs` takes them from the real game, `node store/art.mjs` paints the capsules with the title's own code. Order on the page:

| | File | Why it is there |
|---|---|---|
| 1 | `shots/04-tower.jpg` | the whole joke in one picture: a tower of friends, a bomb with a face, dragons with baskets |
| 2 | `shots/03-vacuum.jpg` | passengers at the windows, a leaf roof in the air |
| 3 | `shots/06-kite.jpg` | the most beautiful boss |
| 4 | `shots/05-return.jpg` | everybody comes back out, one of them into a dragon |
| 5 | `shots/07-parade.jpg` | the longshot, and the cake in the back |
| 6 | `shots/02-airship.jpg` | a village on balloons lets the next ones down |
| 7 | `shots/09-double.jpg` | meeting yourself |
| 8 | `shots/08-kitchen.jpg` | everybody at once |
| 9 | `shots/01-garden.jpg` | the first evening |
| 10 | `shots/10-branch.jpg` | the map, and what there is to unlock |

| Steam's name | File | Size |
|---|---|---|
| Header capsule | `capsules/header.jpg` | 920 x 430 |
| Small capsule | `capsules/small.jpg` | 462 x 174 |
| Main capsule | `capsules/main.jpg` | 1232 x 706 |
| Vertical capsule | `capsules/vertical.jpg` | 748 x 896 |
| Library capsule | `capsules/library.jpg` | 600 x 900 |
| Library header | `capsules/header.jpg` | 920 x 430 |
| Library hero | `capsules/hero.jpg` | 3840 x 1240, without a name on purpose |
| Library logo | `capsules/logo.png` | 1280 wide, clear background |
| Page background | `capsules/page.jpg` | 1438 x 810 |

## Trailer, 45 seconds

`trailer.mjs` films it from the real game, 1920 x 1080 at 30 frames a second. It steps the game's own clock, so a slow machine gives the same film as a fast one, only later. The cuts are in `shotlist.js`, a contact sheet is in `trailer.jpg`. The film itself stays out of git, in `out/trailer/airborne.mp4`. No voice, only the game's own music and sounds.

    npm run build
    node store/trailer.mjs look          ten moments of every shot, to choose them by
    node store/trailer.mjs shots         the picture, shot by shot. Goes on where it stopped
    node store/trailer.mjs sound         the sound, from the same evenings
    node store/trailer.mjs join          puts them together and checks that both saw the same evening

1. The clearing, and somebody uninvited. The title.
2. Acid, goop, vacuum, longshot, two seconds each. Then everybody is given back.
3. Four of the large guests, cut on the bar of their music.
4. Three of the eight side doors.
5. The chain, with the whole play screen in view.
6. The smallest one stands in front of the cake with its arms out. The title.

## Before it goes live

- App id, price, date, support address and the legal line: the owner's decisions.
- Real machines: one weak Windows laptop, one Mac, one Deck, one Xbox and one PlayStation controller.
- Sign the Mac build. Upload with SteamPipe, one depot for each folder that `npm run package:all` makes.
