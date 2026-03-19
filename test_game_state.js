const puppeteer = require('puppeteer');

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto('http://localhost:8000/index.html');
    
    // Wait for the game to initialize
    await new Promise(r => setTimeout(r, 2000));//(2000);
    
    // Press right arrow to trigger some rendering/loading
    await page.keyboard.press('ArrowRight');
    await new Promise(r => setTimeout(r, 2000));//(500);
    
    // Query the internal State
    const starCoins = await page.evaluate(() => {
        // FSM is stored on window.FSM usually or we can find the instance
        let fsm = window.FSM;
        if (!fsm) return "No FSM instance found on window";
        
        let coins = [];
        let scenery = fsm.GroupHolder.getSceneryGroup();
        let characters = fsm.GroupHolder.getCharacterGroup();
        let solids = fsm.GroupHolder.getSolidGroup();
        
        let search = (group, name) => {
            if (!group) return;
            for (let i = 0; i < group.length; i++) {
                if (group[i].title === "StarCoin") {
                    coins.push({
                        type: name,
                        x: group[i].left,
                        y: group[i].top,
                        hidden: group[i].hidden,
                        alive: !!group[i].alive
                    });
                }
            }
        };
        
        search(scenery, "Scenery");
        search(characters, "Character");
        search(solids, "Solid");
        
        let mapCreationLength = fsm.MapsHandler.getArea().creation.length;
        let starCoinsInMap = fsm.MapsHandler.getArea().creation.filter(t => t.thing === "StarCoin");
        
        return {
            activeCoins: coins,
            totalMapThings: mapCreationLength,
            starCoinsInMapData: starCoinsInMap
        };
    });
    
    console.log(JSON.stringify(starCoins, null, 2));
    await browser.close();
})();
