import re

with open("FullScreenMario.js", "r") as f:
    content = f.read()

# Update the Threat Assessment block to specifically identify Piranhas, CastleFireballs (Firebars), Podoboos, and BulletBills
# It currently treats all non-items as "threats" if they are in front of Mario, but we need to ensure stationary threats
# (Piranhas in pipes) and orbiting threats (CastleFireballs) are evaluated correctly, and that their hitboxes are respected.

start_pattern = r'                // Predictive Threat Assessment\n                // Forward threats\n                if \(distRight > 0 && distRight < scanDist\) \{'
end_pattern = r'                // Rear threats \(e\.g\., Koopa Shells bouncing back\)'

match_start = re.search(start_pattern, content)
if match_start:
    start_idx = match_start.start()
    match_end = re.search(end_pattern, content[start_idx:])

    if match_end:
        end_idx = start_idx + match_end.start()

        replacement = """                // Predictive Threat Assessment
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
                """

        new_content = content[:start_idx] + replacement + content[end_idx:]

        with open("FullScreenMario.js", "w") as f_out:
            f_out.write(new_content)
        print("Successfully updated threat assessment")
    else:
        print("End pattern not found")
else:
    print("Start pattern not found")
