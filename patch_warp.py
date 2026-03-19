import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'            // Priority 3: Pipe / Warp Zone Navigation\n            else if \(wallObj && wallAhead < u \* 1\.5 && Math\.abs\(thing\.xvel\) < 0\.2\) \{'
end_pattern = r'            \}\n            // Priority 4: High Utility Item'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """            // Priority 3: Pipe / Warp Zone Navigation
            else if (wallObj && wallAhead < u * 2 && Math.abs(thing.xvel) < 0.2) {
                // We are stuck against a wall. Is it a pipe we need to enter?
                // In FullScreenMario, transport pipes have .transport set or we are at a warp zone (title includes "Pipe")
                if (transportPipe || (wallObj.title && wallObj.title.indexOf("Pipe") !== -1)) {
                    var targetPipe = transportPipe || wallObj;
                    // Try to enter pipe by jumping on it and pressing down
                    if (thing.bottom > targetPipe.top + 1) { // We are below the top
                        jumpNeeded = true; // Jump onto the pipe
                        thing.keys.rightDown = true; // Push into it to climb it
                        thing.keys.run = 1;
                    } else if (thing.bottom <= targetPipe.top + 1 && thing.left > targetPipe.left - u && thing.right < targetPipe.right + u) {
                        // We are standing on top of the pipe
                        enterPipe = true;
                        thing.keys.rightDown = false; // Stop moving so we can enter
                        thing.keys.run = 0;
                    } else {
                        // We are on top but not centered over the entrance, move right
                        thing.keys.rightDown = true;
                        thing.keys.run = 1;
                    }
                } else {
                    // Normal wall, jump it
                    jumpNeeded = true;
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                }"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated warp zone logic")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
