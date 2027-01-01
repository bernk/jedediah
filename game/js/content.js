// Everything the journal can hold. Facts come from the 2000 BC Parks management plan, BC Geographical Names,
// the provincial forest inventory and published visits to the island; guesses are marked as guesses.
// Positions are metres east and south of the centre of the lidar tile.

export const PLACES = [
  { id: 'homebay', name: 'Home Bay', x: 300, z: 90, r: 95, line: 'At low tide it empties almost completely', text: 'The bay below the homestead dries out almost completely at low water, so anyone arriving by boat has to think about the tide.', hint: 'The bay behind Mother Goose Island, on the east side' },
  { id: 'homestead', name: 'The homestead', x: 262, z: 8, r: 21, line: 'Built after a Vancouver family bought the island in 1890', text: 'The Foote family bought Jedediah in 1890, cleared the pasture, planted an orchard and built this house. The last people to live here, Mary and Al Palmer, farmed the island for over twenty years. Mary told the story in a memoir, Jedediah Days.', hint: 'On the hill above Home Bay' },
  { id: 'barn', name: 'The barn', x: 155.6, z: -64, r: 13, line: 'Still holding old farm machinery', text: 'The park plan lists the barn and the old machinery inside it among the things on the island worth protecting.', hint: 'A short walk uphill from the homestead' },
  { id: 'orchard', name: 'The orchard', x: 208, z: -76, r: 26, line: 'In blossom, and thoroughly grazed', text: 'Settlers planted these fruit trees. Sheep keep the grass short, and small pens keep the sheep off the youngest trees.', hint: 'White blossom, behind the homestead' },
  { id: 'meadow', name: 'The meadow', x: -90, z: -110, r: 85, line: 'A drained wetland, unusual in these islands', text: 'This field was once a wetland. Open meadow like it is unusual in the northern Gulf Islands. Feral sheep graze it, and bracken and rushes grow through the grass.', hint: 'Open ground in the middle of the island' },
  { id: 'will', name: 'Will’s grave', x: 18, z: 91, r: 9, line: 'A good horse', text: 'Will stayed on after the Palmers left and lived here alone until he died in 2003. Visitors still leave trinkets on the stones. The real grave is beside this trail, but no map says exactly where, so this spot is a guess.', hint: 'Beside the trail between Long Bay and Home Bay' },
  { id: 'longbay', name: 'Long Bay', x: -560, z: 190, r: 85, line: 'The deep notch in the western shore', text: 'Long Bay cuts far into the west side of the island. Oysters and clams have been harvested here under licence.', hint: 'The long inlet on the west side' },
  { id: 'sunset', name: 'Sunset Cove', x: -790, z: 224, r: 48, line: 'It faces the right way', text: 'A west-facing cove just south of Long Bay. The park plan names it as one of the three most popular camps on the island.', hint: 'West shore, a little south of Long Bay' },
  { id: 'otter', name: 'Otter Cove', x: -850, z: 70, r: 60, line: 'Look for wet footprints on the rocks', text: 'River otters fish in the sea all along this coast, but they need fresh water to rinse the salt from their fur.', hint: 'West shore, near the mouth of Long Bay' },
  { id: 'boombay', name: 'Boom Bay', x: -690, z: -345, r: 82, line: 'Also called Log Boom Cove', text: 'Tugs once sheltered their log booms around here, and an area off Paul Island is still set aside for them. The bay is also licensed for oysters and clams.', hint: 'Northwest shore, north of Long Bay' },
  { id: 'whiterock', name: 'White Rock Bay', x: -950, z: -450, r: 100, line: 'Open to the northwest', text: 'A broad bay on the northwest shore, looking out toward Paul Island and Lasqueti.', hint: 'Northwest shore, facing Paul Island' },
  { id: 'deepbay', name: 'Deep Bay', x: -985, z: -690, r: 72, line: 'The one safe anchorage in any weather', text: 'The only all-weather anchorage on the island. It is too narrow for a boat to swing, so crews tie their sterns to bolts in the rock.', hint: 'A slot in the far northwest corner' },
  { id: 'oldforest', name: 'The old forest', x: -112, z: -457, r: 55, line: 'These trees are about 255 years old', text: 'The provincial forest inventory puts this stand of hemlock, Douglas-fir and redcedar at about 255 years old. They were nearly a century old when the island got its English name.', hint: 'Deep in the woods toward the north end' },
  { id: 'windbay', name: 'Wind Bay', x: 425, z: -80, r: 48, line: 'The north door to Home Bay', text: 'Water drains out of here first. When the tide is low enough you can walk from here to Mother Goose Island.', hint: 'North of Home Bay, on the east side' },
  { id: 'goose', name: 'Mother Goose Island', x: 535, z: 90, r: 165, land: true, where: (x, z) => z < .95 * (x - 440) + 172, line: 'Joined to Jedediah when the tide is out', text: 'The sandbar on the north side dries at low tide. Watch the time, or wait for the next one.', hint: 'Off Home Bay. Land there by kayak, or walk at low tide' },
  { id: 'sand', name: 'Sand Beach', x: 372, z: 200, r: 42, line: 'Soft landing', text: 'A sandy landing on a mostly rocky shore, and one of the most popular camps on the island.', hint: 'The south side of Home Bay' },
  { id: 'drift', name: 'Driftwood Beach', x: 475, z: 340, r: 38, line: 'Where the strait leaves its lost property', text: 'Logs that break loose in the strait end up on beaches like this one, silvered by salt and sun.', hint: 'East shore, south of Sand Beach' },
  { id: 'codfish', name: 'Codfish Bay', x: 512, z: 478, r: 66, line: 'Quiet, with an islet for a gate', text: 'A sheltered bay on the east shore. A low neck of rock joins the islet to the island.', hint: 'East shore, south of Driftwood Beach' },
  { id: 'gibraltar', name: 'Gibraltar', x: 393, z: 778, r: 17, summit: true, line: 'About 140 metres above the sea', text: 'The best-known summit on Jedediah. Lasqueti lies to the west, Texada to the east and, beyond the strait, the mountains of Vancouver Island. The last stretch follows paths made by animals.', hint: 'The rocky summit in the south. A trail leads there from Long Bay' },
  { id: 'summit', name: 'The real high point', x: 660, z: 973, r: 18, summit: true, line: 'Higher than Gibraltar, and nobody named it', text: 'The park plan calls Gibraltar the highest point. The lidar survey behind this game disagrees: this unnamed knoll reaches 143.6 metres, about four metres higher.', hint: 'Southeast of Gibraltar. Is that knoll taller?' },
  { id: 'littlebull', name: 'Little Bull Passage', x: 36, z: 1186, r: 105, line: 'Cliffs on both sides', text: 'A narrow channel between the steep south shore of Jedediah and Bull Island.', hint: 'The channel along the south shore' },
  { id: 'bull', name: 'Bull Island', x: 140, z: 1590, r: 250, land: true, line: 'Across the passage', text: 'Bluffs, arbutus and wind. It has no trails at all.', hint: 'South across Little Bull Passage. You need the kayak' },
  { id: 'circle', name: 'Circle Island', x: 1420, z: 958, r: 130, line: 'Alone in Sabine Channel', text: 'A small, steep island on its own in the channel between Jedediah and Texada.', hint: 'Out in the channel to the southeast' },
  { id: 'paul', name: 'Paul Island', x: -1459, z: -897, r: 260, land: true, line: 'Shelter for the log booms', text: 'Tugs can park their log booms behind this island and wait for better weather.', hint: 'Off the northwest corner. You need the kayak' },
];

