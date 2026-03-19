import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'/\*\*[\s\*]*\* Highly Advanced Forward-Simulating AI Autopilot Routine.*?FullScreenMario\.prototype\.AI_Autopilot_Routine = function \(thing\) \{'
end_pattern = r'    \};\s+/\*\*\s+\* Movement Function for the player\.'

match_start = re.search(start_pattern, content, re.DOTALL)
if match_start:
    start_idx = match_start.start()

    match_end = re.search(end_pattern, content[start_idx:], re.DOTALL)
    if match_end:
        end_idx = start_idx + match_end.start() + 6

        replacement = """/**
     * Rule-based AI Autopilot Routine
     * Lightweight heuristic engine designed to scale for multiplayer.
     * Evaluates immediate threats, finds safe landing zones, and
     * applies mid-air corrections to prevent overshooting.
     * Includes intentional randomness (noise) for variability.
     */
    FullScreenMario.prototype.AI_Autopilot_Routine = function (thing) {
        var u = thing.EightBitter.unitsize;
        var solids = thing.EightBitter.GroupHolder.getSolidGroup();
        var chars = thing.EightBitter.GroupHolder.getCharacterGroup();

        // --- Initialization & State ---
        if (typeof thing.AI_State === "undefined") {
            thing.AI_State = "grounded"; // "grounded" or "airborne"
            thing.AI_TargetX = null;
            thing.AI_JumpTimer = 0;
            thing.AI_Noise = {
                hesitation: 0,
                bravery: Math.random(), // 0.0 to 1.0, determines how close to get to enemies
                recklessness: Math.random() // 0.0 to 1.0, affects braking precision
            };
        }

        // Update state
        if (thing.resting || thing.EightBitter.MapScreener.underwater) {
            thing.AI_State = "grounded";
            thing.AI_TargetX = null;
            thing.AI_JumpTimer = 0;
        } else {
            thing.AI_State = "airborne";
        }

        // Reset inputs
        thing.keys.rightDown = false;
        thing.keys.leftDown = false;
        thing.keys.sprint = false;
        thing.keys.run = 0;
        var jumpNeeded = false;
        var releaseJump = false;

        // --- Lookahead (Finding the next safe floor tile & threats) ---
        var scanDist = u * 20; // Look ahead 20 blocks
        var nearestThreat = null;
        var nearestThreatDist = Infinity;
        var nearestReward = null;
        var nearestRewardDist = Infinity;

        // Threat/Reward scanning
        for (var i = 0; i < chars.length; i++) {
            var c = chars[i];
            if (c === thing || c.nocollidechar || c.nocollide || c.dead) continue;

            var dist = c.left - thing.right;
            if (dist > 0 && dist < scanDist) {
                if (c.title === "StarCoin" || c.title === "Coin" || c.title === "Mushroom" || c.title === "FireFlower" || c.title === "Star") {
                    if (dist < nearestRewardDist) {
                        nearestReward = c;
                        nearestRewardDist = dist;
                    }
                } else {
                    // It's a threat
                    if (dist < nearestThreatDist) {
                        nearestThreat = c;
                        nearestThreatDist = dist;
                    }
                }
            }
        }

        // Floor scanning
        var nextGapStart = Infinity;
        var nextGapEnd = -1;
        var wallAhead = Infinity;

        // Simple scan for gaps and walls directly in front of the player
        for (var i = 0; i < solids.length; i++) {
            var s = solids[i];
            // Only care about things to the right
            if (s.right > thing.right) {
                // If it's a wall blocking our path
                if (s.bottom > thing.top && s.top < thing.bottom && s.left > thing.right) {
                    var dist = s.left - thing.right;
                    if (dist < wallAhead && dist < scanDist) {
                        wallAhead = dist;
                    }
                }
            }
        }

        // --- Noise / Randomness ---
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

        // --- Logic Engine ---
        if (thing.AI_State === "grounded") {
            // Priority 1: Survival (Threat approaching)
            if (nearestThreat && nearestThreatDist < u * (4 + thing.AI_Noise.bravery * 3)) {
                // Threat is close. Jump or flee?
                if (nearestThreat.yvel >= 0) { // If enemy is not jumping at us
                    jumpNeeded = true;
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                    thing.keys.sprint = true;
                } else {
                    // Threat is airborne, retreat slightly
                    thing.keys.leftDown = true;
                    thing.keys.run = 1;
                }
            }
            // Priority 2: Obstacle (Wall or Pipe)
            else if (wallAhead < u * 3) {
                jumpNeeded = true;
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                // If we are stuck against a wall and not moving, jump
                if (Math.abs(thing.xvel) < 0.1) {
                    jumpNeeded = true;
                }
            }
            // Priority 3: Gap ahead (Simplified gap detection using wall logic or stuck logic)
            // If stuck and no wall, might be a small gap or pipe
            else if (Math.abs(thing.xvel) < 0.1 && thing.keys.rightDown) {
                jumpNeeded = true;
            }
            // Priority 4: Default Drive
            else {
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                // Sometimes sprint
                if (Math.random() > 0.3) {
                    thing.keys.sprint = true;
                }
            }

            // Set Target for airborne corrections if we decide to jump
            if (jumpNeeded) {
                // Estimate target X based on what we are jumping over
                if (wallAhead < scanDist) {
                    thing.AI_TargetX = thing.right + wallAhead + u * 4; // Target landing past the wall
                } else if (nearestThreat) {
                    thing.AI_TargetX = nearestThreat.right + u * 2;
                } else {
                    thing.AI_TargetX = thing.right + u * 10; // Default jump distance
                }
            }

        } else if (thing.AI_State === "airborne") {
            // Mid-Air Corrections (Air Brakes)

            // If we have a target
            if (thing.AI_TargetX) {
                var currentX = thing.left;
                var projectedX = currentX + (thing.xvel * 15); // Project roughly 15 frames ahead

                // Noise: miscalculate projection
                projectedX += (Math.random() * u * 4 * thing.AI_Noise.recklessness) - (u * 2 * thing.AI_Noise.recklessness);

                if (projectedX > thing.AI_TargetX) {
                    // Overshooting, apply brakes
                    thing.keys.rightDown = false;
                    thing.keys.run = 0;

                    if (projectedX > thing.AI_TargetX + u * 2) {
                        // Severe overshoot, tap left
                        thing.keys.leftDown = true;
                    }
                } else {
                    // Not overshooting, keep holding right
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                }
            } else {
                 // No specific target, default to holding right
                 thing.keys.rightDown = true;
                 thing.keys.run = 1;
            }

            // Variable Jump Duration
            thing.AI_JumpTimer++;
            if (thing.AI_JumpTimer > 15 || thing.yvel > 0) {
                // Let go of jump if we reached apex or held it long enough
                releaseJump = true;
            } else {
                jumpNeeded = true; // Keep holding jump for height
            }
        }

        // --- Execute Actions ---
        if (jumpNeeded && thing.canjump !== false && (thing.resting || thing.EightBitter.MapScreener.underwater)) {
            thing.keys.jump = 1;
            thing.canjump = thing.keys.jumplev = 0;
            if (thing.power > 1) {
                thing.EightBitter.AudioPlayer.play("Jump Super", true);
            } else {
                thing.EightBitter.AudioPlayer.play("Jump Small", true);
            }
            thing.keys.up = true;
        } else if (releaseJump && !thing.EightBitter.MapScreener.underwater) {
            thing.keys.jump = thing.keys.up = 0;
            thing.canjump = true;
        } else if (jumpNeeded) {
            thing.keys.up = true; // Retain jump hold
        }
    }"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully replaced AI_Autopilot_Routine")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
