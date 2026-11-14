const fs = require('fs');
const html = fs.readFileSync('src/design.html', 'utf8');
const mkStart = html.indexOf('<section class="view active" id="view-marketing">');
// Find the next section to get the end of marketing view
const mkEnd = html.indexOf('</section>', mkStart) + 10;
fs.writeFileSync('marketing2.html', html.substring(mkStart, mkEnd));
