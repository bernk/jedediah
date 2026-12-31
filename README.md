# Jedediah Island

A small exploration game on a true-to-scale Jedediah Island, British Columbia. Paddle in, walk anywhere, and fill a journal with places, animals, small finds and constellations.

It runs in a browser with no build step: Three.js, plain JavaScript modules and hand-written shaders.

## Run it

You need Python 3.7 or newer and nothing else:

    python3 play.py

On Windows, use `py play.py`. It starts a small web server that only your computer can reach and opens the game in your browser. Press Ctrl+C to stop.

`play.py` also works on its own: without the rest of the repository beside it, it downloads the game first (about 8 MB).

## What is here

| Folder | What it holds |
|---|---|
| `game` | The finished game. These are the only files that get published. |
| `source/page` | The page template. Edit `index.src.html`, then run `python3 source/page/make.py` to write `game/index.html`. |
| `source/map-making` | The scripts that turned the map data into `game/data`. |
| `geodata` | The original map data at 1 m resolution, with its own README. |
| `tests` | Browser play tests. |

Good places to start reading: `game/js/content.js` holds every place, animal, find and its text. `game/js/game.js` holds the rules, and `game/js/engine.js` the graphics quality levels.

## Tests

They need Node with Playwright and its Chromium. In one terminal:

    cd tests
    python3 serve.py

In another:

    cd tests
    node pt.js s2.js 1000x640 q=low

`s2` paddles in and lands, `s9` saves and restores, `s10` checks that everything can be found, `s11` walks every trail and `s12` looks for spots where a player could get stuck. The first line of most other tests says what they check.

## Making the map again

These scripts are kept mainly as a record. The ones that count, in order: `s2get`, `cop` and `hrmid` (satellite colour and distant land), `dirlin`, `h4` (land and seabed heights), `trees2`, `cover`, `plant`, `pack`, `misc`, `contours`. The rest are checks or earlier attempts. They keep intermediate files in `work` and `far` folders under the folder they are run from, and some downloads they read are not in this repository.

## Real and invented

The terrain, tree positions, trails and building locations come from survey and map data. The seabed, the exact position of Will's grave, the hay rake in the barn, building details, and where animals and small finds appear are invented.

The look of the plants, rock and dead wood follows photographs taken around the island in late summer and autumn, adjusted to mid-May. The photographs themselves are not in this repository. They fixed the position of about twenty trees, some fallen logs and the two summit cairns. Everything else that grows or lies on the ground is placed by rules, from the forest cover, slope, rock and moisture at each spot.

## Credits and licences

- Terrain and tree heights: HRDEM Mosaic lidar, Natural Resources Canada (Open Government Licence, Canada)
- Coastline, trails, buildings and places: © OpenStreetMap contributors, through Overture Maps. The files taken from it are available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/): `land`, `water`, `segment`, `building` and `infrastructure.geojson` in `geodata`, and `game/data/trails.json`. Its share-alike terms can also apply to other data derived from them.
- Forest types: Vegetation Resources Inventory, Province of British Columbia (Open Government Licence, British Columbia)
- Ground colour: contains modified Copernicus Sentinel data, 2022 to 2024
- Distant land: Copernicus DEM, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under Copernicus by the European Union and ESA; all rights reserved
- Stars: d3-celestial, © Olaf Frohn (BSD 3-Clause, in `source/licences`)
- Three.js (MIT, in `game/lib`) and the National Park typeface (SIL Open Font Licence, in `game/fonts`)

No licence has been chosen yet for the game's own code and text.
