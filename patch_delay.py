import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'        // Trigger Reaction Delay for new sudden close threats\n        if \(\!thing\.AI_LastThreat && \(nearestThreatDist < u\*6 \|\| rearThreatDist < u\*6\)\) \{\n            thing\.AI_ReactionTimer = Math\.floor\(Math\.random\(\) \* 5\) \+ Math\.floor\(\(1\.0 - thing\.AI_Skill\) \* 8\);\n            thing\.AI_LastThreat = true;\n            return;\n        \}'
end_pattern = r'        // --- 4\. Logic Engine ---'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """        // Trigger Reaction Delay for new sudden close threats
        if (!thing.AI_LastThreat && (nearestThreatDist < u*6 || rearThreatDist < u*6)) {
            // Keep the delay extremely small (0-2 frames) so it's not sluggish, just imperfect
            thing.AI_ReactionTimer = Math.floor(Math.random() * 2) + Math.floor((1.0 - thing.AI_Skill) * 2);
            thing.AI_LastThreat = true;
            // Removed the return statement here so it immediately processes the threat
            // after setting the small delay for the next frame
        } else if (nearestThreatDist >= u*6 && rearThreatDist >= u*6) {
            thing.AI_LastThreat = false;
        }

"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated reaction delay trigger")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
