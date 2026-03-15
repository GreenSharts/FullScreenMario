const sprites = {
    normal: {
        normal: "p[0,2,6,8]00222211000x26,11002233221102232212211223221221122322122112232212211223221221122322122112232212211223221221102211221100x26,1100022221100",
        two: "p[0,2,8]00222211000x26,1100x26,110x25,12211x25,12211x25,12211x25,12211x25,12211x25,12211x25,12211x25,1221102211221100x26,1100022221100",
        three: "p[0,2,9,11]00333311000x36,11003322331103323313311332331331133233133113323313311332331331133233133113323313311332331331103311331100x36,1100033331100"
    }
};

function decodePalette(str) {
    let headerMatch = str.match(/(p\[.*?\])(.*)/);
    if (!headerMatch) return str;
    let header = headerMatch[1];
    let content = headerMatch[2];
    
    let expanded = content.replace(/x(.)(\d+),/g, (match, char, count) => {
        return char.repeat(parseInt(count, 10));
    });
    
    let width = 10;
    let height = 14;
    let rows = [];
    for (let y = 0; y < height; y++) {
        rows.push(expanded.slice(y * width, (y + 1) * width));
    }
    
    let scaledObj = { header: header, rows: [] };
    for (let r of rows) {
        let scaledRow = r.split('').map(c => c + c).join('');
        scaledObj.rows.push(scaledRow);
        scaledObj.rows.push(scaledRow);
    }
    
    let finalStr = scaledObj.rows.join('');
    let compressed = finalStr.replace(/(.)\1{3,}/g, (match, char) => {
        return 'x' + char + match.length + ',';
    });
    
    return header + compressed;
}

let out = "";
for (let key in sprites.normal) {
    out += '    "' + key + '": "' + decodePalette(sprites.normal[key]) + '",\n';
}

require('fs').writeFileSync('out.txt', out);
