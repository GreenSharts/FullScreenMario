import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

# I am adding better gap detection to the Floor scanning and enhancing jump decisions
# to fulfill the Variable Jump and Proactive Forward Drive requirements more robustly.

start_pattern = r'        // Floor scanning\n        var nextGapStart = Infinity;'
end_pattern = r'        // --- Logic Engine ---'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """        // Floor/Gap scanning
        var wallAhead = Infinity;
        var wallObj = null;
        var floorCurrent = null;
        var floorNext = null;

        // Find what we are standing on and look for walls
        for (var i = 0; i < solids.length; i++) {
            var s = solids[i];
            // Check walls
            if (s.right > thing.right) {
                // If it's a wall blocking our path
                if (s.bottom > thing.top && s.top < thing.bottom && s.left > thing.right) {
                    var dist = s.left - thing.right;
                    if (dist < wallAhead && dist < scanDist) {
                        wallAhead = dist;
                        wallObj = s;
                    }
                }
            }
            // Check current floor
            if (s.top >= thing.bottom && s.left <= thing.right && s.right >= thing.left) {
                if (!floorCurrent || s.top < floorCurrent.top) {
                    floorCurrent = s;
                }
            }
        }

        // Find next floor if there is a gap
        var gapAhead = Infinity;
        var gapEnd = Infinity;

        if (floorCurrent && floorCurrent.right < thing.right + scanDist) {
            gapAhead = floorCurrent.right - thing.right;
            // Find the platform after the gap
            for (var i = 0; i < solids.length; i++) {
                var s = solids[i];
                if (s.left >= floorCurrent.right && s.top >= thing.bottom) {
                    if (!floorNext || s.left < floorNext.left) {
                        floorNext = s;
                    }
                }
            }
            if (floorNext) {
                gapEnd = floorNext.left - thing.right;
            }
        }

        // --- Noise / Randomness ---
"""
        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated floor/gap scanning")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
