let out = "";
global.FullScreenMario = { prototype: { settings: {} } };

const fs = require('fs');
let mapsJs = fs.readFileSync('settings/maps.js', 'utf8');

try {
    eval(mapsJs);
    
    let library = FullScreenMario.prototype.settings.maps.library;
    let map11 = library["1-1"];
    let starCoins = 0;
    
    for (let area of map11.areas) {
        if (area.creation) {
            for (let thing of area.creation) {
                if (thing.thing === "StarCoin") {
                    starCoins++;
                }
            }
        }
    }
    
    console.log("StarCoins in 1-1:", starCoins);
} catch (e) {
    console.error("Error evaluating maps.js:", e);
}
