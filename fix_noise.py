import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'        // --- Noise / Randomness ---\n        // --- Logic Engine ---'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    end_idx = match_start.end()

    replacement = """        // --- Noise / Randomness ---
        if (thing.AI_Noise.hesitation > 0) {
            thing.AI_Noise.hesitation--;
            // Do nothing if hesitating, simulate human delay
            return;
        }

        // Randomly decide to hesitate
        if (Math.random() < 0.005) { // 0.5% chance per frame to hesitate
            thing.AI_Noise.hesitation = Math.floor(Math.random() * 10) + 5; // Hesitate 5-15 frames
            return;
        }

        // --- Logic Engine ---"""

    new_content = content[:start_idx] + replacement + content[end_idx:]
    with open("FullScreenMario.js", "w") as f_out:
        f_out.write(new_content)
    print("Successfully fixed noise logic block")
else:
    print("Start pattern not found")
