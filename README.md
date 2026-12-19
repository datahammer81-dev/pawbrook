# Pawbrook

Pawbrook is an original dog-and-cat care game for phones. You adopt a pet, look after them as real time passes, teach tricks, play, walk the lanes, and enter small contests. It is a static site: open `index.html` from the repository root. There is no build step and no server.

Pawbrook is not affiliated with Nintendo. It does not use Nintendo names, characters, art, or audio.

## Play it

From this folder:

```bash
python3 -m http.server 8080
```

Then open the site on your phone, or in a desktop browser with a narrow window. Add it to the home screen for full-screen, offline play. Paths are relative, so the same files work on a GitHub Pages subpath such as `/repo-name/`.

The house is saved on the device (`localStorage`, with an IndexedDB copy). More → Save code exports a backup you can paste into another browser.

## What is in the house

- Clover Kennel and Whisker Shelter: twelve dog breeds and ten cat types, coats, names, and personalities. Up to four pets. The pets and rooms use the painted Pawbrook art pack.
- A room where the pet reacts to strokes, ear scratches, and belly rubs.
- Hunger, thirst, cleanliness, happiness, and energy, which change from the clock even while the app is closed.
- Food, water, brushing, and a bath you soap, scrub, and rinse.
- Tricks taught by repeating a gesture, then named by typing or tapping a word. Speech recognition is used when the browser offers it.
- Dog walks on a map you draw, with finds, neighbors, and a stop in the grass. Cats chase a feather or a dot of light.
- Ball and disc tosses, tug, and a soft moth.
- Meadow Ring contests: disc catching, an agility timing course, and a trick show. Prizes are clovers.
- Bramble Market: food, toys, collars, bows, hats, and room decorations. Bond grows as you spend time together.
- A short tutorial the first time you come home.

## Battery

The picture loop runs only while something is moving, and then at about 30 frames per second. At rest it wakes about twice a second, or once a second if a frame was slow. It stops when the page is hidden. Canvas resolution is capped at twice the screen, and the room is cached instead of redrawn every frame.

`tools/` holds a rules check and a headless Chrome CPU measurement. They are not part of the game. Install them with `npm install` inside `tools/` if you want to re-run those checks. Chrome has to be installed separately.
