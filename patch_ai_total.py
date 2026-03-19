import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

# We'll completely replace the AI_Autopilot_Routine again with the advanced version
# This time we include the delay fix and jump fix directly.

start_pattern = r'/\*\*[\s\*]*\* Highly Advanced Forward-Simulating AI Autopilot Routine.*?FullScreenMario\.prototype\.AI_Autopilot_Routine = function \(thing\) \{'
end_pattern = r'    \};\s+/\*\*\s+\* Movement Function for the player\.'

match_start = re.search(start_pattern, content, re.DOTALL)
if match_start:
    start_idx = match_start.start()

    match_end = re.search(end_pattern, content[start_idx:], re.DOTALL)
    if match_end:
        end_idx = start_idx + match_end.start() + 6

        replacement = """/**
     * Advanced Rule-based AI Autopilot Routine
     * Features: Continuous Floor Detection (fixes hopping), Utility Item Weights,
     * Predictive Threat Assessment (including rear threats), Humanization/Momentum,
     * and Pipe/Warp Zone Navigation.
     */
    FullScreenMario.prototype.AI_Autopilot_Routine = function (thing) {
        var u = thing.EightBitter.unitsize;
        var solids = thing.EightBitter.GroupHolder.getSolidGroup();
        var chars = thing.EightBitter.GroupHolder.getCharacterGroup();

        // --- 1. Initialization & State ---
        if (typeof thing.AI_State === "undefined") {
            thing.AI_State = "grounded";
            thing.AI_TargetX = null;
            thing.AI_JumpTimer = 0;
            thing.AI_ReactionTimer = 0;
            thing.AI_Skill = Math.random(); // 0.0 to 1.0 (1.0 = speedrunner)
            thing.AI_Noise = {
                bravery: Math.random(),
                recklessness: Math.random()
            };
        }

        // Update state
        if (thing.resting || thing.EightBitter.MapScreener.underwater) {
            thing.AI_State = "grounded";
            if (thing.AI_TargetX && thing.left >= thing.AI_TargetX - u*2) {
                thing.AI_TargetX = null; // Reached target
            }
            thing.AI_JumpTimer = 0;
        } else {
            thing.AI_State = "airborne";
        }

        // Reset inputs
        thing.keys.rightDown = false;
        thing.keys.leftDown = false;
        thing.keys.sprint = false;
        thing.keys.run = 0;
        thing.keys.down = 0;
        var jumpNeeded = false;
        var releaseJump = false;
        var enterPipe = false;

        // --- Humanization (Reaction Delay) ---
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

        var scanDist = u * 24; // Look ahead 24 blocks

        // --- 2. Advanced Lookahead & Continuous Floor Detection ---
        var floorCurrent = null;
        var floorEnd = thing.right;
        var wallAhead = Infinity;
        var wallObj = null;
        var transportPipe = null;

        // Initial scan for current floor and immediate walls/pipes
        for (var i = 0; i < solids.length; i++) {
            var s = solids[i];

            // Check walls
            if (s.right > thing.right) {
                if (s.bottom > thing.top && s.top < thing.bottom && s.left > thing.right) {
                    var dist = s.left - thing.right;
                    if (dist < wallAhead && dist < scanDist) {
                        wallAhead = dist;
                        wallObj = s;
                        if (s.transport || (s.title && s.title.indexOf("Pipe") !== -1)) {
                            transportPipe = s;
                        }
                    }
                }
            }

            // Check current floor
            if (s.top >= thing.bottom && s.left <= thing.right && s.right >= thing.left) {
                if (!floorCurrent || s.top < floorCurrent.top) {
                    floorCurrent = s;
                    floorEnd = Math.max(floorEnd, s.right);
                }
            }
        }

        // Aggregate Continuous Floor (Fixes "Hop" problem)
        if (floorCurrent) {
            var merging = true;
            while (merging) {
                merging = false;
                for (var i = 0; i < solids.length; i++) {
                    var s = solids[i];
                    // If block is at same height, and touches/overlaps current floorEnd
                    if (s.top === floorCurrent.top && s.left <= floorEnd + u*0.5 && s.right > floorEnd) {
                        floorEnd = s.right;
                        merging = true;
                    }
                }
            }
        }

        var gapAhead = floorCurrent ? (floorEnd - thing.right) : 0;
        var floorNext = null;
        var gapEnd = Infinity;

        // Find next platform across the gap
        if (gapAhead < scanDist) {
            for (var i = 0; i < solids.length; i++) {
                var s = solids[i];
                if (s.left >= floorEnd && s.top >= thing.bottom) {
                    if (!floorNext || s.left < floorNext.left) {
                        floorNext = s;
                    }
                }
            }
            if (floorNext) {
                gapEnd = floorNext.left - thing.right;
            }
        }

        // --- 3. Utility-Based Decision Making (Items) & Predictive Threats ---
        var bestItem = null;
        var bestItemScore = 0;

        var nearestThreat = null;
        var nearestThreatDist = Infinity;
        var rearThreat = null;
        var rearThreatDist = Infinity;

        for (var i = 0; i < chars.length; i++) {
            var c = chars[i];
            if (c === thing || c.nocollidechar || c.nocollide || c.dead) continue;

            var distRight = c.left - thing.right;
            var distLeft = thing.left - c.right;

            // Utility Scoring for Items
            if (c.title === "StarCoin" || c.title === "Coin" || c.title === "Mushroom" || c.title === "FireFlower" || c.title === "Star" || c.title === "1Up") {
                if (distRight > 0 && distRight < scanDist) {
                    var score = 0;
                    if (c.title === "Mushroom") score = (thing.power === 1) ? 200 : 20;
                    else if (c.title === "FireFlower") score = (thing.power < 3) ? 150 : 20;
                    else if (c.title === "Star") score = 300;
                    else if (c.title === "StarCoin") score = 250;
                    else if (c.title === "Coin") score = 50;
                    else if (c.title === "1Up") score = 250;

                    score -= (distRight * 0.5); // Distance penalty
                    score += (Math.random() * 30 - 15); // Noise

                    if (thing.AI_Skill > 0.8 && score < 100) score = 0; // Speedrunner ignores low value

                    if (score > bestItemScore) {
                        bestItemScore = score;
                        bestItem = c;
                    }
                }
            } else {
                // Predictive Threat Assessment
                // We must handle specific hazards like Piranhas, Podoboos, and Firebars explicitly

                // Firebars / CastleFireballs move in a circle or exist as hazards
                if (c.title === "CastleFireball") {
                    // Check absolute distance to fireballs since they rotate
                    var fireDistX = Math.abs(c.left - thing.right);
                    var fireDistY = Math.abs(c.top - thing.bottom);
                    if (fireDistX < u * 4 && fireDistY < u * 8) { // If it's swinging close
                        if (fireDistX < nearestThreatDist) {
                            nearestThreat = c;
                            nearestThreatDist = fireDistX;
                        }
                    }
                }
                // Piranhas are stationary but move up and down in pipes
                else if (c.title === "Piranha") {
                    if (distRight > 0 && distRight < u * 6) { // Only a threat if we are close
                        // If it's sticking out of the pipe
                        if (c.top < thing.bottom + u*2) {
                            if (distRight < nearestThreatDist) {
                                nearestThreat = c;
                                nearestThreatDist = distRight;
                            }
                        }
                    }
                }
                // Podoboos (Lava bubbles)
                else if (c.title === "Podoboo") {
                    if (distRight > -u*2 && distRight < u * 6) { // Can be a threat if right under us
                        if (c.top < thing.bottom + u*4) {
                            var pDist = Math.abs(distRight);
                            if (pDist < nearestThreatDist) {
                                nearestThreat = c;
                                nearestThreatDist = pDist;
                            }
                        }
                    }
                }
                // Standard enemies (Goombas, Koopas, BulletBills)
                else if (distRight > 0 && distRight < scanDist) {
                    // Extrapolate enemy X based on Mario's speed
                    var estimatedFrames = distRight / Math.max(Math.abs(thing.xvel), 1);
                    var predictedEnemyX = c.left + ((c.xvel || 0) * estimatedFrames);
                    var predictedDist = predictedEnemyX - thing.right;

                    if (predictedDist > -u*2 && predictedDist < nearestThreatDist) {
                        nearestThreat = c;
                        nearestThreatDist = Math.max(0, predictedDist);
                    }
                }
                // Rear threats (e.g., Koopa Shells bouncing back)
                else if (distLeft > 0 && distLeft < u * 10) {
                    if (c.xvel > thing.xvel) { // Approaching from behind faster than we are running
                        var estimatedFrames = distLeft / Math.max(Math.abs(c.xvel - thing.xvel), 1);
                        var predictedEnemyX = c.right + ((c.xvel || 0) * estimatedFrames);
                        var predictedDist = thing.left - predictedEnemyX;

                        if (predictedDist > 0 && predictedDist < rearThreatDist) {
                            rearThreat = c;
                            rearThreatDist = predictedDist;
                        }
                    }
                }
            }
        }

        // Trigger Reaction Delay for new sudden close threats
        if (!thing.AI_LastThreat && (nearestThreatDist < u*6 || rearThreatDist < u*6)) {
            thing.AI_ReactionTimer = Math.floor(Math.random() * 2) + Math.floor((1.0 - thing.AI_Skill) * 2);
            thing.AI_LastThreat = true;
        } else if (nearestThreatDist >= u*6 && rearThreatDist >= u*6) {
            thing.AI_LastThreat = false;
        }

        // --- 4. Logic Engine ---
        if (thing.AI_State === "grounded") {

            // Priority 1: Survival (Rear Threat approaching quickly)
            if (rearThreat && rearThreatDist < u * 4) {
                jumpNeeded = true;
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                thing.keys.sprint = true;
                thing.AI_TargetX = thing.right + u * 10;
            }
            // Priority 2: Survival (Forward Threat)
            else if (nearestThreat && nearestThreatDist < u * (8 + thing.AI_Noise.bravery * 4)) {
                if (nearestThreat.yvel >= -0.5) { // Enemy is grounded or falling
                    if (nearestThreatDist < u * 6) { // Ensure jump happens before hitting the enemy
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
            // Priority 3: Pipe / Warp Zone Navigation
            else if (wallObj && wallAhead < u * 2 && Math.abs(thing.xvel) < 0.2) {
                // We are stuck against a wall. Is it a pipe we need to enter?
                // In FullScreenMario, transport pipes have .transport set or we are at a warp zone (title includes "Pipe")
                if (transportPipe) {
                    var targetPipe = transportPipe;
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
                }
            }
            // Priority 4: High Utility Item
            else if (bestItem && bestItemScore > 60) {
                if (bestItem.bottom < thing.top && (bestItem.left - thing.right) < u * 4) {
                    jumpNeeded = true;
                }
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                thing.AI_TargetX = bestItem.right;
            }
            // Priority 5: Continuous Floor / Gap Detection
            else if (gapAhead < u * 3) {
                jumpNeeded = true;
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                if (gapEnd - gapAhead > u * 4) {
                    thing.keys.sprint = true; // Sprint jump for wide gaps
                }
                if (floorNext) {
                    thing.AI_TargetX = floorNext.left + u * 3;
                } else {
                    thing.AI_TargetX = thing.right + u * 12;
                }
            }
            // Priority 6: Continuous Momentum (Default Drive)
            else {
                thing.keys.rightDown = true;
                thing.keys.run = 1;
                // High skill bots sprint more often to maintain momentum
                if (Math.random() < 0.5 + (thing.AI_Skill * 0.4)) {
                    thing.keys.sprint = true;
                }
                // Stuck safeguard (e.g. 1-2 tight gaps)
                if (Math.abs(thing.xvel) < 0.1 && wallAhead < u * 2) {
                    // Maybe we need to crouch to fit?
                    if (wallObj && wallObj.bottom < thing.top + u*2) {
                         thing.keys.down = true;
                    } else {
                         jumpNeeded = true;
                    }
                }
            }

            if (jumpNeeded && !thing.AI_TargetX) {
                thing.AI_TargetX = thing.right + u * 8; // Default jump target
            }

            if (jumpNeeded) {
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
            }

        } else if (thing.AI_State === "airborne") {
            // --- 5. Mid-Air Corrections (Air Brakes) & Momentum ---
            if (thing.AI_TargetX) {
                var projectedX = thing.left + (thing.xvel * 12);
                projectedX += (Math.random() * u * 4 * thing.AI_Noise.recklessness) - (u * 2 * thing.AI_Noise.recklessness);

                if (projectedX > thing.AI_TargetX) {
                    thing.keys.rightDown = false;
                    thing.keys.run = 0;
                    if (projectedX > thing.AI_TargetX + u * 3) {
                        thing.keys.leftDown = true; // Air brake
                    }
                } else {
                    thing.keys.rightDown = true;
                    thing.keys.run = 1;
                }
            } else {
                 thing.keys.rightDown = true;
                 thing.keys.run = 1;
            }

            // Variable Jump Duration
            thing.AI_JumpTimer++;
            var jumpMaxFrames = (thing.AI_JumpType === "short") ? 8 : 22;

            if (thing.AI_JumpTimer > jumpMaxFrames || thing.yvel > 0) {
                releaseJump = true;
            } else {
                jumpNeeded = true;
            }
        }

        // --- Execute Actions ---
        if (enterPipe) {
            thing.keys.down = true;
        } else if (jumpNeeded && thing.canjump !== false && (thing.resting || thing.EightBitter.MapScreener.underwater)) {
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
            thing.keys.up = true;
        }
    }"""

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully applied AI architecture")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
