import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'        // --- Humanization \(Reaction Delay\) ---'
end_pattern = r'        var scanDist = u \* 24; // Look ahead 24 blocks'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """        // --- Humanization (Reaction Delay) ---
        // Reduced to almost nothing so it doesn't feel sluggish or weird
        if (thing.AI_ReactionTimer > 0) {
            thing.AI_ReactionTimer--;
            // Maintain previous horizontal momentum but allow jump continuation
            if (thing.xvel > 0) { thing.keys.rightDown = true; thing.keys.run = 1; }
            if (thing.xvel < 0) { thing.keys.leftDown = true; thing.keys.run = 1; }
            if (thing.AI_State === "airborne" && thing.keys.jump > 0) {
                thing.keys.up = true;
            }
            return;
        }

"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated reaction delay")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
