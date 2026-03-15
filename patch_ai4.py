import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

start_pattern = r'        // --- Logic Engine ---'
end_pattern = r'        // --- Execute Actions ---'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """        // --- Logic Engine ---
        if (thing.AI_State === "grounded") {
            var sprinting = true;
            // Priority 1: Survival (Threat approaching)
            if (nearestThreat && nearestThreatDist < u * (10 + thing.AI_Noise.bravery * 5)) {
                // Threat is close. Jump or flee?
                if (nearestThreat.yvel >= 0) { // If enemy is not jumping at us
                    // Only jump if we are very close to it, else keep running
                    if (nearestThreatDist < u * (4 + thing.AI_Noise.bravery * 3)) {
                        jumpNeeded = true;
                    }
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                    thing.keys.sprint = true;
                } else {
                    // Threat is airborne, retreat slightly
                    thing.keys.leftDown = true;
                    thing.keys.run = 1;
                    sprinting = false;
                }
            }
            // Priority 2: High Reward (Coin/Star)
            else if (nearestReward && nearestRewardDist < scanDist) {
                // Determine if we need to jump for it
                if (nearestReward.bottom < thing.top) {
                    if (nearestRewardDist < u * 6) {
                        jumpNeeded = true;
                    }
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                } else {
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                }
            }
            // Priority 3: Gap ahead
            else if (gapAhead < u * 6) { // Increased gap lookahead so it prepares earlier
                jumpNeeded = true;
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                // If the gap is wide, we need to sprint jump
                if (gapEnd - gapAhead > u * 4) {
                    thing.keys.sprint = true;
                }
            }
            // Priority 4: Obstacle (Wall or Pipe)
            else if (wallAhead < u * 4) { // Increased wall lookahead
                jumpNeeded = true;
                thing.keys.rightDown = true;
                thing.keys.run = 1;
            }
            // Priority 5: Default Drive (Stuck detection)
            else {
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                // If we are holding right but X velocity is 0 or very small (stuck), jump!
                if (Math.abs(thing.xvel) < 0.1) {
                    jumpNeeded = true;
                }

                // Almost always sprint to move faster, occasionally drop sprint due to noise
                if (Math.random() < 0.95) {
                    thing.keys.sprint = true;
                }
            }

            // Lookahead: Set Target for airborne corrections if we decide to jump
            if (jumpNeeded) {
                if (gapAhead < u * 6 && floorNext) {
                    // Jumping a gap: target is just past the edge of the next floor
                    thing.AI_TargetX = floorNext.left + u * 2;
                } else if (wallAhead < scanDist && wallObj) {
                    // Jumping a wall: target is just past the wall
                    thing.AI_TargetX = wallObj.right + u * 2;
                } else if (nearestReward) {
                    // Jumping for reward: target is the reward
                    thing.AI_TargetX = nearestReward.right;
                } else if (nearestThreat) {
                    // Jumping over enemy: target is just past the enemy
                    thing.AI_TargetX = nearestThreat.right + u * 3;
                } else {
                    thing.AI_TargetX = thing.right + u * 12; // Default jump distance
                }

                // Determine jump type (Variable Jump Duration)
                // short hops for small obstacles, full jump for wide gaps or high walls
                var jumpDistance = thing.AI_TargetX - thing.right;
                if (jumpDistance < u * 6 && (!wallObj || wallObj.top > thing.bottom - u * 4)) {
                    thing.AI_JumpType = "short";
                } else {
                    thing.AI_JumpType = "full";
                }
            }

        } else if (thing.AI_State === "airborne") {
            // Mid-Air Corrections (Air Brakes)

            // If we have a target
            if (thing.AI_TargetX) {
                var currentX = thing.left;
                var projectedX = currentX + (thing.xvel * 12); // Project roughly 12 frames ahead

                // Noise: miscalculate projection (simulates player error)
                projectedX += (Math.random() * u * 4 * thing.AI_Noise.recklessness) - (u * 2 * thing.AI_Noise.recklessness);

                if (projectedX > thing.AI_TargetX) {
                    // Overshooting, apply brakes
                    thing.keys.rightDown = false;
                    thing.keys.run = 0;

                    if (projectedX > thing.AI_TargetX + u * 4) {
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

            // Variable Jump Duration Logic
            thing.AI_JumpTimer++;
            var jumpMaxFrames = (thing.AI_JumpType === "short") ? 10 : 25; // Hold jumps slightly longer

            if (thing.AI_JumpTimer > jumpMaxFrames || thing.yvel > 0) {
                // Let go of jump if we reached apex or held it long enough based on jump type
                releaseJump = true;
            } else {
                jumpNeeded = true; // Keep holding jump for height
            }
        }

"""
        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully refined heuristics")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
