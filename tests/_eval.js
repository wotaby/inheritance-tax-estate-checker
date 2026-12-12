const C = require('../calc.js');
let s = ''; process.stdin.on('data', d => s += d).on('end', () => console.log(JSON.stringify(JSON.parse(s).map(c => C.calc(c)))));
