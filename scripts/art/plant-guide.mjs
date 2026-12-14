// Reproduce the printable companion from the same models and calendar as the game.
// Run npm run art:render first if the plant geometry has changed.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error' });
const { cycles, phases } = await server.ssrLoadModule('/src/data/plantCycles.ts');
const { plantFrame } = await server.ssrLoadModule('/src/art/plantFrames.ts');
await server.close();

const fnps = 'https://www.fnps.org/plant/';
const ifas = 'https://plant-directory.ifas.ufl.edu/plant-directory/';
const irc = 'https://www.regionalconservation.org/beta/nfyn/plantdetail.asp?tx=';
const notes = {
  oak: ['Quercus geminata', 'Look for narrow leaves with rolled edges. The little tassels are flowers. Acorns ripen by the first fall.', fnps + 'quercus-geminata'],
  myrtle: ['Quercus myrtifolia', 'Find two sizes of acorns under the shiny leaves. The smaller ones will stay on the tree another year.', fnps + 'quercus-myrtifolia'],
  hickory: ['Carya floridana', 'Several little leaflets make up one leaf. When the nuts ripen, their thick green husks split into four parts.', fnps + 'carya-floridana'],
  pine: ['Pinus clausa', 'Look for pairs of needles. Some old cones stay closed on the branches for years. Can you spot one among the green cones?', irc + 'Pinuclau'],
  palmetto: ['Serenoa repens', 'Each fan sits on a long stalk edged with tiny teeth. Bunches of yellow fruit turn almost black as they ripen.', 'https://gardeningsolutions.ifas.ufl.edu/plants/trees-and-shrubs/palms-and-cycads/saw-palmetto/'],
  rosemary: ['Ceratiola ericoides', 'The short leaves look like needles. Small flowers hide between them. Only some bushes grow fruit.', irc + 'Ceraeric'],
  wiregrass: ['Aristida spp.', 'After a growing-season fire, tall stems can carry seeds. Look for three fine bristles on each seed.', irc + 'Arisstri'],
  thicket: ['Scrub oaks • Quercus spp.', 'A thicket is a tangle of shrubs. Here, so many oak branches overlap that very little sunlight reaches the sand.', fnps + 'quercus-myrtifolia'],
  cogon: ['Imperata cylindrica', 'Look for a pale stripe a little to one side of the blade. The white heads scatter fluffy seeds on the wind.', ifas + 'imperata-cylindrica/'],
  natal: ['Melinis repens', 'Follow the little side branches on each stem. The pink tufts fade to silvery gray before the seeds float away.', ifas + 'melinis-repens/'],
  pepper: ['Schinus terebinthifolia', 'Find the bunches of tiny white flowers. Watch the green fruit turn bright red among the shiny leaves.', ifas + 'schinus-terebinthifolia/'],
  airpotato: ['Dioscorea bulbifera', 'Look where a heart-shaped leaf meets the vine. A little potato called a bulbil can fall from there and grow a new vine.', ifas + 'dioscorea-bulbifera/'],
};
const pages = [
  {
    title: 'Up in the branches', subtitle: 'Which tree shows you its bare twigs in winter?',
    kinds: ['oak', 'myrtle', 'hickory', 'pine'], icon: 'jay-portrait.webp',
    activity: 'Try the acorn challenge',
    prompt: 'Open Scrub oak in the field guide. Switch between the two oaks in summer. Which one is still growing last year’s acorns? Look for sand pine on the habitat edge page.',
  },
  {
    title: 'Close to the sand', subtitle: 'Which plants keep their green leaves all winter?',
    kinds: ['palmetto', 'rosemary', 'wiregrass', 'thicket'], icon: 'robot-portrait.webp',
    activity: 'Visit a recovering patch',
    prompt: 'Look for new fans on a saw palmetto after a fire in the game. Follow the flower stalks to the fruit. Open the fire page in the field guide to see wiregrass up close.',
  },
  {
    title: 'Seeds on the move', subtitle: 'How do these four invaders spread across the scrub?',
    kinds: ['cogon', 'natal', 'pepper', 'airpotato'], icon: 'jay-portrait.webp',
    activity: 'Be a plant detective',
    prompt: 'Which seeds could catch a breeze? Which fruit might catch a bird’s eye? In a real preserve, stay on the trail and leave plants, berries and seeds where you find them.',
  },
];

