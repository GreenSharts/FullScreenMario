let fs = require('fs');

global.window = global;
global.FullScreenMario = { prototype: { settings: {} } };
eval(fs.readFileSync('GameStartr/ObjectMakr/ObjectMakr.js', 'utf8'));

let objects = eval(
    fs.readFileSync('settings/objects.js', 'utf8').replace('FullScreenMario.prototype.', 'global.')
);

try {
    let makr = new ObjectMakr(global.settings.objects);
    let coin = makr.make("StarCoin");
    console.log("StarCoin created successfully!");
    console.log(coin);
} catch (e) {
    console.error("Error creating StarCoin:", e.message);
}
