const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('assets/css/main.css', 'utf8');
const modules = ['core', 'api', 'auth', 'settings', 'admin', 'game', 'ui', 'app'];
const js = modules.map(name => '/* === ' + name + '.js === */\n' + fs.readFileSync('assets/js/' + name + '.js', 'utf8')).join('\n\n');

html = html.replace('<link rel="stylesheet" href="assets/css/main.css">', '<meta name="notesteam-backend" content="off">\n<style>\n' + css + '\n</style>');
html = html.replace(/\s*<script src="assets\/js\/[^>]+><\/script>/g, '');
html = html.replace('</body>', '<script>\n' + js + '\n</script>\n</body>');

const logo = 'data:image/jpeg;base64,' + fs.readFileSync('assets/img/logo.jpg').toString('base64');
html = html.split('assets/img/logo.jpg').join(logo);

fs.writeFileSync('standalone.html', html);
console.log('standalone.html:', html.length, 'chars; inline script tags:', (html.match(/<script>/g) || []).length, '; logo embedded:', html.includes(logo.slice(0, 40)));