export const WILDLIFE = [
  { id: 'sheep', name: 'Feral sheep', line: 'Nobody’s flock', text: 'The park plan counted 60 to 70 of them in 2000. They have no shepherd and no shearer.', hint: 'Grazing in the meadow and the orchard' },
  { id: 'goat', name: 'Feral goat', line: 'At home on the bluffs', text: 'Goats have run wild here for generations. Some people hoped they came from a lost old breed, but nobody has proved it.', hint: 'On the rocky slopes in the south' },
  { id: 'deer', name: 'Black-tailed deer', line: 'All ears', text: 'Good swimmers. They cross the channels between islands.', hint: 'Along the forest edge. Walk, don’t run' },
  { id: 'eagle', name: 'Bald eagle', line: 'The tallest perch in the bay', text: 'Biologists who surveyed the island in 1999 heard eagles almost every day.', hint: 'At the top of a tall tree near the shore, or circling above' },
  { id: 'heron', name: 'Great blue heron', line: 'Patience with legs', text: 'It stands in the shallows without moving, then strikes faster than you can follow.', hint: 'In the shallows of a quiet bay' },
  { id: 'oystercatcher', name: 'Black oystercatcher', line: 'You will hear it first', text: 'Despite the name it mostly eats mussels and limpets. It nests on bare rock just above the tide, so give it room.', hint: 'On wet rocks near the water' },
  { id: 'gull', name: 'Glaucous-winged gull', line: 'Watching your lunch', text: 'Drops clams on the rocks from the air to crack them open.', hint: 'Over Home Bay and Long Bay' },
  { id: 'raven', name: 'Common raven', line: 'It has opinions', text: 'Ravens make dozens of different calls, including one that sounds like dripping water.', hint: 'Over the forest' },
  { id: 'seal', name: 'Harbour seal', line: 'Curious from a distance', text: 'Seals rest on low rocks between dives. Sit still in the kayak and one may come to look at you.', hint: 'On low rocks at the water’s edge, best seen by kayak' },
  { id: 'otter', name: 'River otter', line: 'Not a sea otter', text: 'River otters are the ones you usually see along these shores, even in salt water.', hint: 'There is a cove named after them' },
  { id: 'raccoon', name: 'Raccoon', line: 'Working the night shift', text: 'It follows the tide down the beach and feels under the rocks for crabs.', hint: 'At the heads of the bays from evening until early morning' },
  { id: 'orca', name: 'Orca', line: 'Worth the wait', text: 'Two kinds pass through the Strait of Georgia: one eats salmon, the other hunts seals.', hint: 'Sabine Channel, on the east side, in the afternoon' },
];