const data = (type, bytes) => 'data:' + type + ';base64,' + bytes.toString('base64');
const image = name => data(name.endsWith('png') ? 'image/png' : 'image/webp', readFileSync('public/art/' + name));
const font = name => data('font/woff2', readFileSync('public/fonts/' + name + '-latin.woff2'));
const pictures = {};
for (const kind of Object.keys(notes)) {
  const { sheet, row } = plantFrame(kind, 0);
  const width = sheet.size;
  for (const phase of phases) {
    const frame = await sharp('public/art/' + sheet.key + '.webp')
      .extract({ left: phase * width, top: row * width, width, height: width })
      .flatten({ background: '#f5e9cd' }).jpeg({ quality: 94 }).toBuffer();
    pictures[kind + phase] = data('image/jpeg', frame);
  }
}
const season = day => ['Spring', 'Summer', 'Fall', 'Winter'][Math.floor((day - 1) / 7)];
function species(kind) {
  const { name, labels, starts } = cycles[kind];
  const [latin, clue, url] = notes[kind];
  return `<article class="row">
    <div class="note"><h2>${name}</h2><a href="${url}">${latin}</a><p>${clue}</p></div>
    ${phases.map(i => `<figure><img alt="${name}, ${labels[i]}" src="${pictures[kind + i]}">
      <figcaption><b>${labels[i]}</b><span>${season(starts[i])}</span></figcaption></figure>`).join('')}
  </article>`;
}
const html = `<!doctype html><html lang="en"><meta charset="UTF-8"><title>Scrub Bot • Florida scrub plant calendar</title>
<style>
@font-face{font-family:Fraunces;src:url(${font('fraunces')});font-weight:100 900}
@font-face{font-family:Nunito;src:url(${font('nunito')});font-weight:100 1000}
*{box-sizing:border-box}
body{margin:0;background:#fffaf0;color:#163f37;font:650 21px/1.3 Nunito}
main{padding:53px 58px;width:1224px;height:1584px;position:relative}
h1,h2,figure,p{margin:0}header{position:relative;padding-left:165px;height:182px}
header img{width:148px;height:150px;object-fit:contain;position:absolute;top:-2px;left:0}
.tag{font-size:19px;text-transform:uppercase;letter-spacing:2.8px;font-weight:1000;color:#137267}
.tag b{float:right;font-weight:1000;letter-spacing:1px}
h1{font:750 68px/1.23 Fraunces;letter-spacing:-2px}
header p{font-size:25px;margin-top:3px}
section{border-radius:25px;overflow:hidden;background:#f5e9cd}
.row{display:grid;grid-template-columns:304px repeat(4,1fr);align-items:center;height:249px}
.steps{height:61px;background:#174d45;color:#fff4ce;text-align:center;font-size:22px}
.steps b{font-weight:920}
.steps b:first-child{text-align:left;padding-left:20px}
.steps b:not(:first-child){border-left:1px solid #ffffff55}
.note{padding:0 10px 0 21px}
.note h2{font:740 27px/1.1 Fraunces;letter-spacing:-.55px}
.note a{font-size:18.5px;font-style:italic;display:inline-block;text-decoration-color:#598979;color:#12675a;text-underline-offset:3px;margin:6px 0 12px}
.note p{font-size:20.2px;line-height:1.23}
figure{height:100%;text-align:center;border-left:1.5px dashed #dcc9a7}
figure img{width:184px;height:184px;display:block;margin:3px auto 0}
figcaption{display:flex;flex-direction:column;font-size:20.5px;line-height:1.19}
figcaption b{font-weight:950}
figcaption span{font-size:18px;color:#506443}
article+article{border-top:2px dashed #d3c09c}
footer{position:absolute;left:59px;right:59px;bottom:50px}
.task{display:flex;align-items:center;gap:22px}
.task h2{font:710 30px/1.3 Fraunces}
.task p{max-width:973px;font-size:22px}
.task img{width:97px;object-fit:contain;transform:rotate(-12deg)}
.credits{margin-top:19px;padding-top:14px;border-top:2px solid #e7daba;display:flex;justify-content:space-between;align-items:center;font-weight:690;color:#426358;font-size:17.5px}
.credits a{color:#106456;font-size:21px;font-weight:930;text-underline-offset:3px}
@page{size:8.5in 11in;margin:0}
@media print{main{zoom:.6666;break-after:page;-webkit-print-color-adjust:exact}main:last-child{break-after:auto}}
</style><body>${pages.map((p,i)=>`<main>
<header><img alt="" src="${image(p.icon)}"><div class="tag">Scrub Bot &nbsp;·&nbsp; Florida scrub plant calendar <b>${i+1} / 3</b></div>
<h1>${p.title}</h1><p>${p.subtitle}</p></header>
<section><div class="row steps"><b>What to look for</b><b>Stage 1</b><b>Stage 2</b><b>Stage 3</b><b>Stage 4</b></div>
${p.kinds.map(species).join('')}</section>
<footer><div class="task"><img alt="" src="${image('decor_butterfly.png')}"><div><h2>${p.activity}</h2><p>${p.prompt}</p></div></div>
<div class="credits"><span>Seasons show when each stage starts in the game. Real timing and plant sizes vary.<br>Tap an underlined plant name for its botanical reference.</span><a href="https://anastasiasalter.net/ScrubExplorationGame/">Play Scrub Bot →</a></div></footer>
</main>`).join('')}</body></html>`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1224, height: 1584 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: 'public/Scrub-Bot-Plant-Calendar.pdf', printBackground: true, preferCSSPageSize: true, tagged: true });
} finally {
  await browser.close();
}
