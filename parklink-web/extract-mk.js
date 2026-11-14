const fs = require('fs');
const html = fs.readFileSync('src/design.html', 'utf8');
const mkStart = html.indexOf('<main id="view-marketing"');
const mkEnd = html.indexOf('</main>', mkStart) + 7;
fs.writeFileSync('marketing.html', html.substring(mkStart, mkEnd));