export const FINDS = [
  { id: 'dollar', name: 'Sand dollar', x: 360, z: 196, band: [.5, 1.3], text: 'A flat relative of the sea urchin. Alive it is purple and furry. The white ones are empty shells.', hint: 'On the sand at Sand Beach' },
  { id: 'oyster', name: 'Pacific oyster', x: -500, z: 262, band: [.45, 1.2], text: 'Brought from Japan about a century ago. They now carpet the warmer bays of the strait.', hint: 'At the head of Long Bay' },
  { id: 'star', size: .8, name: 'Ochre sea star', x: 415, z: -30, band: [-.75, -.4], text: 'Purple and orange ones are the same species. A wasting disease hit this coast in 2013, so a healthy one is good news.', hint: 'Near Wind Bay, when the tide is out' },
  { id: 'daffodil', size: 1.9, rise: .2, name: 'Homestead daffodils', x: 254, z: 19, text: 'Somebody planted these by the house. The bulbs have outlasted everyone who lived here.', hint: 'In front of the homestead' },
  { id: 'rake', name: 'Hay rake', x: 158.5, z: -65.4, fixed: true, text: 'Pulled by a horse to gather cut grass into rows. The park plan mentions farm machinery in the barn, but not which kind, so this rake is a guess.', hint: 'Look inside the barn' },
  { id: 'blossom', name: 'Apple blossom', x: 194, z: -70, text: 'White inside, pink outside. The old trees still flower every spring.', hint: 'Under a tree in the orchard' },
  { id: 'shoe', size: .5, scale: 1.15, name: 'Horseshoe', x: 18.5, z: 92.1, text: 'Left on the stones at Will’s grave.', hint: 'Beside Will’s grave' },
  { id: 'feather', name: 'Eagle feather', x: -498, z: 108, text: 'From the wing of a bald eagle. Have a good look and leave it where it is.', hint: 'Below a tall fir near Long Bay' },
  { id: 'cone', size: .5, scale: 1.25, name: 'Douglas-fir cone', x: -118, z: 190, text: 'Look for the three-pointed bracts between the scales. An old story says they are the tails of mice hiding from a fire.', hint: 'On the trail between Long Bay and Home Bay' },
  { id: 'antler', size: .95, rise: .1, name: 'Shed antler', x: 424, z: 330, text: 'Bucks drop their antlers every winter and grow a new pair by autumn. Mice gnaw the old ones for calcium.', hint: 'In the low ground behind Driftwood Beach' },
  { id: 'float', size: .95, rise: .12, name: 'Glass net float', x: 477, z: 338, band: [1.3, 2.4], text: 'Glass balls like this once held up fishing nets. The sea carries them for decades without breaking them.', hint: 'Among the logs at Driftwood Beach' },
  { id: 'bark', name: 'Arbutus bark', x: 405, z: 762, text: 'Arbutus sheds its bark in papery curls. It is the only broadleaf evergreen tree native to Canada.', hint: 'Near the top of Gibraltar' },
  { id: 'bolt', size: .9, name: 'Ring bolt', x: -968, z: -676, band: [2, 5], text: 'Drilled into the rock so that boats in Deep Bay can tie their sterns to the shore.', hint: 'On the rocks at Deep Bay' },
];

export const SKY = [
  { id: 'UMa', name: 'Ursa Major', text: 'Its brightest stars make the Big Dipper. The two at the end of the bowl point to the North Star.' },
  { id: 'UMi', name: 'Ursa Minor', text: 'Ends at Polaris, the star that hardly moves while the others turn around it.' },
  { id: 'Boo', name: 'Boötes', text: 'Follow the curve of the Dipper’s handle to orange Arcturus.' },
  { id: 'CrB', name: 'Corona Borealis', text: 'A small, neat half circle beside Boötes.' },
  { id: 'Leo', name: 'Leo', text: 'A backwards question mark with bright Regulus as the dot.' },
  { id: 'Lyr', name: 'Lyra', text: 'Small, but it holds Vega, one of the brightest stars in the sky.' },
  { id: 'Cyg', name: 'Cygnus', text: 'A swan with its wings open, flying along the Milky Way.' },
  { id: 'Cas', name: 'Cassiopeia', text: 'A crooked W, low in the north on spring nights.' },
];
SKY.forEach(s => { s.hint = 'On a clear night, look up and hold still'; });

export const TOTAL = PLACES.length + WILDLIFE.length + FINDS.length + SKY.length;
export const START = { x: 690, z: 318, yaw: -2.69, hours: 7 };
