import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

# We want to add ceiling detection logic when preparing a jump, before determining jump type
# Search for: if (jumpNeeded) { var jumpDistance = thing.AI_TargetX ? ...

start_pattern = r'            if \(jumpNeeded\) \{\n                var jumpDistance = thing\.AI_TargetX - thing\.right;'
end_pattern = r'            \}\n            \n        \} else if \(thing\.AI_State === "airborne"\) \{'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """            if (jumpNeeded) {
                var jumpDistance = thing.AI_TargetX - thing.right;
                var lowCeiling = false;
                var ceilingHeight = Infinity;

                // Scan for low ceilings in the jump path
                for (var i = 0; i < solids.length; i++) {
                    var s = solids[i];
                    if (s.left > thing.right && s.right < thing.AI_TargetX + u*2) {
                        if (s.bottom < thing.top && s.bottom > thing.top - u*6) {
                            lowCeiling = true;
                            ceilingHeight = thing.top - s.bottom;
                            break;
                        }
                    }
                }

                if (jumpDistance < u * 6 && (!wallObj || wallObj.top > thing.bottom - u * 3)) {
                    thing.AI_JumpType = "short";
                } else if (lowCeiling) {
                    // Force a short hop if a full jump would hit a ceiling
                    thing.AI_JumpType = "short";
                } else {
                    thing.AI_JumpType = "full";
                }

                // If there's a low ceiling AND a wide gap, jumping is fatal. Wait or run off.
                if (lowCeiling && gapAhead < u && gapEnd > u * 4) {
                    jumpNeeded = false; // Trust running momentum (run off the edge)
                    thing.keys.rightDown = true;
                    thing.keys.sprint = true;
                }
"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated ceiling detection")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
