# Jedediah Island

A calm, open-world exploration game on the real Jedediah Island, BC, at true 1:1 scale. The player arrives by kayak on a mid-May morning and fills a journal of 57 things: 24 places, 12 animals to photograph, 13 small finds and 8 constellations. README.md covers folders, credits and licences.

## Run it

`python3 play.py` serves `game/` at http://127.0.0.1:8410 (Windows: `py play.py`). There is no build step and no package manager: edit a file, reload the page. If the game is already running on that port, the script reports that and exits.

## Rules that are easy to break

- **`game/index.html` is generated.** Edit `source/page/index.src.html`, run `python3 source/page/make.py`, and commit both.
- **`game/` must work as plain static files.** Use relative paths, no bundler, no CDN and no outside requests. Three.js r180 is vendored in `game/lib`.
- **Do not break saves.** They live in localStorage under `jedediah-island.` (`save`, `settings`, `photos`; see `store.js`, and `snapshot()` / `restore()` in `game.js`). Ids in `content.js` are save keys, so never rename them. New save fields need a fallback in `restore()`.
- **Saves belong to one address.** `localhost:8410`, `127.0.0.1:8410` and the online version each have their own.
- **Be honest about facts.** Text about the real island comes from published sources, and guesses say so in the text (Will's grave, the hay rake). Do not invent history. The About page lists what is made up, so keep it true.
- **Every feature must work with keyboard and mouse, touch and gamepad,** and respect calm mode (`settings.calm`), which reduces motion.
- **This repository is public.** Keep private details and keys out of it.

## Coordinates and units

Metres. `x` runs east, `z` runs **south**, `y` is height above mean sea level. The origin is the centre of a 4096 m square tile. The tide moves the sea level (`env.sea`, `U.uSea`), so "underwater" depends on the time. `world.ground(x, z)` gives the ground height.

The grid is UTM zone 10 north (EPSG:32610): easting is `413135 + x`, northing is `5483608 - z`. `geo.js` turns that into real latitude and longitude and back. Waypoints and the pin are saved in game metres, not degrees.

## Where things are (`game/js`)

| File | Job |
|---|---|
| `content.js` | Every place, animal, find and constellation, with text, positions and the starting point |
| `game.js` | Rules: discovery, photos, resting, saving, the main loop |
| `player.js`, `input.js` | Walking, swimming and paddling; keyboard, mouse, touch and gamepad |
| `ui.js`, `map.js`, `../style.css` | Title, readouts, panels, journal, settings; the paper map |
| `geo.js` | Real latitude and longitude: converting, writing and reading decimal degrees |
| `engine.js` | `QUALITY` levels (low, medium, high), scene setup, one frame of drawing |
| `env.js`, `sky.js`, `water.js` | Time, sun, moon, tide, weather and light; sky dome; sea |
| `data.js`, `terrain.js`, `bake.js` | Loading the map data; the land; textures drawn at start-up |
| `forest.js`, `ground.js` | 67,730 lidar trees; grass, bracken, shrubs, moss cushions, flowers, rocks, driftwood |
| `deadwood.js` | Fallen logs, windfall, stumps and root plates; the player can step on and over them |
| `build.js`, `animals.js` | Buildings, camps, boats, find models and solid walls (`wall(...)`); wildlife |
| `glsl.js` | Shared uniforms `U` and shared shader code |
| `sound.js` | All sound, generated in code, with no recordings |

Things worth knowing:

- Shader code lives in template strings, so `node --check` will not catch mistakes in it. Load the page and read the browser console.
- Flying (`fly()` in `player.js`) passes through trees and walls. Above 3 m (`player.high`) nothing can be found, visited or used, so the journal still needs the player on the ground. Teleporting goes through `player.arrive()`.
- Drawing happens in two passes: `farScene` (sky, distant land and sea), then `scene`.
- A new place needs only an entry in `PLACES`. A new find also needs a model in `makeFind` in `build.js`, and a new animal needs a body and habits in `animals.js`. `TOTAL` updates itself.
- Trees: `V` in `forest.js` lists the shapes and where each may grow, `settle()` sorts trees into open rock, edge and deep forest, and `PORTRAITS` holds the trees matched to photographs. `KNOWN` in `deadwood.js` does the same for logs. The tree pictures fill a grid of 12 by 8 with 4 pictures per shape, so 24 shapes fit before the pictures get smaller.
- The photographs behind the plants and rock carry location data and are private. Keep them in `source/photos`, which git ignores, and never commit them.
- The files in `game/data` are packed by `source/map-making`. Those scripts are mostly a record: some of their downloads are not in the repository, so do not expect to rebuild the map from scratch. If a data file changes size, update `SIZES` in `data.js`, which drives the loading bar.

## Tests

The tests are Playwright play-throughs in `tests/`. Set up once, from that folder (needs Node):

    npm install --no-save --prefix . playwright
    npx playwright install chromium

Start `python3 serve.py` in `tests/` (port 8123, stop it afterwards), then for example:

    node pt.js s2.js 1000x640 q=low
    node pt.js s26.js 390x844:touch q=low

A good run ends with `no page errors`, but read the output too: most tests print what they measured instead of passing or failing. Screenshots land in `tests/` and are ignored by git.

| After changing | Run |
|---|---|
| Anything | `s2` (the main path), `s3`, `s9` (saving) |
| Content, finds or animals | `s10` (everything can be found) |
| Ground, walls or movement | `s11` (every trail), `s12` (nowhere to get stuck) |
| Interface | `s4`, `s18`, `s26` (phone and tablet), `s32`, `s33`, `s34` (coordinates and waypoints) |
| Controls | `s21` (keys and mouse), `s22` (touch), `s31` (gamepad) |
| Light or sky | `s6`, `s29` |
| Graphics levels or the ending | `s15`, `s20` |
| The bench | `s35` |
| Teleporting or flying | `s36` |
| Sound | `s19` |

Run at most three at once. They draw in software, so they are slow and their frame rates say nothing about a real computer.

## Where things stand

- The game is complete from start to ending, and the tests above passed.
- It was built without a real graphics card, phone or speakers. Frame rate, feel and sound levels still need a person's judgement, so ask what they see and hear.
- No licence has been chosen for the game's own code and text. The OpenStreetMap data carries share-alike terms (see README.md).
- The online version is a separate copy, a private claude.ai artifact. Pushing here does not update it. The Share and Comment tags in the pause menu only do something there, and stay hidden elsewhere.
