import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'            // Priority 2: Survival \(Forward Threat\)\n            else if \(nearestThreat && nearestThreatDist < u \* \(5 \+ thing\.AI_Noise\.bravery \* 3\)\) \{'
end_pattern = r'            // Priority 3: Pipe / Warp Zone Navigation'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """            // Priority 2: Survival (Forward Threat)
            else if (nearestThreat && nearestThreatDist < u * (8 + thing.AI_Noise.bravery * 4)) {
                if (nearestThreat.yvel >= -0.5) { // Enemy is grounded or falling
                    // Jump earlier! If within 6 units, definitely jump.
                    if (nearestThreatDist < u * 6) {
                        jumpNeeded = true;
                        thing.AI_TargetX = nearestThreat.right + u * 4; // Aim past or stomp
                    }
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                    thing.keys.sprint = true;
                } else {
                    // Enemy jumping at us, retreat
                    thing.keys.leftDown = true;
                    thing.keys.run = 1;
                }
            }
"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated jump timing")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
