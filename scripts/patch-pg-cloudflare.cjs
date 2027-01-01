const fs = require('fs');
const path = require('path');
const pkgPath = path.join(__dirname, '..', 'node_modules', 'pg-cloudflare', 'package.json');
if (!fs.existsSync(pkgPath)) process.exit(0);
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
if (pkg.exports && pkg.exports['.'] && pkg.exports['.'].default !== './dist/index.js') {
  pkg.exports['.'].default = './dist/index.js';
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
  console.log('patched pg-cloudflare exports');
}
