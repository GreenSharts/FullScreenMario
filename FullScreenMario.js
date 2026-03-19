        // Trigger Reaction Delay for new sudden close threats
        if (!thing.AI_LastThreat && (nearestThreatDist < u*6 || rearThreatDist < u*6)) {
            // Keep the delay extremely small (0-2 frames) so it's not sluggish, just imperfect
            thing.AI_ReactionTimer = Math.floor(Math.random() * 2) + Math.floor((1.0 - thing.AI_Skill) * 2);
            thing.AI_LastThreat = true;
            // Removed the return statement here so it immediately processes the threat
            // after setting the small delay for the next frame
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
            // Priority 3: Pipe / Warp Zone Navigation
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
                }            }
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
    }

    /**
     * Movement Function for the player. It reacts to almost all actions that
     * to be done, but is horribly written so that is all the documentation you
     * get here. Sorry! Sections are labeled on the inside.
     *
     * @param {Player} thing
     */
    function movePlayer(thing) {
        // High-Level AI Hook
        if (thing.player && thing.AI_Autopilot && !thing.EightBitter.MapScreener.nokeys) {
            thing.EightBitter.AI_Autopilot_Routine(thing);
        }

        // Not jumping
        if (!thing.keys.up) {
            thing.keys.jump = 0;
        }
        // Jumping
        else if (
            thing.keys.jump > 0
            && (thing.yvel <= 0 || thing.EightBitter.MapScreener.underwater)
        ) {
            if (thing.EightBitter.MapScreener.underwater) {
                thing.EightBitter.animatePlayerPaddling(thing);
                thing.EightBitter.removeClass(thing, "running");
            }

            if (thing.resting) {
                if (thing.resting.xvel) {
                    thing.xvel += thing.resting.xvel;
                }
                thing.resting = undefined;
            }
            // Jumping, not resting
            else {
                if (!thing.jumping && !thing.EightBitter.MapScreener.underwater) {
                    thing.EightBitter.switchClass(thing, "running skidding", "jumping");
                }
                thing.jumping = true;

                if (thing.power > 1 && thing.crouching) {
                    thing.EightBitter.removeClass(thing, "jumping");
                }
            }
            if (!thing.EightBitter.MapScreener.underwater) {
                if (thing.keys.jumplev === 0) {
                    var absDX = Math.abs(thing.xvel) / (thing.EightBitter.unitsize / 2);
                    var jumpIdx = Math.floor(absDX);
                    if (jumpIdx > 3) {
                        jumpIdx = 3;
                    }
                    var jumpForces = [-3.5, -3.625, -3.75, -4];
                    thing.yvel = jumpForces[jumpIdx] * (thing.EightBitter.unitsize / 2);
                }
                thing.keys.jumplev += 1;
            }
        }

        if (!thing.resting && !thing.EightBitter.MapScreener.underwater) {
            if (thing.yvel < -1 * thing.EightBitter.unitsize && thing.keys.up) {
                thing.gravity = thing.EightBitter.unitsize / 32;
            } else {
                thing.gravity = thing.EightBitter.unitsize * 5 / 32;
            }
        } else {
            thing.gravity = thing.EightBitter.MapScreener.gravity;
        }

        // Crouching
        if (thing.keys.crouch && !thing.crouching && thing.resting) {
            if (thing.power > 1) {
                thing.crouching = true;
                thing.EightBitter.removeClass(thing, "running");
                thing.EightBitter.addClass(thing, "crouching");
                thing.EightBitter.setHeight(thing, 11, true, true);
                thing.height = 11;
                thing.tolyOld = thing.toly;
                thing.toly = thing.EightBitter.unitsize * 4;
                thing.EightBitter.updateBottom(thing, 0);
                thing.EightBitter.updateSize(thing);
            }
            // Pipe movement
            if (thing.resting.actionTop) {
                thing.EightBitter.ModAttacher.fireEvent("onPlayerActionTop", thing, thing.resting);
                thing.resting.actionTop(thing, thing.resting);
            }
        }

        // Running
        if (!thing.EightBitter.MapScreener.nokeys && thing.keys.run === 0) {
            if (thing.keys.leftDown) {
                thing.keys.run = -1;
            } else if (thing.keys.rightDown) {
                thing.keys.run = 1;
            }
        }

        var hitDir = thing.crouching ? 0 : thing.keys.run;
        var playerInAir = !thing.resting;
        var sprinting = thing.keys.sprint && !thing.EightBitter.MapScreener.underwater;

        var u2 = thing.EightBitter.unitsize / 2;
        var topSpeed = (sprinting ? 2.5 : 1.5) * u2;
        var accelFric = (thing.power > 1 ? 14 : 10) / 256 * u2;
        var accelSkid = 32 / 256 * u2;
        var accelNormal = 14 / 256 * u2;

        if (hitDir === 0) {
            if (!playerInAir) {
                if (thing.xvel < 0) {
                    thing.xvel += accelFric;
                    if (thing.xvel > 0) {
                        thing.xvel = 0;
                    }
                } else if (thing.xvel > 0) {
                    thing.xvel -= accelFric;
                    if (thing.xvel < 0) {
                        thing.xvel = 0;
                    }
                }
            }
            if (thing.skidding) {
                thing.EightBitter.removeClass(thing, "skidding");
                thing.skidding = false;
            }
        } else {
            var absDX = Math.abs(thing.xvel);
            if ((thing.xvel > 0 && hitDir < 0) || (thing.xvel < 0 && hitDir > 0)) {
                thing.xvel += hitDir * accelSkid;
                if (!thing.skidding) {
                    thing.EightBitter.addClass(thing, "skidding");
                    thing.skidding = true;
                }
            } else {
                if (absDX < topSpeed) {
                    thing.xvel += hitDir * accelNormal;
                } else if (absDX > topSpeed) {
                    if (!playerInAir) {
                        thing.xvel -= hitDir * accelFric;
                    }
                }
                if (thing.skidding) {
                    thing.EightBitter.removeClass(thing, "skidding");
                    thing.skidding = false;
                }
            }
        }

        // Movement mods
        // Slowing down
        if (Math.abs(thing.xvel) < .14) {
            if (thing.running) {
                thing.running = false;
                if (thing.power == 1) {
                    thing.EightBitter.setPlayerSizeSmall(thing);
                }
                thing.EightBitter.removeClasses(thing, "running skidding one two three");
                thing.EightBitter.addClass(thing, "still");
                thing.EightBitter.TimeHandler.cancelClassCycle(thing, "running");
            }
        }
        // Not moving slowly
        else if (!thing.running) {
            thing.running = true;
            thing.EightBitter.animatePlayerRunningCycle(thing);
            if (thing.power == 1) {
                thing.EightBitter.setPlayerSizeSmall(thing);
            }
        }
        if (thing.xvel > 0) {
            thing.xvel = Math.min(thing.xvel, thing.maxspeed);
            if (thing.moveleft && (thing.resting || thing.EightBitter.MapScreener.underwater)) {
                thing.EightBitter.unflipHoriz(thing);
                thing.moveleft = false;
            }
        }
        else if (thing.xvel < 0) {
            thing.xvel = Math.max(thing.xvel, thing.maxspeed * -1);
            if (!thing.moveleft && (thing.resting || thing.EightBitter.MapScreener.underwater)) {
                thing.moveleft = true;
                thing.EightBitter.flipHoriz(thing);
            }
        }

        // Resting stops a bunch of other stuff
        if (thing.resting) {
            // Hopping
            if (thing.hopping) {
                thing.hopping = false;
                thing.EightBitter.removeClass(thing, "hopping");
                if (thing.xvel) {
                    thing.EightBitter.addClass(thing, "running");
                }
            }
            // Jumping
            thing.keys.jumplev = thing.yvel = thing.jumpcount = 0;
            if (thing.jumping) {
                thing.jumping = false;
                thing.EightBitter.removeClass(thing, "jumping");
                if (thing.power == 1) {
                    thing.EightBitter.setPlayerSizeSmall(thing);
                }
                thing.EightBitter.addClass(thing, Math.abs(thing.xvel) < .14 ? "still" : "running");
            }
            // Paddling
            if (thing.paddling) {
                thing.paddling = thing.swimming = false;
                thing.EightBitter.TimeHandler.cancelClassCycle(thing, "paddling");
                thing.EightBitter.removeClasses(thing, "paddling swim1 swim2");
                thing.EightBitter.addClass(thing, "running");
            }
        }
    }

    /**
     * Alternate movement Function for players attached to a Vine. They may
     * climb up or down the Vine, or jump off.
     *
     * @param {Player} thing
     */
    function movePlayerVine(thing) {
        var attachedSolid = thing.attachedSolid,
            animatedClimbing;

        if (!attachedSolid) {
            thing.movement = thing.EightBitter.movePlayer;
            return;
        }

        if (thing.bottom < thing.attachedSolid.top) {
            thing.EightBitter.unattachPlayer(thing, thing.attachedSolid);
            return;
        }

        // Running away from the vine means dropping off
        if (thing.keys.run !== 0 && thing.keys.run === thing.attachedDirection) {
            // Leaving to the left
            if (thing.attachedDirection === -1) {
                thing.EightBitter.setRight(thing, attachedSolid.left - thing.EightBitter.unitsize);
            }
            // Leaving to the right
            else if (thing.attachedDirection === 1) {
                thing.EightBitter.setLeft(thing, attachedSolid.right + thing.EightBitter.unitsize);
            }

            thing.EightBitter.unattachPlayer(thing, attachedSolid);
            return;
        }

        // If the player is moving up, simply move up
        if (thing.keys.up) {
            animatedClimbing = true;
            thing.EightBitter.shiftVert(thing, thing.EightBitter.unitsize / -4);
        }
        // If the thing is moving down, move down and check for unattachment
        else if (thing.keys.crouch) {
            animatedClimbing = true;
            thing.EightBitter.shiftVert(thing, thing.EightBitter.unitsize / 2);
            if (thing.top > attachedSolid.bottom) {
                thing.EightBitter.unattachPlayer(thing, thing.attachedSolid);
            }
            return;
        } else {
            animatedClimbing = false;
        }

        if (animatedClimbing && !thing.animatedClimbing) {
            thing.EightBitter.addClass(thing, "animated");
        } else if (!animatedClimbing && thing.animatedClimbing) {
            thing.EightBitter.removeClass(thing, "animated");
        }

        thing.animatedClimbing = animatedClimbing;

        if (thing.bottom < thing.EightBitter.MapScreener.top - thing.EightBitter.unitsize * 4) {
            thing.EightBitter.setLocation(thing.attachedSolid.transport);
        }
    }

    /**
     * Movement Function for players pressing down onto a Springboard. This does
     * basically nothing except check for when the player is off the spring or
     * the spring is fully contracted. The former restores the player's movement
     * and the latter clears it (to be restored in moveSpringboardUp).
     *
     * @param {Player} thing
     */
    function movePlayerSpringboardDown(thing) {
        var other = thing.spring;

        // If the player has moved off the spring, get outta here
        if (!thing.EightBitter.isThingTouchingThing(thing, other)) {
            thing.movement = thing.EightBitter.movePlayer;
            other.movement = thing.EightBitter.moveSpringboardUp;
            thing.spring = false;
            return;
        }

        // If the spring is fully contracted, go back up
        if (
            other.height < thing.EightBitter.unitsize * 2.5
            || other.tension < thing.EightBitter.unitsize / 32
        ) {
            thing.movement = undefined;
            other.movement = thing.EightBitter.moveSpringboardUp;
            return;
        }

        // Make sure it's hard to slide off
        if (
            thing.left < other.left + thing.EightBitter.unitsize * 2
            || thing.right > other.right - thing.EightBitter.unitsize * 2
        ) {
            thing.xvel /= 1.4;
        }

        thing.EightBitter.reduceHeight(other, other.tension, true);
        other.tension /= 2;
        thing.EightBitter.setBottom(thing, other.top);
        thing.EightBitter.updateSize(other);
    }


    // Animations

    /**
     * Animates a solid that has just had its bottom "bumped" by a player. It
     * moves with a dx that is initially negative (up) and increases (to down).
     *
     * @param {Solid} thing
     */
    function animateSolidBump(thing) {
        var dx = -3;

        thing.EightBitter.TimeHandler.addEventInterval(function (thing) {
            thing.EightBitter.shiftVert(thing, dx);
            dx += .5;
            if (dx === 3.5) {
                thing.up = false;
                return true;
            }
        }, 1, Infinity, thing);
    }

    /**
     * Animates a Block to switch from unused to used.
     *
     * @param {Block} thing
     */
    function animateBlockBecomesUsed(thing) {
        thing.used = true;
        thing.EightBitter.switchClass(thing, "unused", "used");
    }

    /**
     * Animates a solid to have its contents emerge. A new Thing based on the
     * contents is spawned directly on top of (visually behind) the solid, and
     * has its animate callback triggered.
     *
     * @param {Solid} thing
     * @param {Player} other
     * @remarks If the contents are "Mushroom" and a large player hits the
     *          solid, they turn into "FireFlower".
     */
    function animateSolidContents(thing, other) {
        var output;

        if (
            other
            && other.player
            && other.power > 1
            && thing.contents === "Mushroom"
        ) {
            thing.contents = "FireFlower";
        }

        output = thing.EightBitter.addThing(thing.contents);
        thing.EightBitter.setMidXObj(output, thing);
        thing.EightBitter.setTop(output, thing.top);
        output.blockparent = thing;
        output.animate(output, thing);

        return output;
    }

    /**
     * Animates a Brick turning into four rotating shards flying out of it. The
     * shards have an initial x- and y-velocities, and die after 70 steps.
     *
     * @param {Brick} thing
     */
    function animateBrickShards(thing) {
        var unitsize = thing.EightBitter.unitsize,
            shard,
            left, top,
            i;

        for (i = 0; i < 4; i += 1) {
            left = thing.left + (i < 2) * thing.width * unitsize - unitsize * 2;
            top = thing.top + (i % 2) * thing.height * unitsize - unitsize * 2;

            shard = thing.EightBitter.addThing("BrickShard", left, top);
            shard.xvel = shard.speed = unitsize / 2 - unitsize * (i > 1);
            shard.yvel = unitsize * -1.4 + i % 2;

            thing.EightBitter.TimeHandler.addEvent(
                thing.EightBitter.killNormal, 70, shard
            );
        }
    }

    /**
     * Standard animation Function for Things emerging from a solid as contents.
     * They start at inside the solid, slowly move up, then moveSimple until
     * they're off the solid, at which point they revert to their normal
     * movement.
     *
     * @param {Thing} thing
     * @param {Solid} other
     */
    function animateEmerge(thing, other) {
        thing.nomove = thing.nocollide = thing.nofall = thing.alive = true;

        thing.EightBitter.flipHoriz(thing);
        thing.EightBitter.AudioPlayer.play("Powerup Appears");
        thing.EightBitter.arraySwitch(thing,
            thing.EightBitter.GroupHolder.getCharacterGroup(),
            thing.EightBitter.GroupHolder.getSceneryGroup()
        );

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            thing.EightBitter.shiftVert(thing, thing.EightBitter.unitsize / -8);

            // Only stop once the bottom has reached the solid's top
            if (thing.bottom > other.top) {
                return;
            }

            thing.EightBitter.setBottom(thing, other.top);
            thing.EightBitter.GroupHolder.switchObjectGroup(
                thing, "Scenery", "Character"
            );
            thing.nomove = thing.nocollide = thing.nofall = thing.moveleft = false;

            if (thing.emergeOut) {
                thing.emergeOut(thing, other);
            }

            // Wait for movement until moveSimple moves this off the solid
            if (thing.movement) {
                thing.movementSave = thing.movement;
                thing.movement = thing.EightBitter.moveSimple;

                thing.EightBitter.TimeHandler.addEventInterval(function () {
                    if (thing.resting !== other) {
                        thing.EightBitter.TimeHandler.addEvent(function () {
                            thing.movement = thing.movementSave;
                        }, 1);
                        return true;
                    }
                }, 1, Infinity);
            }

            return true;
        }, 1, Infinity);
    }

    /**
     * Animation Function for Coins emerging from (or being hit by) a solid. The
     * Coin switches to the Scenery group, rotates between animation classes,
     * moves up then down then dies, plays the "Coin" sound, and increaes the
     * "coins" and "score" statistics.
     *
     * @param {Coin} thing
     * @param {Solid} other
     */
    function animateEmergeCoin(thing, other) {
        thing.nocollide = thing.alive = thing.nofall = true;
        thing.yvel -= thing.EightBitter.unitsize;

        thing.EightBitter.switchClass(thing, "still", "anim");
        thing.EightBitter.GroupHolder.switchObjectGroup(thing, "Character", "Scenery");

        thing.EightBitter.AudioPlayer.play("Coin");
        thing.EightBitter.StatsHolder.increase("coins", 1);
        thing.EightBitter.StatsHolder.increase("score", 200);

        thing.EightBitter.TimeHandler.cancelClassCycle(thing, 0);
        thing.EightBitter.TimeHandler.addClassCycle(thing, [
            "anim1", "anim2", "anim3", "anim4", "anim3", "anim2"
        ], 0, 5);

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            thing.EightBitter.moveCoinEmerge(thing, other);
            return !thing.EightBitter.isThingAlive(thing);
        }, 1, Infinity);

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.EightBitter.killNormal(thing);
        }, 49);

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.yvel *= -1;
        }, 25);
    }

    /**
     * Animation Function for a Vine emerging from a solid. It continues to grow
     * as normal via moveVine for 700 steps, then has its movement erased to
     * stop.
     *
     * @param {Vine} thing
     * @param {Solid} solid
     */
    function animateEmergeVine(thing, solid) {
        // This allows the thing's movement to keep it on the solid
        thing.attachedSolid = solid;

        thing.EightBitter.setHeight(thing, 0);
        thing.EightBitter.AudioPlayer.play("Vine Emerging");
        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.nocollide = false;
        }, 14);

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.movement = undefined;
        }, 700);
    }

    /**
     * Animates a "flicker" effect on a Thing by repeatedly toggling its hidden
     * flag for a little while.
     *
     * @param {Thing} thing
     * @param {Number} [cleartime]   How long to wait to stop the effect (by
     *                               default, 49).
     * @param {Number} [interval]   How many steps between hidden toggles (by
     *                              default, 2).
     */
    function animateFlicker(thing, cleartime, interval) {
        cleartime = Math.round(cleartime) || 49;
        interval = Math.round(interval) || 2;

        thing.flickering = true;

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            thing.hidden = !thing.hidden;
            if (!thing.hidden) {
                thing.EightBitter.PixelDrawer.setThingSprite(thing);
            }
        }, interval, cleartime);

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.flickering = thing.hidden = false;
            thing.EightBitter.PixelDrawer.setThingSprite(thing);
        }, cleartime * interval + 1);
    }

    /**
     * Animate Function for a HammerBro to throw a hammer. The HammerBro
     * switches to the "throwing" class, waits and throws a few repeats, then
     * goes back to normal.
     *
     * @param {HammerBro} thing
     * @param {Number} count   How many times left there are to throw a hammer.
     *                         If equal to 3, a hammer will not be thrown (to
     *                         mimic the pause in the original game).
     * @remarks This could probably be re-written.
     */
    function animateThrowingHammer(thing, count) {
        if (
            !thing.EightBitter.isThingAlive(thing)
            || thing.right < thing.EightBitter.unitsize * -32
        ) {
            return true;
        }

        if (count !== 3) {
            thing.EightBitter.switchClass(thing, "thrown", "throwing");
        }

        thing.EightBitter.TimeHandler.addEvent(function () {
            if (!thing.EightBitter.isThingAlive(thing)) {
                return;
            }

            // Throw the hammer...
            if (count !== 3) {
                thing.EightBitter.switchClass(thing, "throwing", "thrown");
                thing.EightBitter.addThing(
                    ["Hammer", {
                        "xvel": thing.lookleft
                            ? thing.EightBitter.unitsize / -1.4
                            : thing.EightBitter.unitsize / 1.4,
                        "yvel": thing.EightBitter.unitsize * -1.4,
                        "gravity": thing.EightBitter.MapScreener.gravity / 2.1
                    }],
                    thing.left - thing.EightBitter.unitsize * 2,
                    thing.top - thing.EightBitter.unitsize * 2
                );
            }

            // ...and go again
            if (count > 0) {
                thing.EightBitter.TimeHandler.addEvent(
                    thing.EightBitter.animateThrowingHammer,
                    7, thing, count - 1
                );
            } else {
                thing.EightBitter.TimeHandler.addEvent(
                    thing.EightBitter.animateThrowingHammer,
                    70, thing, 7
                );
                thing.EightBitter.removeClass(thing, "thrown");
            }
        }, 14);
    }

    /**
     * Animation Function for when Bowser jumps. This will only trigger if he is
     * facing left and a player exists. If either Bowser or the player die, it
     * is cancelled. He is given a negative yvel to jump, and the nocollidesolid
     * flag is enabled as long as he is rising.
     *
     * @param {Bowser} thing
     */
    function animateBowserJump(thing) {
        if (!thing.lookleft || !thing.EightBitter.player) {
            return;
        }

        if (
            !thing.EightBitter.isThingAlive(thing)
            || !thing.EightBitter.isThingAlive(thing.EightBitter.player)
        ) {
            return true;
        }

        thing.resting = undefined;
        thing.yvel = thing.EightBitter.unitsize * -1.4;

        // If there is a platform, don't bump into it
        thing.nocollidesolid = true;
        thing.EightBitter.TimeHandler.addEventInterval(function () {
            if (thing.dead || thing.yvel > thing.EightBitter.unitsize) {
                thing.nocollidesolid = false;
                return true;
            }
        }, 3, Infinity);
    }

    /**
     * Animation Function for when Bowser fires. This will only trigger if he is
     * facing left and a player exists. If either Bowser or the player die, it
     * is cancelled. His mouth is closed and an animateBowserFireOpen call is
     * scheduled to complete the animation.
     *
     * @param {Bowser} thing
     */
    function animateBowserFire(thing) {
        if (!thing.lookleft || !thing.lookleft || !thing.EightBitter.player) {
            return;
        }

        if (
            !thing.EightBitter.isThingAlive(thing)
            || !thing.EightBitter.isThingAlive(thing.EightBitter.player)
        ) {
            return true;
        }

        // Close the mouth
        thing.EightBitter.addClass(thing, "firing");
        thing.EightBitter.AudioPlayer.playLocal("Bowser Fires", thing.left);

        // After a bit, re-open and fire
        thing.EightBitter.TimeHandler.addEvent(
            animateBowserFireOpen, 14, thing
        );
    }

    /**
     * Animation Function for when Bowser actually fires. A BowserFire Thing is
     * placed at his mouth, given a (rounded to unitsize * 8) destination y, and
     * sent firing to the player.
     *
     * @param {Bowser} thing
     */
    function animateBowserFireOpen(thing) {
        var unitsize = thing.EightBitter.unitsize,
            ylev = Math.max(
                -thing.height * unitsize,
                Math.round(thing.EightBitter.player.bottom / (unitsize * 8))
                    * unitsize * 8
            );

        if (!thing.EightBitter.isThingAlive(thing)) {
            return true;
        }

        thing.EightBitter.removeClass(thing, "firing");
        thing.EightBitter.addThing(
            ["BowserFire", {
                "ylev": ylev
            }],
            thing.left - thing.EightBitter.unitsize * 8,
            thing.top + thing.EightBitter.unitsize * 4
        );
    }

    /**
     * Animation Function for when Bowser throws a Hammer. It's similar to a
     * HammerBro, but the hammer appears on top of Bowser for a few steps
     * before being thrown in the direction Bowser is facing (though it will
     * only be added if facing left).
     *
     * @param {Bowser} thing
     */
    function animateBowserThrow(thing) {
        if (!thing.lookleft || !thing.EightBitter.isThingAlive(thing)) {
            return;
        }

        var hammer = thing.EightBitter.addThing(
            "Hammer",
            thing.left + thing.EightBitter.unitsize * 2,
            thing.top - thing.EightBitter.unitsize * 2
        );

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            if (!thing.EightBitter.isThingAlive(thing)) {
                thing.EightBitter.killNormal(hammer);
                return true;
            }

            thing.EightBitter.setTop(
                hammer, thing.top - thing.EightBitter.unitsize * 2
            );
            if (thing.lookleft) {
                thing.EightBitter.setLeft(
                    hammer,
                    thing.left + thing.EightBitter.unitsize * 2,
                    thing.top - thing.EightBitter.unitsize * 2
                );
            } else {
                thing.EightBitter.setLeft(
                    hammer,
                    thing.right - thing.EightBitter.unitsize * 2,
                    thing.top - thing.EightBitter.unitsize * 2
                );
            }
        }, 1, 14);

        thing.EightBitter.TimeHandler.addEvent(function () {
            hammer.xvel = thing.EightBitter.unitsize * 1.17;
            hammer.yvel = thing.EightBitter.unitsize * -2.1;
            // hammer.gravity = thing.EightBitter.MapScreener.gravity / 1.4;
            if (thing.lookleft) {
                hammer.xvel *= -1;
            }
        }, 14);
    }

    /**
     * Animation Function for when Bowser freezes upon the player hitting a
     * CastleAxe. Velocity and movement are paused, then nofall is disabled
     * after 70 steps.
     *
     * @param {Bowser} thing
     */
    function animateBowserFreeze(thing) {
        thing.nofall = true;
        thing.nothrow = true;
        thing.movement = false;
        thing.dead = true;
        thing.EightBitter.thingPauseVelocity(thing);

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.nofall = false;
        }, 70);
    }

    /**
     * Animation Function for a standard jump, such as what HammerBros do. The
     * jump may be in either up or down, chosen at random by the NumberMaker.
     * Steps are taken to ensure the Thing does not collide at improper points
     * during the jump.
     *
     * @param {Thing} thing
     */
    function animateJump(thing) {
        // Finish
        if (!thing.EightBitter.isThingAlive(thing)) {
            return true;
        }

        // Skip
        if (!thing.resting) {
            return;
        }

        // Jump up?
        if (
            thing.EightBitter.MapScreener.floor - (
                thing.bottom / thing.EightBitter.unitsize
            ) >= 30
            && thing.resting.title !== "Floor"
            && thing.EightBitter.NumberMaker.randomBoolean()
        ) {
            thing.falling = true;
            thing.yvel = thing.EightBitter.unitsize * -.7;
            thing.EightBitter.TimeHandler.addEvent(function () {
                thing.falling = false;
            }, 42);
        }
        // Jump down
        else {
            thing.nocollidesolid = true;
            thing.yvel = thing.EightBitter.unitsize * -2.1;
            thing.EightBitter.TimeHandler.addEvent(function () {
                thing.nocollidesolid = false;
            }, 42);
        }

        thing.resting = undefined;
    }

    /**
     * Animation Function for Bloopers starting to "unsqueeze". The "squeeze"
     * class is removed, their height is reset to 12, and their counter reset.
     *
     * @param {Blooper} thing
     */
    function animateBlooperUnsqueezing(thing) {
        thing.counter = 0;
        thing.squeeze = false;

        thing.EightBitter.removeClass(thing, "squeeze");
        thing.EightBitter.setHeight(thing, 12, true, true);
    }

    /**
     * Animation Function for Podoboos jumping up. Their top is recorded and a
     * large negative yvel is given; after the jumpheight number of steps, they
     * fall back down.
     *
     * @param {Podoboo} thing
     */
    function animatePodobooJumpUp(thing) {
        thing.starty = thing.top;
        thing.yvel = thing.speed * -1;

        thing.EightBitter.TimeHandler.addEvent(
            thing.EightBitter.animatePodobooJumpDown,
            thing.jumpHeight,
            thing
        );
    }

    /**
     * Animation Function for when a Podoboo needs to stop jumping. It obtains
     * the movePodobooFalling movement to track its descent.
     *
     * @param {Podoboo} thing
     */
    function animatePodobooJumpDown(thing) {
        thing.movement = thing.EightBitter.movePodobooFalling;
    }

    /**
     * Animation Function for a Lakitu throwing a SpinyEgg. The Lakitu hides
     * behind its cloud ("hiding" class), waits 21 steps, then throws an egg up
     * and comes out of "hiding".
     *
     * @param {Lakitu} thing
     */
    function animateLakituThrowingSpiny(thing) {
        if (thing.fleeing || !thing.EightBitter.isThingAlive(thing)) {
            return true;
        }

        thing.EightBitter.switchClass(thing, "out", "hiding");
        thing.EightBitter.TimeHandler.addEvent(function () {
            if (thing.dead) {
                return;
            }
            var spawn = thing.EightBitter.addThing(
                "SpinyEgg", thing.left, thing.top
            );
            spawn.yvel = thing.EightBitter.unitsize * -2.1;
            thing.EightBitter.switchClass(thing, "hiding", "out");
        }, 21);
    }

    /**
     * Animation Function for when a SpinyEgg hits the ground. The SpinyEgg is
     * killed and a Spiny is put in its place, moving towards the player.
     *
     * @param {SpinyEgg} thing
     */
    function animateSpinyEggHatching(thing) {
        if (!thing.EightBitter.isThingAlive(thing)) {
            return;
        }

        var spawn = thing.EightBitter.addThing(
            "Spiny", thing.left, thing.top - thing.yvel
        );
        spawn.moveleft = thing.EightBitter.objectToLeft(
            thing.EightBitter.player, spawn
        );
        thing.EightBitter.killNormal(thing);
    }

    /**
     * Animation Function for when a Fireball emerges from a player. All that
     * happens is the "Fireball" sound plays.
     *
     * @param {Fireball} thing
     */
    function animateFireballEmerge(thing) {
        thing.EightBitter.AudioPlayer.play("Fireball");
    }

    /**
     * Animation Function for when a Fireball explodes. It is deleted and,
     * unless big is === 2 (as this is used as a kill Function), a Firework is
     * put in its place.
     *
     * @param {Fireball} thing
     * @param {Number} [big]   The "level" of death this is (a 2 implies this is
     *                         a sudden death, without animations).
     */
    function animateFireballExplode(thing, big) {
        thing.nocollide = true;
        thing.EightBitter.killNormal(thing);
        if (big === 2) {
            return;
        }

        var output = thing.EightBitter.addThing("Firework");
        thing.EightBitter.setMidXObj(output, thing);
        thing.EightBitter.setMidYObj(output, thing);
        output.animate(output);
    }

    /**
     * Animation Function for a Firework, triggered immediately upon spawning.
     * The Firework cycles between "n1" through "n3", then dies.
     *
     * @param {Firework} thing
     */
    function animateFirework(thing) {
        var name = thing.className + " n",
            i;

        for (i = 0; i < 3; i += 1) {
            thing.EightBitter.TimeHandler.addEvent(function (i) {
                thing.EightBitter.setClass(thing, name + String(i + 1));
            }, i * 7, i);
        }

        thing.EightBitter.AudioPlayer.play("Firework");

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.EightBitter.killNormal(thing);
        }, i * 7);
    }

    /**
     * Animation Function for the Fireworks found at the end of
     * EndOutsideCastle. numFireworks dicatates how many to place, and positions
     * are declared within.
     *
     * @param {Collider} other
     * @remarks The left of other is the right of player, and is 4 units away
     *          from the center of the door.
     */
    function animateEndLevelFireworks(thing, other, numFireworks) {
        var doorRight = other.left,
            doorLeft = doorRight - thing.EightBitter.unitsize * 8,
            doorBottom = other.bottom,
            doorTop = doorBottom - thing.EightBitter.unitsize * 16,
            flag = thing.EightBitter.ObjectMaker.make("CastleFlag", {
                "position": "beginning"
            }),
            flagMovements = 28,
            fireInterval = 28,
            fireworkPositions = [
                [0, -48],
                [-8, -40],
                [8, -40],
                [-8, -32],
                [0, -48],
                [-8, -40]
            ],
            i = 0,
            firework, position;

        thing.EightBitter.addThing(
            flag,
            doorLeft + thing.EightBitter.unitsize,
            doorTop - thing.EightBitter.unitsize * 24
        );
        thing.EightBitter.arrayToBeginning(
            flag, thing.EightBitter.GroupHolder.getGroup(flag.groupType)
        );

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            thing.EightBitter.shiftVert(flag, thing.EightBitter.unitsize * -.25);
        }, 1, flagMovements);

        if (numFireworks > 0 ) {
            thing.EightBitter.TimeHandler.addEventInterval(function () {
                position = fireworkPositions[i];
                firework = thing.EightBitter.addThing(
                    "Firework",
                    thing.left + position[0] * thing.EightBitter.unitsize,
                    thing.top + position[1] * thing.EightBitter.unitsize
                );
                firework.animate(firework);
                i += 1;
            }, fireInterval, numFireworks);
        }

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.EightBitter.AudioPlayer.addEventImmediate(
                "Stage Clear", "ended", function () {
                    thing.EightBitter.collideLevelTransport(thing, other);
                }
            );
        }, i * fireInterval + 420);
    }

    /**
     * Animation Function for a Cannon outputting a BulletBill. This will only
     * happen if the Cannon isn't within 8 units of the player. The spawn flies
     * at a constant rate towards the player.
     *
     * @param {Cannon} thing
     */
    function animateCannonFiring(thing) {
        if (!thing.EightBitter.isThingAlive(thing)) {
            return;
        }

        // Don't fire if Player is too close
        if (
            thing.EightBitter.player.right > (
                thing.left - thing.EightBitter.unitsize * 8
            )
            && thing.EightBitter.player.left < (
                thing.right + thing.EightBitter.unitsize * 8
            )
        ) {
            return;
        }

        var spawn = thing.EightBitter.ObjectMaker.make("BulletBill");
        if (thing.EightBitter.objectToLeft(thing.EightBitter.player, thing)) {
            spawn.direction = spawn.moveleft = true;
            spawn.xvel *= -1;
            thing.EightBitter.flipHoriz(spawn);
            thing.EightBitter.addThing(spawn, thing.left, thing.top);
        } else {
            thing.EightBitter.addThing(
                spawn, thing.left + thing.width, thing.top
            );
        }

        thing.EightBitter.AudioPlayer.playLocal("Bump", thing.right);
    }

    /**
     * Animation Function for a fiery player throwing a Fireball. The player may
     * only do so if fewer than 2 other thrown Fireballs exist. A new Fireball
     * is created in front of where the player is facing and are sent bouncing
     * away.
     *
     * @param {Player} thing
     * @remarks Yes, it's called numballs.
     */
    function animatePlayerFire(thing) {
        if (thing.numballs >= 2) {
            return;
        }

        var ball = thing.EightBitter.ObjectMaker.make("Fireball", {
                "moveleft": thing.moveleft,
                "speed": thing.EightBitter.unitsize * 1.75,
                "jumpheight": thing.EightBitter.unitsize * 1.56,
                "gravity": thing.EightBitter.MapScreener.gravity * 1.56,
                "yvel": thing.EightBitter.unitsize,
                "movement": thing.EightBitter.moveJumping
            }),
            xloc = thing.moveleft
                ? (thing.left - thing.EightBitter.unitsize / 4)
                : (thing.right + thing.EightBitter.unitsize / 4);

        thing.EightBitter.addThing(
            ball, xloc, thing.top + thing.EightBitter.unitsize * 8
        );
        ball.animate(ball);
        ball.onDelete = function () {
            thing.numballs -= 1;
        };

        thing.numballs += 1;
        thing.EightBitter.addClass(thing, "firing");

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.EightBitter.removeClass(thing, "firing");
        }, 7);
    }

    /**
     * Animation Function that regularly spings CastleFireballs around their
     * parent CastleBlock. The CastleBlock's location and angle determine the
     * location of each CastleFireball, and its dt and direction determine how
     * the angle is changed for the next call.
     *
     * @param {CastleBlock} thing
     * @param {CastleFireball[]} balls
     */
    function animateCastleBlock(thing, balls) {
        var ax = Math.cos(thing.angle * Math.PI) * thing.EightBitter.unitsize * 4,
            ay = Math.sin(thing.angle * Math.PI) * thing.EightBitter.unitsize * 4,
            i;

        for (i = 0; i < balls.length; i += 1) {
            thing.EightBitter.setMidX(balls[i], thing.left + ax * i);
            thing.EightBitter.setMidY(balls[i], thing.top + ay * i);
        }

        thing.angle += thing.dt * thing.direction;
    }

    /**
     * Animation Function to close a CastleBridge when the player triggers its
     * killonend after hitting the CastleAxe in EndInsideCastle. Its width is
     * reduced repeatedly on an interval until it's 0.
     *
     * @param {CastleBridge} thing
     */
    function animateCastleBridgeOpen(thing) {
        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.EightBitter.TimeHandler.addEventInterval(function () {
                thing.right -= thing.EightBitter.unitsize * 2;
                thing.EightBitter.setWidth(thing, thing.width - 2);
                thing.EightBitter.AudioPlayer.play("Break Block");

                if (thing.width <= 0) {
                    thing.EightBitter.AudioPlayer.play("Bowser Falls");
                    return true;
                }
            }, 1, Infinity);
        }, 7);
    }

    /**
     * Animation Function for when a CastleChain opens, which just delays a
     * killNormal call for 7 steps.
     *
     * @param {CastleChain} thing
     */
    function animateCastleChainOpen(thing) {
        thing.EightBitter.TimeHandler.addEvent(killNormal, 7, thing);
    }

    /**
     * Animation Function for when the player paddles underwater. Any previous
     * Any previous paddling classes and cycle are removed, and a new one is
     * added that, when it finishes, remnoves the player's paddlingCycle as
     * well.
     *
     * @param {Player} thing
     */
    function animatePlayerPaddling(thing) {
        if (!thing.paddlingCycle) {
            thing.EightBitter.removeClasses(
                thing, "skidding paddle1 paddle2 paddle3 paddle4 paddle5"
            );
            thing.EightBitter.addClass(thing, "paddling");
            thing.EightBitter.TimeHandler.cancelClassCycle(
                thing, "paddlingCycle"
            );
            thing.EightBitter.TimeHandler.addClassCycle(
                thing,
                [
                    "paddle1", "paddle2", "paddle3", "paddle2", "paddle1",
                    function () {
                        return thing.paddlingCycle = false;
                    },
                ],
                "paddlingCycle",
                7
            );
        }
        thing.paddling = thing.paddlingCycle = thing.swimming = true;
        thing.yvel = thing.EightBitter.unitsize * -.84;
    }

    /**
     * Animation Function for when a player lands to reset size and remove
     * hopping (and if underwater, paddling) classes. The mod event is fired.
     *
     * @param {Player} thing
     */
    function animatePlayerLanding(thing) {
        if (thing.crouching && thing.power > 1) {
            thing.EightBitter.setHeight(thing, 11, true, true);
        }

        if (thing.EightBitter.hasClass(thing, "hopping")) {
            thing.EightBitter.switchClass(thing, "hopping", "jumping");
        }

        if (thing.EightBitter.MapScreener.underwater) {
            thing.EightBitter.removeClass(thing, "paddling");
        }

        thing.EightBitter.ModAttacher.fireEvent(
            "onPlayerLanding", thing, thing.resting
        );
    }

    /**
     * Animation Function for when the player moves off a resting solid. It
     * sets resting to undefined, and if underwater, switches the "running" and
     * "paddling" classes.
     *
     * @param {Player} thing
     */
    function animatePlayerRestingOff(thing) {
        thing.resting = undefined;
        if (thing.EightBitter.MapScreener.underwater) {
            thing.EightBitter.switchClass(thing, "running", "paddling");
        }
    }

    /**
     * Animation Function for when a player breathes a underwater. This creates
     * a Bubble, which slowly rises to the top of the screen.
     *
     * @param {Player} thing
     */
    function animatePlayerBubbling(thing) {
        thing.EightBitter.addThing("Bubble", thing.right, thing.top);
    }

    /**
     * Animation Function to give the player a cycle of running classes. The
     * cycle auto-updates its time as a function of how fast the player is
     * moving relative to its maximum speed.
     *
     * @param {Player} thing
     */
    function animatePlayerRunningCycle(thing) {
        thing.EightBitter.switchClass(thing, "still", "running");

        thing.running = thing.EightBitter.TimeHandler.addClassCycle(thing, [
            "one", "two", "three", "two"
        ], "running", function (event) {
            event.timeout = 5 + Math.ceil(
                thing.maxspeedsave - Math.abs(thing.xvel)
            );
        });
    }

    /**
     * Animation Function for when a player hops on an enemy. Resting is set to
     * undefined, and a small vertical yvel is given.
     *
     * @param {Player} thing
     */
    function animateCharacterHop(thing) {
        thing.resting = undefined;
        thing.yvel = thing.EightBitter.unitsize * -1.4;
    }

    /**
     * Animation Function to start a player transferring through a Pipe. This is
     * generic for entrances and exists horizontally and vertically: movement
     * and velocities are frozen, size is reset, and the piping flag enabled.
     * The player is also moved into the Scenery group to be behind the Pipe.
     *
     * @param {Player} thing
     */
    function animatePlayerPipingStart(thing) {
        thing.nocollide = thing.nofall = thing.piping = true;
        thing.xvel = thing.yvel = 0;
        thing.movementOld = thing.movement;
        thing.movement = undefined;

        if (thing.power > 1) {
            thing.EightBitter.animatePlayerRemoveCrouch(thing);
            thing.EightBitter.setPlayerSizeLarge(thing);
        } else {
            thing.EightBitter.setPlayerSizeSmall(thing);
        }
        thing.EightBitter.removeClasses(thing, "jumping running crouching");

        thing.EightBitter.AudioPlayer.clearTheme();
        thing.EightBitter.TimeHandler.cancelAllCycles(thing);
        thing.EightBitter.GroupHolder.switchObjectGroup(
            thing, "Character", "Scenery"
        );
    }

    /**
     * Animation Function for when a player is done passing through a Pipe. This
     * is abstracted for exits both horizontally and vertically, typically after
     * an area has just been entered.
     *
     * @param {Player} thing
     */
    function animatePlayerPipingEnd(thing) {
        thing.movement = thing.movementOld;
        thing.nocollide = thing.nofall = thing.piping = false;

        thing.EightBitter.AudioPlayer.resumeTheme();
        thing.EightBitter.GroupHolder.switchObjectGroup(
            thing, "Scenery", "Character"
        );
    }

    /**
     * Animation Function for when a player is hopping off a pole. It hops off
     * and faces the opposite direction.
     *
     * @param {Player} thing
     * @param {Boolean} [doRun]   Whether the player should have a running cycle
     *                            added immediately, such as during cutscenes
     *                            (by default, false).
     */
    function animatePlayerOffPole(thing, doRun) {
        thing.EightBitter.removeClasses(thing, "climbing running");
        thing.EightBitter.addClass(thing, "jumping");

        thing.xvel = 1.4;
        thing.yvel = -.7;
        thing.nocollide = thing.nofall = false;
        thing.gravity = thing.EightBitter.MapScreener.gravity / 14;

        thing.EightBitter.TimeHandler.addEvent(function () {
            thing.movement = thing.EightBitter.movePlayer;
            thing.gravity = thing.EightBitter.MapScreener.gravity;

            thing.EightBitter.unflipHoriz(thing);

            if (doRun) {
                thing.EightBitter.animatePlayerRunningCycle(thing);
            }
        }, 21);
    }

    /**
     * Animation Function for when a player must hop off a Vine during an area's
     * opening cutscene. The player switches sides, waits 14 steps, then calls
     * animatePlayerOffPole.
     *
     * @param {Player} thing
     */
    function animatePlayerOffVine(thing) {
        thing.EightBitter.flipHoriz(thing);
        thing.EightBitter.shiftHoriz(
            thing,
            (thing.width - 1) * thing.EightBitter.unitsize
        );

        thing.EightBitter.TimeHandler.addEvent(
            thing.EightBitter.animatePlayerOffPole,
            14,
            thing
        );
    }


    /* Appearance utilities
    */

    /**
     * Makes one Thing look towards another, chainging lookleft and moveleft in
     * the process.
     *
     * @param {Thing} thing
     * @param {Thing} other
     */
    function lookTowardsThing(thing, other) {
        // Case: other is to the left
        if (other.right <= thing.left) {
            thing.lookleft = true;
            thing.moveleft = true;
            thing.EightBitter.unflipHoriz(thing);
        }
        // Case: other is to the right
        else if (other.left >= thing.right) {
            thing.lookleft = false;
            thing.moveleft = false;
            thing.EightBitter.flipHoriz(thing);
        }
    }

    /**
     * Makes one Thing look towards the player, chainging lookleft and moveleft
     * in the process.
     *
     * @param {Thing} thing
     * @param {Boolean} [big]   Whether to always change lookleft and moveleft,
     *                          even if lookleft is already accurate (by
     *                          default, false).
     */
    function lookTowardsPlayer(thing, big) {
        // Case: Player is to the left
        if (thing.EightBitter.player.right <= thing.left) {
            if (!thing.lookleft || big) {
                thing.lookleft = true;
                thing.moveleft = false;
                thing.EightBitter.unflipHoriz(thing);
            }
        }
        // Case: Player is to the right
        else if (thing.EightBitter.player.left >= thing.right) {
            if (thing.lookleft || big) {
                thing.lookleft = false;
                thing.moveleft = true;
                thing.EightBitter.flipHoriz(thing);
            }
        }
    }


    /* Death functions
    */

    /**
     * Standard Function to kill a Thing, which means marking it as dead and
     * clearing its numquads, resting, movement, and cycles. It will later be
     * marked as gone by its maintain* Function (Solids or Characters).
     *
     * @param {Thing} thing
     */
    function killNormal(thing) {
        if (!thing) {
            return;
        }

        thing.hidden = thing.dead = true;
        thing.alive = false;
        thing.numquads = 0;
        thing.resting = thing.movement = undefined;

        if (thing.EightBitter) {
            thing.EightBitter.TimeHandler.cancelAllCycles(thing);
        }

        thing.EightBitter.ModAttacher.fireEvent("onKillNormal", thing);
    }

    /**
     * Death Function commonly called on characters to animate a small flip
     * before killNormal is called.
     *
     * @param {Thing} thing
     * @param {Number} [extra]   How much time to wait beyond the standard 70
     *                           steps before calling killNormal (by default,
     *                           0).
     */
    function killFlip(thing, extra) {
        thing.EightBitter.flipVert(thing);

        if (!extra) {
            extra = 0;
        }

        if (thing.bottomBump) {
            thing.bottomBump = undefined;
        }

        thing.nocollide = thing.dead = true;
        thing.speed = thing.xvel = thing.nofall = false;
        thing.resting = thing.movement = undefined;
        thing.yvel = -thing.EightBitter.unitsize;
        thing.EightBitter.TimeHandler.addEvent(
            thing.EightBitter.killNormal, 70 + extra, thing
        );
    }

    /**
     * Kill Function to replace a Thing with a spawned Thing, determined by the
     * thing's spawnType, in the same location.
     *
     * @param {Thing} thing
     * @param {Boolean} [big]   Whether this should skip creating the spawn (by
     *                          default, false).
     */
    function killSpawn(thing, big) {
        if (big) {
            thing.EightBitter.killNormal(thing);
            return;
        }

        if (!thing.spawnType) {
            throw new Error("Thing " + thing.title + " has no .spawnType.");
        }

        var spawn = thing.EightBitter.ObjectMaker.make(
            thing.spawnType,
            thing.spawnSettings || {}
        );
        thing.EightBitter.addThing(spawn);
        thing.EightBitter.setBottom(spawn, thing.bottom);
        thing.EightBitter.setMidXObj(spawn, thing);

        thing.EightBitter.killNormal(thing);

        return spawn;
    }

    /**
     * A kill Function similar to killSpawn but more configurable. A spawned
     * Thing is created with the given attributes and copies over any specified
     * attributes from the original Thing.
     *
     * @param {Thing} thing
     * @param {String} type   The type of new Thing to create, such as "Goomba".
     * @param {Object} [attributes]   An optional object to pass in to the
     *                                ObjectMaker.make call (by default, {}).
     * @param {String[]} [attributesCopied]   An optional listing of attributes
     *                                        to copy from the original Thing
     *                                        (by default, none).
     */
    function killReplace(thing, type, attributes, attributesCopied) {
        var spawn, i;

        if (typeof attributes === "undefined") {
            attributes = {};
        }

        if (typeof attributesCopied !== "undefined") {
            for (i = 0; i < attributesCopied.length; i += 1) {
                attributes[attributesCopied[i]] = thing[attributesCopied[i]];
            }
        }

        spawn = thing.EightBitter.ObjectMaker.make(type, attributes);

        if (thing.flipHoriz) {
            thing.EightBitter.flipHoriz(spawn);
        }

        if (thing.flipVert) {
            thing.EightBitter.flipVert(spawn);
        }

        thing.EightBitter.addThing(spawn, thing.left, thing.top);
        thing.EightBitter.killNormal(thing);

        return spawn;
    }

    /**
     * Kill Function for Goombas. If big isn't specified, it replaces the
     * killed Goomba with a DeadGoomba via killSpawn.
     *
     * @param {Thing} thing
     * @param {Boolean} [big]   Whether to call killFlip on the Thing instead of
     *                          killSpawn, such as when a Shell hits it.
     */
    function killGoomba(thing, big) {
        if (big) {
            thing.EightBitter.killFlip(thing);
            return;
        }

        thing.EightBitter.killSpawn(thing);
    }

    /**
     * Kill Function for Koopas. Jumping and floating Koopas are replacing with
     * an equivalent Koopa that's just walking, while walking Koopas become
     * Shells.
     *
     * @param {Koopa} thing
     * @param {Boolean} [big]   Whether shells should be immediately killed.
     * @remarks This isn't called when a Shell hits a Koopa.
     */
    function killKoopa(thing, big) {
        var spawn;

        if (thing.jumping || thing.floating) {
            spawn = thing.EightBitter.killReplace(
                thing, "Koopa", undefined, ["smart", "direction", "moveleft"]
            );
            spawn.xvel = spawn.moveleft ? -spawn.speed : spawn.speed;
        } else {
            spawn = thing.EightBitter.killToShell(thing, big);
        }

        return spawn;
    }

    /**
     * Kill Function for Bowsers. In reality this is only called when the player
     * Fireballs him or all NPCs are to be killed. It takes five Fireballs to
     * killFlip a Bowser, which scores 5000 points.
     *
     * @param {Bowser} thing
     * @param {Boolean} [big]   Whether this should default to killFlip, as in
     *                          an EndInsideCastle cutscene.
     */
    function killBowser(thing, big) {
        if (big) {
            thing.nofall = false;
            thing.movement = undefined;
            thing.EightBitter.killFlip(thing.EightBitter.killSpawn(thing));
            return;
        }

        thing.deathcount += 1;
        if (thing.deathcount === 5) {
            thing.yvel = 0;
            thing.speed = 0;
            thing.movement = 0;
            thing.EightBitter.killFlip(thing.EightBitter.killSpawn(thing), 350);
            thing.EightBitter.scoreOn(5000, thing);
        }
    }

    /**
     * Kills a Thing by replacing it with another Thing, typically a Shell or
     * BeetleShell (determined by thing.shelltype). The spawn inherits smartness
     * and location from its parent, and is temporarily given nocollidechar to
     * stop double collision detections.
     *
     * @param {Thing} thing
     * @param {Boolean} [big]   Whether the spawned Shell should be killed
     *                          immediately (by default, false).
     */
    function killToShell(thing, big) {
        var spawn, nocollidecharold, nocollideplayerold;

        thing.spawnSettings = {
            "smart": thing.smart
        };

        if (big && big !== 2) {
            thing.spawnType = thing.title;
        } else {
            thing.spawnType = thing.shelltype || "Shell";
        }

        thing.spawnSettings = {
            "smart": thing.smart
        };

        spawn = thing.EightBitter.killSpawn(thing);
        nocollidecharold = spawn.nocollidechar;
        nocollideplayerold = spawn.nocollideplayer;
        spawn.nocollidechar = true;
        spawn.nocollideplayer = true;

        thing.EightBitter.TimeHandler.addEvent(function () {
            spawn.nocollidechar = nocollidecharold;
            spawn.nocollideplayer = nocollideplayerold;
        }, 7);

        thing.EightBitter.killNormal(thing);

        if (big === 2) {
            thing.EightBitter.killFlip(spawn);
        }
    }

    /**
     * Wipes the screen of any characters or solids that should be gone during
     * an important cutscene, such as hitting an end-of-level flag.
     * For characters, they're deleted if .nokillonend isn't truthy. If they
     * have a .killonend function, that's called on them.
     * Solids are only deleted if their .killonend is true.
     *
     * @remarks If thing.killonend is a Function, it is called on the Thing.
     * @todo   Rename .killonend to be more accurate
     */
    function killNPCs() {
        var EightBitter = EightBittr.ensureCorrectCaller(this),
            group, thing, i;

        // Characters: they must opt out of being killed with .nokillonend, and
        // may opt into having a function called instead (such as Lakitus).
        group = EightBitter.GroupHolder.getCharacterGroup();
        for (i = group.length - 1; i >= 0; --i) {
            thing = group[i];

            if (!thing.nokillend) {
                thing.EightBitter.killNormal(thing);
                thing.EightBitter.arrayDeleteThing(thing, group, i);
            } else if (thing.killonend) {
                thing.killonend(thing);
            }
        }

        // Solids: they may opt into being deleted
        group = EightBitter.GroupHolder.getSolidGroup();
        for (i = group.length - 1; i >= 0; --i) {
            thing = group[i];

            if (thing.killonend) {
                if (thing.killonend instanceof Function) {
                    thing.killonend(thing, group, i);
                } else {
                    thing.EightBitter.arrayDeleteThing(thing, group, i);
                }
            }
        }
    }

    /**
     * Kill Function for Bricks. The Brick is killed an an animateBrickShards
     * animation is timed. If other is provided, it's also marked as the Brick's
     * up, which will kill colliding characters: this works because
     * maintainSolids happens before maintainCharacters, so the killNormal won't
     * come into play until after the next maintainCharacters call.
     *
     * @param {Brick} thing
     * @param {Thing} [other]   An optional Thing to mark as the cause of the
     *                          Brick's death (its up attribute).
     */
    function killBrick(thing, other) {
        thing.EightBitter.AudioPlayer.play("Break Block");
        thing.EightBitter.TimeHandler.addEvent(
            thing.EightBitter.animateBrickShards, 1, thing
        );
        thing.EightBitter.killNormal(thing);

        if (
            other instanceof thing.EightBitter.ObjectMaker.getFunction("Thing")
        ) {
            thing.up = other;
        } else {
            thing.up = undefined;
        }
    }

    /**
     * Kill Function for the player. It's big and complicated, but in general...
     * 1. If big === 2, just kill it altogether
     * 2. If the player is large and big isn't true, just power down the player.
     * 3. The player can't survive this, so animate the "shrug" class and an
     *    up-then-down movement.
     * At the end of 1. and 3., decrease the "lives" and "power" statistics and
     * call the equivalent onPlayerDeath or onGameOver callbacks, depending on
     * how many lives are left. The mod event is also fired.
     *
     * @param {Thing} thing
     * @param {Number} [big]   The severity of this death: 0 for normal, 1 for
     *                         not survivable, 2 for immediate death.
     */
    function killPlayer(thing, big) {
        if (!thing.alive || thing.flickering || thing.dying) {
            return;
        }

        var EightBitter = thing.EightBitter,
            area = thing.EightBitter.MapsHandler.getArea();

        // Large big: real, no-animation death
        if (big === 2) {
            thing.dead = thing.dying = true;
            thing.alive = false;
            EightBitter.MapScreener.notime = true;
        }
        // Regular big: regular (enemy, time, etc.) kill
        else {
            // If the player can survive this, just power down
            if (!big && thing.power > 1) {
                thing.power = 1;
                EightBitter.StatsHolder.set("power", 1);
                EightBitter.AudioPlayer.play("Power Down");
                EightBitter.playerGetsSmall(thing);
                return;
            }
            // The player can't survive this: animate a death
            else {
                thing.dying = true;

                EightBitter.setSize(thing, 7.5, 7, true);
                EightBitter.updateSize(thing);
                EightBitter.setClass(thing, "character player dead");
                EightBitter.thingPauseVelocity(thing);
                EightBitter.arrayToEnd(
                    thing, EightBitter.GroupHolder.getGroup(thing.groupType)
                );

                EightBitter.MapScreener.notime = true;
                EightBitter.MapScreener.nokeys = true;

                EightBitter.TimeHandler.cancelAllCycles(thing);
                EightBitter.TimeHandler.addEvent(function () {
                    EightBitter.thingResumeVelocity(thing, true);
                    thing.nocollide = true;
                    thing.movement = thing.resting = undefined;
                    thing.gravity = EightBitter.MapScreener.gravity / 2.1;
                    thing.yvel = FullScreenMario.unitsize * -1.4;
                }, 7);
            }
        }

        thing.nocollide = thing.nomove = thing.dead = true;
        EightBitter.MapScreener.nokeys = true;
        EightBitter.AudioPlayer.clearAll();
        EightBitter.AudioPlayer.play("Player Dies");
        EightBitter.StatsHolder.decrease("lives");
        EightBitter.StatsHolder.set("power", 1);

        if (EightBitter.StatsHolder.get("lives") > 0) {
            EightBitter.TimeHandler.addEvent(
                area.onPlayerDeath.bind(
                    EightBitter
                ),
                area.onPlayerDeathTimeout,
                EightBitter
            );
        } else {
            EightBitter.TimeHandler.addEvent(
                area.onGameOver.bind(
                    EightBitter
                ),
                area.onGameOverTimeout,
                EightBitter
            );
        }
    }


    /* Scoring
    */

    /**
     * @this {EightBittr}
     * @param {Number} level   What number call this is in a chain of scoring
     *                         events, such as a Shell or hopping spree.
     * @return {Number}   How many points should be gained (if 0, that means the
     *                    maximum points were passed and gainLife was called).
     */
    function findScore(level) {
        var EightBitter = EightBittr.ensureCorrectCaller(this);

        if (level < EightBitter.pointLevels.length) {
            return EightBitter.pointLevels[level];
        }

        EightBitter.gainLife(1);
        return 0;
    }

    /**
     * Driver function to score some number of points for the player and show
     * the gains via an animation.
     *
     * @this {EightBittr}
     * @param {Number} value   How many points the player is receiving.
     * @param {Boolean} continuation   Whether the game shouldn't increase the
     *                                 score amount in the StatsHoldr (this will
     *                                 only be false on the first score() call).
     * @remarks   For point gains that should not have a visual animation,
     *            directly call StatsHolder.increase("score", value).
     * @remarks   The calling chain will be:
     *                score -> scoreOn -> scoreAnimateOn -> scoreAnimate
     */
    function score(value, continuation) {
        var EightBitter = EightBittr.ensureCorrectCaller(this);

        if (!value) {
            return;
        }
        EightBitter.scoreOn(value, EightBitter.player, true);

        if (!continuation) {
            this.StatsHolder.increase("score", value);
        }
    }

    /**
     * Scores a given number of points for the player, and shows the gains via
     * an animation centered at the top of a thing.
     *
     * @param {Number} value   How many points the player is receiving.
     * @param {Thing} thing   An in-game Thing to place the visual score text
     *                        on top of and centered.
     * @param {Boolean} continuation   Whether the game shouldn't increase the
     *                                 score amount in the StatsHoldr (this will
     *                                 only be false on the first score() call).
     * @remarks   The calling chain will be:
     *                scoreOn -> scoreAnimateOn -> scoreAnimate
     */
    function scoreOn(value, thing, continuation) {
        if (!value) {
            return;
        }
        var text = thing.EightBitter.addThing("Text" + value);

        thing.EightBitter.scoreAnimateOn(text, thing);

        if (!continuation) {
            this.StatsHolder.increase("score", value);
        }

        thing.EightBitter.ModAttacher.fireEvent("onScoreOn", value, thing, continuation);
    }

    /**
     * Centers a text associated with some points gain on the top of a Thing,
     * and animates it updward, setting an event for it to die.
     *
     * @param {Number} value   How many points the player is receiving.
     * @param {Thing} thing   An in-game Thing to place the visual score text
     *                        on top of and centered.
     * @param {Boolean} continuation   Whether the game shouldn't increase the
     *                                 score amount in the StatsHoldr (this will
     *                                 only be false on the first score() call).
     * @remarks   The calling chain will be:
     *                scoreAnimateOn -> scoreAnimate
     */
    function scoreAnimateOn(text, thing) {
        thing.EightBitter.setMidXObj(text, thing);
        thing.EightBitter.setBottom(text, thing.top);
        thing.EightBitter.scoreAnimate(text);
    }

    /**
     * Animates a score on top of a Thing.
     *
     * @param {Thing} thing
     * @param {Number} [timeout]   How many game ticks to wait before killing
     *                             the text (defaults to 35).
     * @remarks   This is the last function in the score() calling chain:
     *                scoreAnimate <- scoreAnimateOn <- scoreOn <- score
     */
    function scoreAnimate(thing, timeout) {
        timeout = timeout || 28;
        thing.EightBitter.TimeHandler.addEventInterval(
            thing.EightBitter.shiftVert,
            1,
            timeout,
            thing,
            -thing.EightBitter.unitsize / 6
        );
        thing.EightBitter.TimeHandler.addEvent(
            thing.EightBitter.killNormal, timeout, thing
        );
    }

    /**
     * Inelegant catch-all Function for when the player has hit a shell and
     * needs points to be scored. This takes into account player star status and
     * Shell resting and peeking. With none of those modifiers, it defaults to
     * scoreOn with 400.
     *
     * @param {Player} thing
     * @param {Shell} other
     * @remarks See http://themushroomkingdom.net/smb_breakdown.shtml
     */
    function scorePlayerShell(thing, other) {
        // Star player: 200 points
        if (thing.star) {
            thing.EightBitter.scoreOn(200, other);
            return;
        }

        // Shells in the air: 8000 points (see guide)
        if (!other.resting) {
            thing.EightBitter.scoreOn(8000, other);
            return;
        }

        // Peeking shells: 1000 points
        if (other.peeking) {
            thing.EightBitter.scoreOn(1000, other);
            return;
        }

        // Already hopping: 500 points
        if (thing.jumpcount) {
            thing.EightBitter.scoreOn(500, other);
            return;
        }

        // All other cases: the shell's default
        thing.EightBitter.scoreOn(400, other);
    }

    /**
     * Determines the amount a player should score upon hitting a flag, based on
     * the player's y-position.
     *
     * @param {Player} thing
     * @param {Number} difference   How far up the pole the collision happened,
     *                              by absolute amount (not multiplied by
     *                              unitsize).
     * @return {Number}
     * @remarks See http://themushroomkingdom.net/smb_breakdown.shtml
     */
    function scorePlayerFlag(thing, difference) {
        var amount;

        if (difference < 28) {
            amount = difference < 8 ? 100 : 400;
        } else if (difference < 40) {
            amount = 800;
        } else {
            amount = difference < 62 ? 2000 : 5000;
        }

        return amount;
    }


    /* Audio
    */

    /**
     * @param {EightBittr} EightBitter
     * @param {Number} xloc   The x-location of the sound's source.
     * @return {Number} How loud the sound should be at that position, in [0,1].
     *                  This is louder closer to the player, and nothing to
     *                  the right of the visible screen.
     */
    function getVolumeLocal(EightBitter, xloc) {
        if (xloc > EightBitter.MapScreener.right) {
            return 0;
        }

        return Math.max(
            .14,
            Math.min(
                .84,
                (
                    EightBitter.MapScreener.width - Math.abs(
                        xloc - EightBitter.player.left
                    )
                ) / EightBitter.MapScreener.width
            )
        );
    }

    /**
     * @param {EightBittr} EightBitter
     * @return {String} The name of the default audio for the current area,
     *                  which is the first word in the area's setting (split on
     *                  spaces).
     */
    function getAudioThemeDefault(EightBitter) {
        return EightBitter.MapsHandler.getArea().setting.split(' ')[0];
    }


    /* Map sets
    */

    /**
     * Sets the game state to a new map, resetting all Things and inputs in the
     * process. The mod events are fired.
     *
     * @param {String} [name]   The name of the map (by default, the currently
     *                          played one).
     * @param {Mixed} [location]   The name of the location within the map (by
     *                             default 0 for the first in Array form).
     * @remarks Most of the work here is done by setLocation.
     */
    function setMap(name, location) {
        var EightBitter = EightBittr.ensureCorrectCaller(this),
            map;

        if (typeof name === "undefined" || name instanceof EightBittr) {
            name = EightBitter.MapsHandler.getMapName();
        }

        map = EightBitter.MapsHandler.setMap(name);

        EightBitter.ModAttacher.fireEvent("onPreSetMap", map);

        EightBitter.NumberMaker.resetFromSeed(map.seed);
        EightBitter.StatsHolder.set("world", name);
        EightBitter.InputWriter.restartHistory();

        EightBitter.ModAttacher.fireEvent("onSetMap", map);

        EightBitter.setLocation(
            location
            || map.locationDefault
            || EightBitter.settings.maps.locationDefault
        );
    }

    /**
     * Sets the game state to a location within the current map, resetting all
     * Things, inputs, the current Area, PixelRender, and MapScreener in the
     * process. The location's entry Function is called to bring a new Player
     * into the game. The mod events are fired.
     *
     * @param {Mixed} [location]   The name of the location within the map (by
     *                             default 0 for the first in Array form).
     */
    function setLocation(name) {
        var EightBitter = EightBittr.ensureCorrectCaller(this),
            location;

        EightBitter.MapScreener.nokeys = false;
        EightBitter.MapScreener.notime = false;
        EightBitter.MapScreener.canscroll = true;
        EightBitter.MapScreener.clearScreen();
        EightBitter.GroupHolder.clearArrays();
        EightBitter.TimeHandler.cancelAllEvents();

        EightBitter.MapsHandler.setLocation(name || 0);
        EightBitter.MapScreener.setVariables();
        location = EightBitter.MapsHandler.getLocation(name || 0);

        EightBitter.ModAttacher.fireEvent("onPreSetLocation", location)

        EightBitter.PixelDrawer.setBackground(
            EightBitter.MapsHandler.getArea().background
        );

        EightBitter.TimeHandler.addEventInterval(function () {
            if (!EightBitter.MapScreener.notime) {
                EightBitter.StatsHolder.decrease("time", 1);
            }
            if (!EightBitter.StatsHolder.get("time")) {
                return true;
            }
        }, 25, Infinity);

        EightBitter.StatsHolder.set(
            "time", EightBitter.MapsHandler.getArea().time
        );

        EightBitter.AudioPlayer.clearAll();
        EightBitter.AudioPlayer.playTheme();

        EightBitter.QuadsKeeper.resetQuadrants();

        location.entry(EightBitter, location);

        EightBitter.ModAttacher.fireEvent("onSetLocation", location);

        EightBitter.GamesRunner.play();
    }

    /* Map entrances
    */

    /**
     * Standard map entrance Function for dropping from the ceiling. A new
     * player is placed 16x16 units away from the top-left corner, with
     * location.xloc scrolling applied if necessary.
     *
     * @param {EightBittr} EightBittr
     * @param {Location} [location]   The calling Location entering into (by
     *                                default, not used).
     */
    function mapEntranceNormal(EightBitter, location) {
        if (location && location.xloc) {
           EightBitter.scrollWindow(location.xloc * EightBitter.unitsize);
       }

       EightBitter.addPlayer(
           EightBitter.unitsize * 16,
           EightBitter.unitsize * 16
       );
    }

    /**
     * Standard map entrance Function for starting on the ground. A new player
     * is placed 16x16 units away from the top-left corner, with location.xloc
     * scrolling applied if necessary.
     *
     * @param {EightBittr} EightBittr
     * @param {Location} [location]   The calling Location entering into (by
     *                                default, not used).
     */
    function mapEntrancePlain(EightBitter, location) {
       if (location && location.xloc) {
           EightBitter.scrollWindow(location.xloc * EightBitter.unitsize);
       }

       EightBitter.addPlayer(
           EightBitter.unitsize * 16,
           EightBitter.MapScreener.floor * EightBitter.unitsize
       );

    }

    /**
     * Map entrance Function for starting on the ground and immediately walking
     * as if in a cutscene. mapEntrancePlain is immediately called, and the
     * player has movement forced to be walking, with nokeys and notime set to
     * true.
     *
     * @param {EightBittr} EightBitter
     * @param {Location} [location]   The calling Location entering into (by
     *                                default, not used).
     */
    function mapEntranceWalking(EightBitter, location) {
       EightBitter.mapEntrancePlain(EightBitter, location);

       EightBitter.player.keys.run = 1;
       EightBitter.player.maxspeed = EightBitter.player.walkspeed;

       EightBitter.MapScreener.nokeys = true;
       EightBitter.MapScreener.notime = true;
    }

    /**
     * Map entrance Function for entering a castle area. The player is simply
     * added at 2 x 56.
     *
     * @param {EightBittr} EightBitter
     */
    function mapEntranceCastle(EightBitter) {
        EightBitter.addPlayer(
            EightBitter.unitsize * 2,
            EightBitter.unitsize * 56
        );
    }

    /**
     * Map entrance Function for entering an area climbing a Vine. The Vine
     * enters first by growing, then the player climbs it and hops off. The
     * player's actions are done via mapEntranceVinePlayer and are triggered
     * when the Vine's top reaches its threshold.
     *
     * @param {EightBittr} EightBittr
     */
    function mapEntranceVine(EightBitter) {
        var vine = EightBitter.addThing(
                "Vine",
                EightBitter.unitsize * 32,
                EightBitter.MapScreener.bottom + EightBitter.unitsize * 8
            ),
            threshold = (
                EightBitter.MapScreener.bottom - EightBitter.unitsize * 40
            );

        EightBitter.TimeHandler.addEventInterval(function () {
            if (vine.top < threshold) {
                vine.movement = undefined;
                EightBitter.mapEntranceVinePlayer(EightBitter, vine);
                return true;
            }
        }, 1, Infinity);
    }

    /**
     * Continuation of mapEntranceVine for the player's actions. The player
     * climbs up the Vine; once it reaches the threshold, it hops off using
     * animatePlayerOffVine.
     *
     * @param {EightBittr} EightBitter
     * @param {Vine} vine
     */
     function mapEntranceVinePlayer(EightBitter, vine) {
         var threshold = (
                EightBitter.MapScreener.bottom - EightBitter.unitsize * 24
            ),
            speed = EightBitter.unitsize / -4,
            player = EightBitter.addPlayer(
                EightBitter.unitsize * 29,
                EightBitter.MapScreener.bottom - EightBitter.unitsize * 4
            );

        EightBitter.shiftVert(player, player.height * EightBitter.unitsize);

        EightBitter.collideVine(player, vine);

        EightBitter.TimeHandler.addEventInterval(function () {
            EightBitter.shiftVert(player, speed);
            if (player.top < threshold) {
                EightBitter.TimeHandler.addEvent(
                    EightBitter.animatePlayerOffVine, 49, player
                );
                return true;
            }
        }, 1, Infinity);
    }

    /**
     * Map entrance Function for coming in through a vertical Pipe. The player
     * is added just below the top of the Pipe, and is animated to rise up
     * through it like an Italian chestburster.
     *
     * @param {EightBittr} EightBittr
     * @param {Location} [location]   The calling Location entering into (by
     *                                default, not used).
     */
    function mapEntrancePipeVertical(EightBitter, location) {
        if (location && location.xloc) {
            EightBitter.scrollWindow(location.xloc * EightBitter.unitsize);
        }

        EightBitter.addPlayer(
            (
                location.entrance.left
                + EightBitter.player.width * EightBitter.unitsize / 2
            ),
            (
                location.entrance.top
                + EightBitter.player.height * EightBitter.unitsize
            )
        );

        EightBitter.animatePlayerPipingStart(EightBitter.player);
        EightBitter.AudioPlayer.play("Pipe");

        EightBitter.TimeHandler.addEventInterval(function () {
            EightBitter.shiftVert(EightBitter.player, EightBitter.unitsize / -4);

            if (EightBitter.player.bottom <= location.entrance.top) {
                EightBitter.animatePlayerPipingEnd(EightBitter.player);
                return true;
            }
        }, 1, Infinity);
    }

    /**
     * Map entrance Function for coming in through a horizontal Pipe. The player
     * is added just to the left of the entrance, and is animated to pass
     * through it like an Italian chestburster.
     *
     * @param {EightBittr} EightBittr
     * @param {Location} [location]   The calling Location entering into (by
     *                                default, not used).
     */
    function mapEntrancePipeHorizontal(EightBitter, location) {
        throw new Error("mapEntrancePipeHorizontal is not yet implemented.");
    }

    /**
     * Map entrance Function for the player reincarnating into a level,
     * typically from a random map. The player is placed at 16 x 0 and a
     * Resting Stone placed some spaces below via playerAddRestingStone.
     *
     * @param {EightBittr} EightBitter
     */
    function mapEntranceRespawn(EightBitter) {
        EightBitter.MapScreener.nokeys = false;
        EightBitter.MapScreener.notime = false;
        EightBitter.MapScreener.canscroll = true;

        EightBitter.addPlayer(EightBitter.unitsize * 16, 0);
        EightBitter.animateFlicker(EightBitter.player);

        if (!EightBitter.MapScreener.underwater) {
            EightBitter.playerAddRestingStone(EightBitter.player);
        }

        EightBitter.ModAttacher.fireEvent("onPlayerRespawn");
    }


    /* Map exits
    */

    /**
     * Map exit Function for leaving through a vertical Pipe. The player is
     * animated to pass through it and then transfer locations.
     *
     * @param {Player} thing
     * @param {Pipe} other
     */
    function mapExitPipeVertical(thing, other) {
        if (!thing.resting || typeof(other.transport) === "undefined"
                || thing.right + thing.EightBitter.unitsize * 2 > other.right
                || thing.left - thing.EightBitter.unitsize * 2 < other.left) {
            return;
        }

        thing.EightBitter.animatePlayerPipingStart(thing);
        thing.EightBitter.AudioPlayer.play("Pipe");

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            thing.EightBitter.shiftVert(thing, thing.EightBitter.unitsize / 4);

            if (thing.top > other.top) {
                thing.EightBitter.TimeHandler.addEvent(function () {
                    if (other.transport.constructor === Object) {
                        thing.EightBitter.setMap(other.transport.map);
                    } else {
                        thing.EightBitter.setLocation(other.transport);
                    }
                }, 42);
                return true;
            }
        }, 1, Infinity);
    }

    /**
     * Map exit Function for leaving through a horiontal Pipe. The player is
     * animated to pass through it and then transfer locations.
     *
     * @param {Player} thing
     * @param {Pipe} other
     * @param {Boolean} [shouldTransport]   Whether not resting and not paddling
     *                                      does not imply the player cannot
     *                                      pass through the Pipe (by default,
     *                                      false, as this is normal).
     * @remarks The shouldTransport argument was added because the "Bouncy
     *          Bounce!" mod rendered some areas unenterable without it.
     */
    function mapExitPipeHorizontal(thing, other, shouldTransport) {
        if (!shouldTransport && !thing.resting && !thing.paddling) {
            return;
        }

        if (thing.top < other.top || thing.bottom > other.bottom) {
            return;
        }

        if (!thing.keys.run) {
            return;
        }

        thing.EightBitter.animatePlayerPipingStart(thing);
        thing.EightBitter.AudioPlayer.play("Pipe");

        thing.EightBitter.TimeHandler.addEventInterval(function () {
            thing.EightBitter.shiftHoriz(thing, thing.EightBitter.unitsize / 4);

            if (thing.left > other.left) {
                thing.EightBitter.TimeHandler.addEvent(function () {
                    thing.EightBitter.setLocation(other.transport);
                }, 42);
                return true;
            }
        }, 1, Infinity);
    }


    /* Map creation
    */

    /**
     * The onMake callback for Areas. Attributes are copied as specified in the
     * prototype, and the background is set based on the setting.
     *
     * @this {Area}
     */
    function initializeArea() {
        var setting = this.setting,
            i;

        // Copy all attributes, if they exist
        if (this.attributes) {
            for (i in this.attributes) {
                if (this[i]) {
                    // Add the extra options
                    proliferate(this, this.attributes[i]);
                }
            }
        }

        this.setBackground(this);
    }

    /**
     * Sets an area's background as a function of its setting.
     *
     * @param {Area} area
     * @remarks In the future, it might be more elegant to make Areas inherit
     * from base Area types (Overworld, etc.) so  this inelegant switch
     * statement doesn't have to be used.
     */
    function setAreaBackground(area) {
        // Non-underwater Underworld, Castle, and all Nights: black background
        if (
            area.setting.indexOf("Underwater") === -1
            && (
                area.setting.indexOf("Underworld") !== -1
                || area.setting.indexOf("Castle") !== -1
                || area.setting.indexOf("Night") !== -1
            )
        ) {
            area.background = "#000000";
        }
        // Default (typically Overworld): sky blue background
        else {
            area.background = "#5c94fc";
        }
    }

    /**
     * @param {Number} yloc   A height to find the distance to the floor from.
     * @param {Boolean} [correctUnitsize]   Whether the yloc accounts for
     *                                      unitsize expansion (e.g. 48 rather
     *                                      than 12, for unitsize=4).
     * @return {Number} The distance from the absolute base (bottom of the
     *                  user's viewport) to a specific height above the floor
     *                  (in the form given by map functions, distance from the
     *                  floor).
     */
    function getAbsoluteHeight(yloc, correctUnitsize) {
        var EightBitter = EightBittr.ensureCorrectCaller(this),
            height = yloc + EightBitter.MapScreener.height;

        if (!correctUnitsize) {
            height *= EightBitter.unitsize;
        }

        return height;
    }

    /**
     * Adds a PreThing to the map and stretches it to fit a width equal to the
     * current map's outermost boundaries.
     *
     * @this {EightBittr}
     * @param {PreThing} prething
     * @return {Thing} A strethed Thing, newly added via addThing.
     */
    function mapAddStretched(prething) {
        var EightBitter = EightBittr.ensureCorrectCaller(this),
            boundaries = EightBitter.MapsHandler.getArea().boundaries,
            y = (
                (EightBitter.MapScreener.floor - prething.y)
                * EightBitter.unitsize
            ),
            thing = EightBitter.ObjectMaker.make(prething.thing, {
                "width": boundaries.right - boundaries.left,
                "height": (
                    prething.height || EightBitter.getAbsoluteHeight(prething.y)
                )
            });

        return EightBitter.addThing(thing, boundaries.left, y);
    }

    /**
     * Analyzes a PreThing to be placed to the right of the current map's
     * boundaries (after everything else).
     *
     * @this {EightBittr}
     * @param {PreThing} prething
     */
    function mapAddAfter(prething) {
        var EightBitter = EightBittr.ensureCorrectCaller(this),
            MapsCreator = EightBitter.MapsCreator,
            MapsHandler = EightBitter.MapsHandler,
            prethings = MapsHandler.getPreThings(),
            area = MapsHandler.getArea(),
            map = MapsHandler.getMap(),
            boundaries = EightBitter.MapsHandler.getArea().boundaries;

        prething.x = boundaries.right;
        MapsCreator.analyzePreSwitch(prething, prethings, area, map);
    }


    /* Map macros
    */

    /**
     * Sample macro with no functionality, except to console.log a listing of
     * the arguments provided to each macro function.
     * For all real macros, arguments are listed as the keys given as members of
     * the reference object.
     * They also ignore the "x" and "y" arguments, which
     * are the x-location and y-location of the output (and both default to 0),
     * and the "macro" argument, which is listed as their alias.
     *
     * @alias Example
     * @param {Object} reference   A listing of the settings for this macro,
     *                             from an Area's .creation Array. This should
     *                             be treated as static!
     * @param {Object[]} prethings   The Area's actual .creation Array, which
     *                               consists of a bunch of reference Objects.
     * @param {Area} area   The area currently being generated.
     * @param {Map} map   The map containing the area currently being generated.
     */
    function macroExample(reference, prethings, area, map, scope) {
        console.log("This is a macro that may be called by a map creation.");
        console.log("The arguments are:\n");
        console.log("Reference (the listing from area.creation):  ", reference);
        console.log("Prethings (the area's listing of prethings): ", prethings);
        console.log("Area      (the currently generated area):    ", area);
        console.log("Map       (the map containing the area):     ", map);
        console.log("Scope     (the custom scope container):      ", scope);
    }

    /**
     * Macro to place a single type of Thing multiple times, drawing from a
     * bottom/left corner to a top/right corner.
     *
     * @alias Fill
     * @param {String} thing   The name of the Thing to fill (e.g. "Brick").
     * @param {Number} xnum   How many times to repeat the Thing horizontally
     *                        to the right (defaults to 1)
     * @param {Number} ynum   How many times to repeat the Thing vertically
     *                        upwards (defaults to 1)
     * @param {Number} xwidth   How many units are between the left edges of
     *                          placed Things horizontally (defaults to 0)
     * @param {Number} yheight   How many units are between the top edges of
     *                           placed Things vertically (defaults to 0)
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @example   { "macro": "Fill", "thing": "Brick",
     *              "x": 644, "y": 64, "xnum": 5, "xwidth": 8 }
     * @return {Object[]}
     */
    function macroFillPreThings(reference, prethings, area, map, scope) {
        var defaults = scope.ObjectMaker.getFullPropertiesOf(reference.thing),
            xnum = reference.xnum || 1,
            ynum = reference.ynum || 1,
            xwidth = reference.xwidth || defaults.width,
            yheight = reference.yheight || defaults.height,
            x = reference.x || 0,
            yref = reference.y || 0,
            ynum = reference.ynum || 1,
            outputs = [],
            output,
            o = 0, y, i, j;

        for (i = 0; i < xnum; ++i) {
            y = yref;
            for (j = 0; j < ynum; ++j) {
                output = {
                    "x": x,
                    "y": y,
                    "macro": undefined
                };
                outputs.push(proliferate(output, reference, true));
                o += 1;
                y += yheight;
            }
            x += xwidth;
        }

        return outputs;
    }

    /**
     * Macro to continuously place a listing of Things multiple times, from left
     * to right. This is commonly used for repeating background scenery.
     *
     * @alias Pattern
     * @param {String} pattern   The name of the pattern to print, from the
     *                           listing in scope.settings.maps.patterns.
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [repeat]   How many times to repeat the overall pattern
     *                            (by default, 1).
     * @param {Number[]} [skips]   Which numbered items to skip, if any.
     * @return {Object[]}
     */
    function macroFillPrePattern(reference, prethings, area, map, scope) {
        // Make sure the pattern exists before doing anything
        if (!scope.settings.maps.patterns[reference.pattern]) {
            console.warn("An unknown pattern is referenced: " + reference);
            return;
        }
        var pattern = scope.settings.maps.patterns[reference.pattern],
            length = pattern.length,
            defaults = scope.ObjectMaker.getFullProperties(),
            repeats = reference.repeat || 1,
            xpos = reference.x || 0,
            ypos = reference.y || 0,
            outputs = [],
            o = 0,
            skips = {},
            output, prething, i, j;

        // If skips are given, record them in an Object for quick access
        if (typeof reference.skips !== "undefined") {
            for (i = 0; i < reference.skips.length; i += 1) {
                skips[reference.skips[i]] = true;
            }
        }

        // For each time the pattern should be repeated:
        for (i = 0; i < repeats; i += 1) {
            // For each Thing listing in the pattern:
            for (j = 0; j < length; j += 1) {
                // Don't place if marked in skips
                if (skips[j]) {
                    continue;
                }

                prething = pattern[j];
                output = {
                    "thing": prething[0],
                    "x": xpos + prething[1],
                    "y": ypos + prething[2]
                };
                output.y += defaults[prething[0]].height;

                if (prething[3]) {
                    output["width"] = prething[3];
                }

                outputs.push(output);
                o += 1;
            }
            xpos += pattern.width;
        }

        return outputs;
    }

    /**
     * Macro to place a Floor Thing with infinite height. All settings are
     * passed in except "macro", which becomes undefined.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [width]   How wide the Floor should be (by default, 8).
     * @return {Object}
     */
    function macroFloor(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            floor = proliferate({
                "thing": "Floor",
                "x": x,
                "y": y,
                "width": (reference.width || 8),
                "height": "Infinity",
            }, reference, true);
        floor.macro = undefined;
        return floor;
    }

    /**
     * Macro to place a Pipe, possibly with a pirahna, location hooks, and/or
     * infinite height. All settings are copied to Pipe except for "macro",
     * which becomes undefined.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Mixed} [height]   How high the Pipe should be (by default, 8).
     *                           May be a Number or "Infinity".
     * @param {Boolean} [piranha]   Whethere there should be a Piranha spawned
     *                              with the Pipe (by default, false).
     * @param {Mixed} [transport]   What location the Pipe should transport to
     *                              (by default, none).
     * @param {Mixed} [entrance]   What location the Pipe should act as an
     *                             entrance to (by default, none).
     * @return {Object[]}
     */
    function macroPipe(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            height = reference.height || 16,
            pipe = proliferate({
                "thing": "Pipe",
                "x": x,
                "y": y,
                "width": 16,
                "height": reference.height || 8
            }, reference, true),
            output = [pipe];

        pipe.macro = undefined;

        if (height === "Infinity") {
            pipe.height = scope.MapScreener.height;
        } else {
            pipe.y += height;
        }

        if (reference.piranha) {
            output.push({
                "thing": "Piranha",
                "x": x + 4,
                "y": pipe.y + 12,
                "onPipe": true
            });
        }

        return output;
    }

    /**
     * Macro to place a horizontal Pipe with a vertical one, likely with
     * location hooks.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Mixed} [height]   How high the Pipe should be (by default, 8).
     *                           May be a Number or "Infinity".
     * @param {Mixed} [transport]   What location the Pipe should transport to
     *                              (by default, none).
     * @param {Boolean} [scrollEnabler]   Whether there should be a
     *                                    ScrollEnabler placed on top of the
     *                                    PipeVertical (by default, false).
     * @param {Boolean} [scrollBlocker]   Whether there should be a
     *                                    ScrollBlocker placed to the right of
     *                                    the PipeVertical (by default, false).
     * @return {Object[]}
     * @remarks This could be used in maps like 1-2, but there's no real need to
     *          take the time (unless you're a volunteer and want something to
     *          do!). It was introduced for WorldSeedr generation.
     */
    function macroPipeCorner(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            height = reference.height || 16,
            output = [
                {
                    "thing": "PipeHorizontal",
                    "x": x,
                    "y": y,
                    "transport": reference.transport || 0
                },
                {
                    "thing": "PipeVertical",
                    "x": x + 16,
                    "y": y + height - 16,
                    "height": height
                }
            ];

        if (reference.scrollEnabler) {
            output.push({
                "thing": "ScrollEnabler",
                "x": x + 16,
                "y": y + height + 48,
                "height": 64,
                "width": 16
            });
        }

        if (reference.scrollBlocker) {
            output.push({
                "thing": "ScrollBlocker",
                "x": x + 32
            });
        }

        return output;
    }

    /**
     * Macro to place a large Tree.
     *
     * @param {Number} width   How wide the Tree should be (preferably a
     *                         multiple of eight
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Boolean} [solidTrunk]   Whether the trunk scenery should be
     *                                 listed in the Solids group instead of
     *                                 Scenery for the sake of overlaps (by
     *                                 default, false).
     * @return {Object[]}
     * @remarks Although the tree trunks in later trees overlap earlier ones,
     *          it's ok because the pattern is indistinguishible when placed
     *          correctly.
     */
    function macroTree(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            width = reference.width || 24,
            output = [
                {
                    "thing": "TreeTop",
                    "x": x,
                    "y": y,
                    "width": width
                }
            ];

        if (width > 16) {
            output.push({
                "thing": "TreeTrunk",
                "x": x + 8,
                "y": y - 8,
                "width": width - 16,
                "height": "Infinity",
                "groupType": reference.solidTrunk ? "Solid": "Scenery"
            });
        };

        return output;
    }

    /**
     * Macro to place a large Shroom (a Tree that looks like a large Mushroom).
     *
     * @param {Number} width   How wide the Shroom should be (preferably a
     *                         multiple of eight).
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Boolean} [solidTrunk]   Whether the trunk scenery should be
     *                                 listed in the Solids group instead of
     *                                 Scenery for the sake of overlaps (by
     *                                 default, false).
     * @return {Object[]}
     * @remarks Although the shroom trunks in later shrooms overlap earlier
     *          ones, it's ok because the pattern is indistinguishible when
     *          placed correctly.
     */
    function macroShroom(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            width = reference.width || 24,
            output = [
                {
                    "thing": "ShroomTop",
                    "x": x,
                    "y": y,
                    "width": width
                }
            ];

        if (width > 16) {
            output.push({
                "thing": "ShroomTrunk",
                "x": x + (width - 8) / 2,
                "y": y - 8,
                "height": "Infinity",
                "groupType": reference.solidTrunk ? "Solid" : "Scenery"
            });
        }

        return output;
    }

    /**
     * Macro to place Water of infinite height. All settings are copied to the
     * Water except for "macro", which becomes undefined.
     *
     * @param {Number} width   How wide the Water should be.
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @return {Object}
     */
    function macroWater(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = (reference.y || 0) + 2, // water is 3.5 x 5.5
            output = proliferate({
                "thing": "Water",
                "x": x,
                "y": y,
                "height": "Infinity",
                "macro": undefined
            }, reference, true);

        return output;
    }

    /**
     * Macro to place a row of Bricks at y = 88.
     *
     * @param {Number} width   How wide the ceiling should be (eight times the
     *                         number of Bricks).
     * @param {Number} [x]   The x-location (defaults to 0).
     * @return {Object}
     */
    function macroCeiling(reference) {
        return {
            "macro": "Fill",
            "thing": "Brick",
            "x": reference.x,
            "y": 88,
            "xnum": (reference.width / 8) | 0,
            "xwidth": 8
        };
    }

    /**
     * Macro to place a bridge, possibly with columns at the start and/or end.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [width]   How wide the bridge should be (by default, 16).
     * @param {Boolean} [begin]   Whether the first 8 units should be taken up
     *                            by an infinitely high Stone column (by
     *                            default, false).
     * @param {Boolean} [end]   Whether the last 8 units should be taken up by
     *                          an infinitely high Stone column (by default,
     *                          false).
     * @return {Object[]}
     */
    function macroBridge(reference) {
        var x = reference.x || 0,
            y = reference.y || 0,
            width = Math.max(reference.width || 0, 16),
            output = [];

        // A beginning column reduces the width and pushes it forward
        if (reference.begin) {
            width -= 8;
            output.push({
                "thing": "Stone",
                "x": x,
                "y": y,
                "height": "Infinity"
            });
            x += 8;
        }

        // An ending column just reduces the width
        if (reference.end) {
            width -= 8;
            output.push({
                "thing": "Stone",
                "x": x + width,
                "y": y,
                "height": "Infinity"
            });
        }

        // Between any columns is a BridgeBase with a Railing on top
        output.push({ "thing": "BridgeBase", "x": x, "y": y, "width": width });
        output.push({ "thing": "Railing", "x": x, "y": y + 4, "width": width });

        return output;
    }

    /**
     * Macro to place a scale on the map, which is two Platforms seemingly
     * suspended by Strings.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [widthLeft]   How wide the left Platform should be (by
     *                               default, 24).
     * @param {Number} [widthRight]   How wide the right Platform should be (by
     *                               default, 24).
     * @param {Number} [between]   How much space there should be between
     *                             Platforms (by default, 40).
     * @param {Number} [dropLeft]   How far down from y the left platform should
     *                              start (by default, 24).
     * @param {Number} [dropRight]   How far down from y the right platform
     *                               should start (by default, 24).
     * @return {Object[]}
     */
    function macroScale(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            unitsize = scope.unitsize,
            widthLeft = reference.widthLeft || 24,
            widthRight = reference.widthRight || 24,
            between = reference.between || 40,
            dropLeft = reference.dropLeft || 24,
            dropRight = reference.dropRight || 24,
            collectionName = "ScaleCollection--" + [
                x, y, widthLeft, widthRight, dropLeft, dropRight
            ].join(","),
            // Tension is always the height from the top to a platform
            tensionLeft = dropLeft * unitsize,
            tensionRight = dropRight * unitsize,
            stringLeft = {
                "thing": "String",
                "x": x,
                "y": y - 4,
                "height": dropLeft - 4,
                "collectionName": collectionName,
                "collectionKey": "stringLeft",
            },
            stringRight = {
                "thing": "String",
                "x": x + between,
                "y": y - 4,
                "height": dropRight - 4,
                "collectionName": collectionName,
                "collectionKey": "stringRight"
            },
            stringMiddle = {
                "thing": "String",
                "x": x + 4,
                "y": y,
                "width": between - 7,
                "collectionName": collectionName,
                "collectionKey": "stringMiddle"
            },
            cornerLeft = {
                "thing": "StringCornerLeft",
                "x": x,
                "y": y
            },
            cornerRight = {
                "thing": "StringCornerRight",
                "x": x + between - 4,
                "y": y
            },
            platformLeft = {
                "thing": "Platform",
                "x": x - (widthLeft / 2),
                "y": y - dropLeft,
                "width": widthLeft,
                "scale": true,
                "tension": (dropLeft - 1.5) * unitsize,
                "onThingAdd": spawnScalePlatform,
                "collectionName": collectionName,
                "collectionKey": "platformLeft"
            },
            platformRight = {
                "thing": "Platform",
                "x": x + between - (widthRight / 2),
                "y": y - dropRight,
                "width": widthRight,
                "scale": true,
                "tension": (dropRight - 1.5) * unitsize,
                "onThingAdd": spawnScalePlatform,
                "collectionName": collectionName,
                "collectionKey": "platformRight"
            };

        return [
            stringLeft,
            stringRight,
            stringMiddle,
            cornerLeft,
            cornerRight,
            platformLeft,
            platformRight
        ];
    }

    /**
     * Macro to place what appears to be a PlatformGenerator on the map (in
     * actuality, it is multiple Platforms vertically that know how to respawn).
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [direction]   What direction to travel (either -1 or 1;
     *                               defaults to 1).
     * @param {Number} [width]   How wide the Platforms should be (by default,
     *                           16).
     * @return {Object[]}
     */
    function macroPlatformGenerator(reference, prethings, area, map, scope) {
        var output = [],
            direction = reference.direction || 1,
            levels = direction > 0 ? [0, 48] : [8, 56],
            width = reference.width || 16,
            x = reference.x || 0,
            yvel = direction * scope.unitsize * .42,
            i;

        for (i = 0; i < levels.length; i += 1) {
            output.push({
                "thing": "Platform",
                "x": x,
                "y": levels[i],
                "width": width,
                "yvel": yvel,
                "movement": scope.movePlatformSpawn
            });
        }

        output.push({
            "thing": "PlatformString",
            "x": x + (width / 2) - .5,
            "y": scope.MapScreener.floor,
            "width": 1,
            "height": scope.MapScreener.height / scope.unitsize
        });

        return output;
    }

    /**
     * Macro to place a Warp World group of Pipes, Texts, Piranhas, and
     * detectors.
     *
     * @param {String[]} warps   The map names each Pipe should warp to.
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [textHeight]   How far above the Piranhas to place the
     *                                CustomText labels (by default, 8).
     *
     * @return {Object[]}
     */
    function macroWarpWorld(reference, prethings, area, map, scope) {
        var output = [],
            x = reference.x || 0,
            y = reference.y || 0,
            textHeight = reference.hasOwnProperty("textHeight")
                ? reference.textHeight : 8,
            warps = reference.warps,
            collectionName = "WarpWorldCollection-" + warps.join("."),
            keys = [],
            i;

        output.push({
            "thing": "CustomText",
            "x": x + 8,
            "y": y + textHeight + 56,
            "texts": [{
                "text": "WELCOME TO WARP WORLD!"
            }],
            "textAttributes": {
                "hidden": true
            },
            "collectionName": collectionName,
            "collectionKey": "Welcomer"
        });

        output.push({
            "thing": "DetectCollision",
            "x": x + 64,
            "y": y + 174,
            "width": 40,
            "height": 102,
            "activate": scope.activateWarpWorld,
            "collectionName": collectionName,
            "collectionKey": "Detector"
        });

        for (i = 0; i < warps.length; i += 1) {
            keys.push(i);
            output.push({
                "macro": "Pipe",
                "x": x + 8 + i * 32,
                "height": 24,
                "transport": { "map": warps[i] + "-1" },
                "collectionName": collectionName,
                "collectionKey": i + "-Pipe"
            });
            output.push({
                "thing": "Piranha",
                "x": x + 12 + i * 32,
                "y": y + 36,
                "collectionName": collectionName,
                "collectionKey": i + "-Piranha"
            });
            output.push({
                "thing": "CustomText",
                "x": x + 14 + i * 32,
                "y": y + 32 + textHeight,
                "texts": [{
                    "text": String(warps[i])
                }],
                "textAttributes": {
                    "hidden": true
                },
                "collectionName": collectionName,
                "collectionKey": i + "-Text"
            });
        }

        if (warps.length === 1) {
            for (i = 2; i < output.length; i += 1) {
                output[i].x += 32;
            }
        }

        return output;
    }

    /**
     * Macro to place a DetectCollision that will start the map spawning random
     * CheepCheeps intermittently.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [width]   How wide the infinitely tall DetectCollision
     *                           should be (by default, 8).
     * @return {Object}
     */
    function macroCheepsStart(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectCollision",
            "x": reference.x || 0,
            "y": scope.MapScreener.floor,
            "width": reference.width || 8,
            "height": scope.MapScreener.height / scope.unitsize,
            "activate": scope.activateCheepsStart
        };
    }

    /**
     * Macro to place a DetectCollision that will stop the map spawning random
     * CheepCheeps intermittently.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [width]   How wide the infinitely tall DetectCollision
     *                           should be (by default, 8).
     * @return {Object}
     */
    function macroCheepsStop(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectCollision",
            "x": reference.x || 0,
            "y": scope.MapScreener.floor,
            "width": reference.width || 8,
            "height": scope.MapScreener.height / scope.unitsize,
            "activate": scope.activateCheepsStop
        };
    }

    /**
     * Macro to place a DetectCollision that will start the map spawning random
     * BulletBills intermittently.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [width]   How wide the infinitely tall DetectCollision
     *                           should be (by default, 8).
     * @return {Object}
     */
    function macroBulletBillsStart(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectCollision",
            "x": reference.x || 0,
            "y": scope.MapScreener.floor,
            "width": reference.width || 8,
            "height": scope.MapScreener.height / scope.unitsize,
            "activate": scope.activateBulletBillsStart
        };
    }

    /**
     * Macro to place a DetectCollision that will stop the map spawning random
     * BulletBills intermittently.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [width]   How wide the infinitely tall DetectCollision
     *                           should be (by default, 8).
     * @return {Object}
     */
    function macroBulletBillsStop(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectCollision",
            "x": reference.x || 0,
            "y": scope.MapScreener.floor,
            "width": reference.width || 8,
            "height": scope.MapScreener.height / scope.unitsize,
            "activate": scope.activateBulletBillsStop
        };
    }

    /**
     * Macro to place a DetectCollision that will tell any current Lakitu to
     * flee the scene.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [width]   How wide the infinitely tall DetectCollision
     *                           should be (by default, 8).
     * @return {Object}
     */
    function macroLakituStop(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectCollision",
            "x": reference.x || 0,
            "y": scope.MapScreener.floor,
            "width": reference.width || 8,
            "height": scope.MapScreener.height / scope.unitsize,
            "activate": scope.activateLakituStop
        };
    }

    /**
     * Macro to place a small castle, which is really a collection of sceneries.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Mixed} [transport]   What map or location to shift to after
     *                              ending theatrics (collidePlayerTransport).
     * @param {Number} [walls]   How many CastleWall Things should be placed to
     *                           the right of the castle (by default, 2).
     * @return {Object[]}
     */
    function macroCastleSmall(reference) {
        var output = [],
            x = reference.x || 0,
            y = reference.y || 0,
            i, j;

        // Base filling left
        for (i = 0; i < 2; i += 1) { // x
            output.push({
                "thing": "BrickHalf",
                "x": x + i * 8,
                "y": y + 4,
                "position": "end"
            });

            for (j = 1; j < 3; j += 1) { // y
                output.push({
                    "thing": "BrickPlain",
                    "x": x + i * 8,
                    "y": y + 4 + j * 8,
                    "position": "end"
                });
            }
        }

        // Base filling right
        for (i = 0; i < 2; i += 1) { // x
            output.push({
                "thing": "BrickHalf",
                "x": x + 24 + i * 8,
                "y": y + 4,
                "position": "end"
            });

            for (j = 1; j < 3; j += 1) { // y
                output.push({
                    "thing": "BrickPlain",
                    "x": x + 24 + i * 8,
                    "y": y + 4 + j * 8,
                    "position": "end"
                });
            }
        }

        // Medium railing left
        output.push({
            "thing": "CastleRailing",
            "x": x,
            "y": y + 24,
            "position": "end"
        });

        // Medium railing center
        for (i = 0; i < 3; i += 1) {
            output.push({
                "thing": "CastleRailingFilled",
                "x": x + (i + 1) * 8,
                "y": y + 24,
                "position": "end"
            });
        }

        // Medium railing right
        output.push({
            "thing": "CastleRailing",
            "x": x + 32,
            "y": y + 24,
            "position": "end"
        });

        // Top railing
        for (i = 0; i < 3; i += 1) {
            output.push({
                "thing": "CastleRailing",
                "x": x + (i + 1) * 8,
                "y": y + 40,
                "position": "end"
            });
        }

        // Top bricking
        for (i = 0; i < 2; i += 1) {
            output.push({
                "thing": "CastleTop",
                "x": x + 8 + i * 12,
                "y": y + 36,
                "position": "end"
            });
        }

        // Door, and detector if required
        output.push({
            "thing": "CastleDoor",
            "x": x + 16,
            "y": y + 20,
            "position": "end"
        });
        if (reference.transport) {
            output.push({
                "thing": "DetectCollision",
                "x": x + 24,
                "y": y + 16,
                "height": 16,
                "activate": FullScreenMario.prototype.collideCastleDoor,
                "transport": reference.transport,
                "position": "end"
            });
        }

        return output;
    }

    /**
     * Macro to place a large castle, which is really a collection of sceneries
     * underneath a small castle.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Mixed} [transport]   What map or location to shift to after
     *                              ending theatrics (collidePlayerTransport).
     * @return {Object[]}
     */
    function macroCastleLarge(reference) {
        var output = [],
            x = reference.x || 0,
            y = reference.y || 0,
            i, j;

        output.push({
            "macro": "CastleSmall",
            "x": x + 16,
            "y": y + 48
        });

        // CastleWalls left
        for (i = 0; i < 2; i += 1) { // x
            output.push({
                "thing": "CastleWall",
                "x": x + i * 8,
                "y": y + 48
            });
        }

        // Bottom doors with bricks on top
        for (i = 0; i < 3; i += 1) { // x
            output.push({
                "thing": "CastleDoor",
                "x": x + 16 + i * 16,
                "y": y + 20,
                "position": "end"
            });
            for (j = 0; j < 2; j += 1) {
                output.push({
                    "thing": "BrickPlain",
                    "x": x + 16 + i * 16,
                    "y": y + 28 + j * 8
                });
                output.push({
                    "thing": "BrickHalf",
                    "x": x + 16 + i * 16,
                    "y": y + 40 + j * 4
                });
            }
        }

        // Bottom bricks with doors on top
        for (i = 0; i < 2; i += 1) { // x
            for (j = 0; j < 3; j += 1) { // y
                output.push({
                    "thing": "BrickPlain",
                    "x": x + 24 + i * 16,
                    "y": y + 8 + j * 8
                });
            }
            output.push({
                "thing": "CastleDoor",
                "x": x + 24 + i * 16,
                "y": y + 44
            });
        }

        // Railing (filled)
        for (i = 0; i < 5; i += 1) { // x
            output.push({
                "thing": "CastleRailingFilled",
                "x": x + 16 + i * 8,
                "y": y + 48
            });
        }

        // CastleWalls right
        j = reference.hasOwnProperty("walls") ? reference.walls : 2;
        for (i = 0; i < j; i += 1) { // x
            output.push({
                "thing": "CastleWall",
                "x": x + 56 + i * 8,
                "y": y + 48,
                "position": "end"
            });
        }

        if (reference.transport) {
            output.push({
                "thing": "DetectCollision",
                "x": x + 24,
                "y": y + 16,
                "height": 16,
                "activate": FullScreenMario.prototype.collideCastleDoor,
                "transport": reference.transport,
                "position": "end"
            });
        }

        return output;
    }

    /**
     * Macro to place the typical starting Things for the inside of a castle
     * area.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [width]   How wide the entire shebang should be (by
     *                           default, 40).
     * @return {Object[]}
     */
    function macroStartInsideCastle(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            width = (reference.width || 0) - 40,
            output = [
                {
                    "thing": "Stone", "x": x, "y": y + 48,
                    "width": 24, "height": "Infinity"
                },
                {
                    "thing": "Stone", "x": x + 24, "y": y + 40,
                    "width": 8, "height": "Infinity"
                },
                {
                    "thing": "Stone", "x": x + 32, "y": y + 32,
                    "width": 8, "height": "Infinity"
                }
            ];

        if (width > 0) {
            output.push({
                "macro": "Floor", "x": x + 40, "y": y + 24, "width": width
            });
        }

        return output;
    }

    /**
     * Macro to place the typical ending Things for the inside of an outdoor
     * area.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Mixed} [transport]   What map or location to shift to after
     *                              ending theatrics (collidePlayerTransport).
     * @param {Boolean} [large]   Whether this should place a large castle
     *                            instead of a small (by default, false).
     * @param {Number} [castleDistance]   How far from the flagpole to the
     *                                    castle (by default, 24 for large
     *                                    castles and 32 for small).
     * @param {Number} [walls]   For large castles, how many CastleWall Things
     *                           should be placed after (by default, 2).
     * @return {Object[]}
     */
    function macroEndOutsideCastle(reference) {
        var x = reference.x || 0,
            y = reference.y || 0,
            collectionName = "EndOutsideCastle-" + [
                reference.x, reference.y, reference.large
            ].join(","),
            output;

        // Output starts off with the general flag & collision detection
        output = [
            // Initial collision detector
            {
                "thing": "DetectCollision", x: x, y: y + 108, height: 100,
                "activate": FullScreenMario.prototype.collideFlagpole,
                "activateFail": FullScreenMario.prototype.killNormal,
                "noActivateDeath": true,
                "collectionName": collectionName,
                "collectionKey": "DetectCollision",
            },
            // Flag (scenery)
            {
                "thing": "Flag", "x": x - 4.5, "y": y + 79.5,
                "collectionName": collectionName,
                "collectionKey": "Flag"
            },
            {
                "thing": "FlagTop", "x": x + 1.5, "y": y + 84,
                "collectionName": collectionName,
                "collectionKey": "FlagTop" },
            {
                "thing": "FlagPole", "x": x + 3, "y": y + 80,
                "collectionName": collectionName,
                "collectionKey": "FlagPole"
            },
            // Bottom stone
            {
                "thing": "Stone", "x": x, "y": y + 8,
                "collectionName": collectionName,
                "collectionKey": "FlagPole"
            },
        ];

        if (reference.large) {
            output.push({
                "macro": "CastleLarge",
                "x": x + (reference.castleDistance || 24),
                "y": y,
                "transport": reference.transport,
                "walls": reference.walls || 8
            });
        } else {
            output.push({
                "macro": "CastleSmall",
                "x": x + (reference.castleDistance || 32),
                "y": y,
                "transport": reference.transport
            });
        }

        return output;
    }

    /**
     * Macro to place the typical ending Things for the inside of a castle area.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Mixed} [transport]   What map or location to shift to after
     *                              ending theatrics (collidePlayerTransport).
     * @param {String} [npc]   Which NPC to use (either "Toad" or "Peach";
     *                         "Toad" by default).
     * @param {Boolean} [hard]   Whether Bowser should be "hard" (by default,
     *                           false).
     * @param {String} [spawnType]   What the Bowser's spawnType should be for
     *                               fireball deaths (by default, "Goomba").
     * @param {Boolean} [throwing]   Whether the Bowser is also throwing hammers
     *                               (by default, false).
     * @param {Boolean} [topScrollEnabler]   Whether a ScrollEnabler should be
     *                                       added like the ones at the end of
     *                                       large underground PipeCorners (by
     *                                       default, false).
     * @return {Object[]}
     */
    function macroEndInsideCastle(reference, prethings, area, map, scope) {
        var x = reference.x || 0,
            y = reference.y || 0,
            npc = reference.npc || "Toad",
            output, texts, keys;

        if (npc === "Toad") {
            keys = ["1", "2"];
            texts = [{
                "thing": "CustomText",
                "x": x + 164,
                "y": y + 64,
                "texts": [{
                    "text": "THANK YOU MARIO!"
                }],
                "textAttributes": {
                    "hidden": true
                },
                "collectionName": "endInsideCastleText",
                "collectionKey": "1"
            }, {
                "thing": "CustomText",
                "x": x + 152,
                "y": y + 48,
                "texts": [{
                    "text": "BUT OUR PRINCESS IS IN"
                }, {
                    "text": "ANOTHER CASTLE!"
                }],
                "textAttributes": {
                    "hidden": true
                },
                "collectionName": "endInsideCastleText",
                "collectionKey": "2"
            }];
        } else if (npc === "Peach") {
            keys = ["1", "2", "3"];
            texts = [{
                "thing": "CustomText",
                "x": x + 164,
                "y": y + 64,
                "texts": [{
                    "text": "THANK YOU MARIO!"
                }],
                "textAttributes": {
                    "hidden": true
                },
                "collectionName": "endInsideCastleText",
                "collectionKey": "1"
            }, {
                "thing": "CustomText",
                "x": x + 152,
                "y": y + 48,
                "texts": [{
                    "text": "YOUR QUEST IS OVER.",
                    "offset": 12
                }, {
                    "text": "WE PRESENT YOU A NEW QUEST."
                }],
                "textAttributes": {
                    "hidden": true
                },
                "collectionName": "endInsideCastleText",
                "collectionKey": "2"
            }, {
                "thing": "CustomText",
                "x": x + 152,
                "y": 32,
                "texts": [{
                    "text": "PRESS BUTTON B",
                    "offset": 8
                }, {
                    "text": "TO SELECT A WORLD"
                }],
                "textAttributes": {
                    "hidden": true
                },
                "collectionName": "endInsideCastleText",
                "collectionKey": "3"
            }];
        }

        output = [
            { "thing": "Stone", "x": x, "y": y + 88, "width": 256 },
            { "macro": "Water", "x": x, "y": y, "width": 104 },
            // Bridge & Bowser area
            { "thing": "CastleBridge", "x": x, "y": y + 24, "width": 104 },
            {
                "thing": "Bowser", "x": x + 69, "y": y + 42,
                "hard": reference.hard,
                "spawnType": reference.spawnType || "Goomba",
                "throwing": reference.throwing
            },
            { "thing": "CastleChain", "x": x + 96, "y": y + 32 },
            // Axe area
            { "thing": "CastleAxe", "x": x + 104, "y": y + 40 },
            { "thing": "ScrollBlocker", "x": x + 112 },
            { "macro": "Floor", "x": x + 104, "y": y, "width": 152 },
            {
                "thing": "Stone", "x": x + 104, "y": y + 32,
                "width": 24, "height": 32
            },
            {
                "thing": "Stone", "x": x + 112, "y": y + 80,
                "width": 16, "height": 24
            },
            // Peach's Magical Happy Chamber of Fantastic Love
            {
                "thing": "DetectCollision", "x": x + 180,
                "activate": scope.collideCastleNPC,
                "transport": reference.transport,
                "collectionName": "endInsideCastleText",
                "collectionKey": "npc",
                "collectionKeys": keys
            },
            { "thing": npc, "x": x + 200, "y": 13 },
            { "thing": "ScrollBlocker", "x": x + 256 }
        ]

        if (reference.topScrollEnabler) {
            output.push({
                "thing": "ScrollEnabler",
                "x": x + 96, "y": y + 140,
                "height": 52, "width": 16
            });
            output.push({
                "thing": "ScrollEnabler",
                "x": x + 240, "y": y + 140,
                "height": 52, "width": 16
            });
        }

        output.push.apply(output, texts);
        return output;
    }

    /**
     * Macro to place a DetectSpawn that will call activateSectionBefore to
     * start a stretch section.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [section]   Which of the area's sections to spawn (by
     *                             default, 0).
     * @return {Object}
     */
    function macroSection(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectSpawn",
            "x": reference.x || 0,
            "y": reference.y || 0,
            "activate": scope.activateSectionBefore,
            "section": reference.section || 0
        };
    }

    /**
     * Macro to place a DetectCollision to mark the current section as passed.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [width]   How wide the DetectCollision should be (by
     *                           default, 8).
     * @param {Number} [height]   How high the DetectCollision should be (by
     *                            default, 8).
     * @return {Object}
     */
    function macroSectionPass(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectCollision",
            "x": reference.x || 0,
            "y": reference.y || 0,
            "width": reference.width || 8,
            "height": reference.height || 8,
            "activate": function (thing) {
                thing.EightBitter.MapScreener.sectionPassed = true;
            }
        };
    }

    /**
     * Macro to place a DetectCollision to mark the current section as failed.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [width]   How wide the DetectCollision should be (by
     *                           default, 8).
     * @param {Number} [height]   How high the DetectCollision should be (by
     *                            default, 8).
     * @return {Object}
     */
    function macroSectionFail(reference, prethings, area, map, scope) {
        return [
            {
                "thing": "DetectCollision",
                "x": reference.x,
                "y": reference.y,
                "width": reference.width || 8,
                "height": reference.height || 8,
                "activate": function (thing) {
                    thing.EightBitter.MapScreener.sectionPassed = false;
                }
            }
        ];
    }

    /**
     * Macro to place a DetectSpawn that will spawn a following section based on
     * whether the current one was marked as passed or failed.
     *
     * @param {Number} [x]   The x-location (defaults to 0).
     * @param {Number} [y]   The y-location (defaults to 0).
     * @param {Number} [pass]   Which section to spawn if passed (by default,
     *                          0).
     * @param {Number} [fail]   Which section to spawn if failed (by default,
     *                          0).
     * @return {Object}
     */
    function macroSectionDecider(reference, prethings, area, map, scope) {
        return {
            "thing": "DetectSpawn",
            "x": reference.x || 0,
            "y": reference.y || 0,
            "activate": function (thing) {
                if (thing.EightBitter.MapScreener.sectionPassed) {
                    thing.section = reference.pass || 0;
                } else {
                    thing.section = reference.fail || 0;
                }
                thing.EightBitter.activateSectionBefore(thing);
            }
        };
    }

    proliferateHard(FullScreenMario.prototype, {
        // Resets
        "resetAudioPlayer": resetAudioPlayer,
        "resetThingHitter": resetThingHitter,
        "resetMapsHandler": resetMapsHandler,
        "resetStatsHolder": resetStatsHolder,
        "resetContainer": resetContainer,
        // Global manipulations
        "gameStart": gameStart,
        "gameOver": gameOver,
        "thingProcess": thingProcess,
        "addPreThing": addPreThing,
        "addPlayer": addPlayer,
        "scrollPlayer": scrollPlayer,
        "onGamePause": onGamePause,
        "onGamePlay": onGamePlay,
        // Inputs
        "keyDownLeft": keyDownLeft,
        "keyDownRight": keyDownRight,
        "keyDownUp": keyDownUp,
        "keyDownDown": keyDownDown,
        "keyDownSprint": keyDownSprint,
        "keyDownPause": keyDownPause,
        "keyDownMute": keyDownMute,
        "keyUpLeft": keyUpLeft,
        "keyUpRight": keyUpRight,
        "keyUpUp": keyUpUp,
        "keyUpDown": keyUpDown,
        "keyUpSprint": keyUpSprint,
        "keyUpPause": keyUpPause,
        "mouseDownRight": mouseDownRight,
        "deviceMotion": deviceMotion,
        "canInputsTrigger": canInputsTrigger,
        // Upkeep maintenence
        "maintainSolids": maintainSolids,
        "maintainCharacters": maintainCharacters,
        "maintainPlayer": maintainPlayer,
        // Overlap maintenance
        "maintainOverlaps": maintainOverlaps,
        "setOverlapBoundaries": setOverlapBoundaries,
        // Collision detectors
        "generateCanThingCollide": generateCanThingCollide,
        "isThingAlive": isThingAlive,
        "isThingTouchingThing": isThingTouchingThing,
        "isThingOnThing": isThingOnThing,
        "isThingOnSolid": isThingOnSolid,
        "generateIsCharacterTouchingSolid": generateIsCharacterTouchingSolid,
        "generateIsCharacterTouchingCharacter": generateIsCharacterTouchingCharacter,
        "isCharacterOnSolid": isCharacterOnSolid,
        "isCharacterOnResting": isCharacterOnResting,
        "isCharacterAboveEnemy": isCharacterAboveEnemy,
        "isCharacterBumpingSolid": isCharacterBumpingSolid,
        "isCharacterOverlappingSolid": isCharacterOverlappingSolid,
        "isSolidOnCharacter": isSolidOnCharacter,
        // Collision reactions
        "gainLife": gainLife,
        "itemJump": itemJump,
        "jumpEnemy": jumpEnemy,
        "playerShroom": playerShroom,
        "playerShroom1Up": playerShroom1Up,
        "playerStarUp": playerStarUp,
        "playerStarDown": playerStarDown,
        "playerStarOffCycle": playerStarOffCycle,
        "playerStarOffFinal": playerStarOffFinal,
        "playerGetsBig": playerGetsBig,
        "playerGetsBigAnimation": playerGetsBigAnimation,
        "playerGetsSmall": playerGetsSmall,
        "playerGetsFire": playerGetsFire,
        "setPlayerSizeSmall": setPlayerSizeSmall,
        "setPlayerSizeLarge": setPlayerSizeLarge,
        "animatePlayerRemoveCrouch": animatePlayerRemoveCrouch,
        "unattachPlayer": unattachPlayer,
        "playerAddRestingStone": playerAddRestingStone,
        "markOverlap": markOverlap,
        // Spawn / actions
        "spawnDeadGoomba": spawnDeadGoomba,
        "spawnHammerBro": spawnHammerBro,
        "spawnBowser": spawnBowser,
        "spawnPiranha": spawnPiranha,
        "spawnBlooper": spawnBlooper,
        "spawnPodoboo": spawnPodoboo,
        "spawnLakitu": spawnLakitu,
        "spawnCannon": spawnCannon,
        "spawnCastleBlock": spawnCastleBlock,
        "spawnMoveFloating": spawnMoveFloating,
        "spawnMoveSliding": spawnMoveSliding,
        "spawnScalePlatform": spawnScalePlatform,
        "spawnRandomCheep": spawnRandomCheep,
        "spawnRandomBulletBill": spawnRandomBulletBill,
        "spawnCustomText": spawnCustomText,
        "spawnDetector": spawnDetector,
        "spawnScrollBlocker": spawnScrollBlocker,
        "spawnCollectionComponent": spawnCollectionComponent,
        "spawnCollectionPartner": spawnCollectionPartner,
        "spawnRandomSpawner": spawnRandomSpawner,
        "activateCheepsStart": activateCheepsStart,
        "activateCheepsStop": activateCheepsStop,
        "activateBulletBillsStart": activateBulletBillsStart,
        "activateBulletBillsStop": activateBulletBillsStop,
        "activateLakituStop": activateLakituStop,
        "activateWarpWorld": activateWarpWorld,
        "activateRestingStone": activateRestingStone,
        "activateWindowDetector": activateWindowDetector,
        "activateScrollBlocker": activateScrollBlocker,
        "activateScrollEnabler": activateScrollEnabler,
        "activateSectionBefore": activateSectionBefore,
        "activateSectionStretch": activateSectionStretch,
        "activateSectionAfter": activateSectionAfter,
        // Collision / actions
        "generateHitCharacterSolid": generateHitCharacterSolid,
        "generateHitCharacterCharacter": generateHitCharacterCharacter,
        "collideFriendly": collideFriendly,
        "collideCharacterSolid": collideCharacterSolid,
        "collideCharacterSolidUp": collideCharacterSolidUp,
        "collideUpItem": collideUpItem,
        "collideUpCoin": collideUpCoin,
        "collideCoin": collideCoin,
        "collideStarCoin": collideStarCoin,
        "collideStar": collideStar,
        "collideFireball": collideFireball,
        "collideCastleFireball": collideCastleFireball,
        "collideShell": collideShell,
        "collideShellSolid": collideShellSolid,
        "collideShellPlayer": collideShellPlayer,
        "collideShellShell": collideShellShell,
        "collideEnemy": collideEnemy,
        "collideBottomBrick": collideBottomBrick,
        "collideBottomBlock": collideBottomBlock,
        "collideVine": collideVine,
        "collideSpringboard": collideSpringboard,
        "collideWaterBlocker": collideWaterBlocker,
        "collideFlagpole": collideFlagpole,
        "collideFlagBottom": collideFlagBottom,
        "collideCastleAxe": collideCastleAxe,
        "collideCastleDoor": collideCastleDoor,
        "collideCastleNPC": collideCastleNPC,
        "collideTransport": collideTransport,
        "collideDetector": collideDetector,
        "collideLevelTransport": collideLevelTransport,
        // Movement
        "moveSimple": moveSimple,
        "moveSmart": moveSmart,
        "moveJumping": moveJumping,
        "movePacing": movePacing,
        "moveHammerBro": moveHammerBro,
        "moveBowser": moveBowser,
        "moveBowserFire": moveBowserFire,
        "moveFloating": moveFloating,
        "moveSliding": moveSliding,
        "movePlatform": movePlatform,
        "setMovementEndpoints": setMovementEndpoints,
        "movePlatformSpawn": movePlatformSpawn,
        "movePlatformScale": movePlatformScale,
        "moveFalling": moveFalling,
        "moveFreeFalling": moveFreeFalling,
        "moveVine": moveVine,
        "moveSpringboardUp": moveSpringboardUp,
        "moveShell": moveShell,
        "movePiranha": movePiranha,
        "movePiranhaLatent": movePiranhaLatent,
        "moveBubble": moveBubble,
        "moveCheepCheep": moveCheepCheep,
        "moveCheepCheepFlying": moveCheepCheepFlying,
        "moveBlooper": moveBlooper,
        "moveBlooperSqueezing": moveBlooperSqueezing,
        "movePodobooFalling": movePodobooFalling,
        "moveLakitu": moveLakitu,
        "moveLakituInitial": moveLakituInitial,
        "moveLakituFleeing": moveLakituFleeing,
        "moveCoinEmerge": moveCoinEmerge,
        "movePlayer": movePlayer,
        "movePlayerVine": movePlayerVine,
        "movePlayerSpringboardDown": movePlayerSpringboardDown,
        // Animations
        "animateSolidBump": animateSolidBump,
        "animateSolidContents": animateSolidContents,
        "animateBlockBecomesUsed": animateBlockBecomesUsed,
        "animateBrickShards": animateBrickShards,
        "animateEmerge": animateEmerge,
        "animateEmergeCoin": animateEmergeCoin,
        "animateEmergeVine": animateEmergeVine,
        "animateFlicker": animateFlicker,
        "animateJump": animateJump,
        "animateThrowingHammer": animateThrowingHammer,
        "animateBowserJump": animateBowserJump,
        "animateBowserFire": animateBowserFire,
        "animateBowserThrow": animateBowserThrow,
        "animateBowserFireOpen": animateBowserFireOpen,
        "animateBowserFreeze": animateBowserFreeze,
        "animateBlooperUnsqueezing": animateBlooperUnsqueezing,
        "animatePodobooJumpUp": animatePodobooJumpUp,
        "animatePodobooJumpDown": animatePodobooJumpDown,
        "animateLakituThrowingSpiny": animateLakituThrowingSpiny,
        "animateSpinyEggHatching": animateSpinyEggHatching,
        "animateFireballEmerge": animateFireballEmerge,
        "animateFireballExplode": animateFireballExplode,
        "animateFirework": animateFirework,
        "animateEndLevelFireworks": animateEndLevelFireworks,
        "animateCannonFiring": animateCannonFiring,
        "animateCastleBlock": animateCastleBlock,
        "animateCastleBridgeOpen": animateCastleBridgeOpen,
        "animateCastleChainOpen": animateCastleChainOpen,
        "animatePlayerFire": animatePlayerFire,
        "animatePlayerPaddling": animatePlayerPaddling,
        "animatePlayerLanding": animatePlayerLanding,
        "animatePlayerRestingOff": animatePlayerRestingOff,
        "animatePlayerBubbling": animatePlayerBubbling,
        "animatePlayerRunningCycle": animatePlayerRunningCycle,
        "animatePlayerPipingStart": animatePlayerPipingStart,
        "animatePlayerPipingEnd": animatePlayerPipingEnd,
        "animatePlayerOffPole": animatePlayerOffPole,
        "animatePlayerOffVine": animatePlayerOffVine,
        "animateCharacterHop": animateCharacterHop,
        // Appearance utilities
        "lookTowardsThing": lookTowardsThing,
        "lookTowardsPlayer": lookTowardsPlayer,
        // Death functions
        "killNormal": killNormal,
        "killFlip": killFlip,
        "killSpawn": killSpawn,
        "killReplace": killReplace,
        "killGoomba": killGoomba,
        "killKoopa": killKoopa,
        "killBowser": killBowser,
        "killToShell": killToShell,
        "killNPCs": killNPCs,
        "killBrick": killBrick,
        "killPlayer": killPlayer,
        // Scoring
        "findScore": findScore,
        "score": score,
        "scoreOn": scoreOn,
        "scoreAnimateOn": scoreAnimateOn,
        "scoreAnimate": scoreAnimate,
        "scorePlayerShell": scorePlayerShell,
        "scorePlayerFlag": scorePlayerFlag,
        // Audio
        "getVolumeLocal": getVolumeLocal,
        "getAudioThemeDefault": getAudioThemeDefault,
        // Map sets
        "setMap": setMap,
        "setLocation": setLocation,
        // Map entrances
        "mapEntranceNormal": mapEntranceNormal,
        "mapEntrancePlain": mapEntrancePlain,
        "mapEntranceWalking": mapEntranceWalking,
        "mapEntranceCastle": mapEntranceCastle,
        "mapEntranceVine": mapEntranceVine,
        "mapEntranceVinePlayer": mapEntranceVinePlayer,
        "mapEntrancePipeVertical": mapEntrancePipeVertical,
        "mapEntrancePipeHorizontal": mapEntrancePipeHorizontal,
        "mapEntranceRespawn": mapEntranceRespawn,
        // Map exits
        "mapExitPipeVertical": mapExitPipeVertical,
        "mapExitPipeHorizontal": mapExitPipeHorizontal,
        // Map creation
        "initializeArea": initializeArea,
        "setAreaBackground": setAreaBackground,
        "getAbsoluteHeight": getAbsoluteHeight,
        "mapAddStretched": mapAddStretched,
        "mapAddAfter": mapAddAfter,
        // Map macros
        "macroExample": macroExample,
        "macroFillPreThings": macroFillPreThings,
        "macroFillPrePattern": macroFillPrePattern,
        "macroFloor": macroFloor,
        "macroPipe": macroPipe,
        "macroPipeCorner": macroPipeCorner,
        "macroTree": macroTree,
        "macroShroom": macroShroom,
        "macroWater": macroWater,
        "macroCastleSmall": macroCastleSmall,
        "macroCastleLarge": macroCastleLarge,
        "macroCeiling": macroCeiling,
        "macroBridge": macroBridge,
        "macroScale": macroScale,
        "macroPlatformGenerator": macroPlatformGenerator,
        "macroWarpWorld": macroWarpWorld,
        "macroCheepsStart": macroCheepsStart,
        "macroCheepsStop": macroCheepsStop,
        "macroBulletBillsStart": macroBulletBillsStart,
        "macroBulletBillsStop": macroBulletBillsStop,
        "macroLakituStop": macroLakituStop,
        "macroStartInsideCastle": macroStartInsideCastle,
        "macroEndOutsideCastle": macroEndOutsideCastle,
        "macroEndInsideCastle": macroEndInsideCastle,
        "macroSection": macroSection,
        "macroSectionPass": macroSectionPass,
        "macroSectionFail": macroSectionFail,
        "macroSectionDecider": macroSectionDecider
    });

    return FullScreenMario;
})(GameStartr);
