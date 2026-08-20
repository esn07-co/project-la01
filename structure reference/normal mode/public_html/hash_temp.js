const crypto = require('crypto');
const hash = crypto.createHash('sha256').update('4726@laponlo#luz').digest('hex');
const fs = require('fs');
fs.writeFileSync('hash_output.txt', hash);
