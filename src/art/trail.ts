/** Original inked lettering and trail furniture. The silhouettes and glints are
 * drawn in letter coordinates so they stay crisp at any display density. */
const alphabet = {
  S: 'M97 16Q106 23 99 34L88 49Q82 56 74 49C60 36 41 37 43 46C45 55 102 54 101 93C100 136 46 151 7 125Q-3 118 3 108L16 89Q20 84 27 89C47 105 63 102 61 94C59 85 4 86 5 47C5 9 58 -10 97 16Z',
  C: 'M103 24Q107 30 99 37L83 53Q77 57 72 51C54 30 37 46 40 73C43 95 60 102 76 82Q81 76 88 83L103 100Q109 106 101 115C79 145 7 145 1 76C-4 14 59 -20 103 24Z',
  R: 'M8 13Q8 6 16 5C67 -7 108 9 101 53Q99 72 79 83L107 114Q114 123 104 127L73 137Q65 139 60 128L44 94L46 126Q47 134 37 134L11 132Q2 131 3 122ZM44 35L44 64C70 65 73 31 44 35Z',
  U: 'M7 12Q7 3 17 4L43 7Q50 9 48 18C42 70 39 94 56 95C72 95 69 60 65 16Q64 7 73 6L99 3Q109 2 108 12L108 76C106 156 -1 155 3 75Z',
  B: 'M7 12Q7 5 16 4C84 -10 123 26 88 64C129 90 108 147 13 133Q3 132 4 121ZM46 34L45 56C68 57 69 30 46 34ZM45 79L45 105C73 108 75 77 45 79Z',
  O: 'M6 66C7 -20 128 -14 126 71C124 162 0 157 6 66ZM47 69C47 115 86 110 85 67C83 24 47 26 47 69Z',
  T: 'M3 14Q3 6 11 6L110 2Q117 2 117 10L113 39Q113 46 104 45L80 44L86 127Q87 135 79 135L41 137Q34 137 34 129L36 44L11 48Q3 48 3 40Z',
};

const glints = {
  S: 'M22 45Q23 24 50 19M64 19L71 21M31 69L47 75',
  C: 'M17 67Q17 36 41 25M53 20L60 19',
  R: 'M22 55L23 22L41 18M54 18L63 19',
  U: 'M19 64L21 22M18 77L19 84M81 35L81 21',
  B: 'M21 56L22 22L42 18M54 18L62 19',
  O: 'M22 62Q24 34 46 23M58 19L66 18',
  T: 'M17 32L18 20L63 17M78 16L87 16',
};

type Letter = [keyof typeof alphabet, number, number, number, number?];

function word(letters: Letter[], fill: string, shadow: string) {
  const draw = (front: boolean) => letters.map(([key, x, y, angle, scale = 1]) => `
    <g transform="translate(${x} ${y}) rotate(${angle} 53 67) scale(${scale})">
      <path d="${alphabet[key]}" fill="${front ? fill : shadow}" fill-rule="evenodd"
        stroke="#122f32" stroke-width="${front ? 10 : 18}" paint-order="stroke"/>
      ${front ? `<path d="${glints[key]}" fill="none" stroke="#fffbd2" stroke-width="6" opacity=".82"/>` : ''}
    </g>`).join('');
  return `<g transform="translate(1 11)">${draw(false)}</g>${draw(true)}`;
}

function leaves(x: number, y: number, angle: number, scale: number) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" stroke="#153531" stroke-width="7">
    <path fill="#539b34" d="M0 0Q-46 9 -72 -45Q-14 -57 0 0Z"/>
    <path fill="#bedd45" d="M-3 -4Q-56 -12 -43 -85Q6 -56 -3 -4Z"/>
    <path fill="#78b832" d="M-2 -7Q-7 -62 52 -69Q55 -15 -2 -7Z"/>
    <path d="M0 0Q-20 -27 -25 -51M-1 -9L30 -48M-3 -3L-47 -30" fill="none" stroke="#336536" stroke-width="4"/>
    <path d="M-33 -65L-28 -60M-24 -55L-18 -48M22 -45L30 -52" fill="none" stroke="#f0fa83" stroke-width="5"/>
  </g>`;
}

function bidens(x: number, y: number, size: number) {
  return `<g transform="translate(${x} ${y}) scale(${size}) rotate(13)" stroke="#173734" stroke-width="5">
    ${[0, 72, 144, 216, 288].map(r => `<path transform="rotate(${r})" d="M0 -5Q-31 -38 -6 -38L0 -36L6 -39Q31 -37 0 -5" fill="#fffbea"/>`).join('')}
    <circle r="15" fill="#ef8c21"/><circle r="10" cx="-2" cy="-2" fill="#ffda45" stroke="none"/>
    <path d="M-5 -4h2M4 2v1" stroke="#cb5b20" stroke-width="4"/>
  </g>`;
}


/** A receding park trail, fan palms and a pair of jays at sunrise. The mark
 * repeats on the entry sign and the robot's field instruments. */
export const preserveMark = `<g stroke="none">
  <circle cy="-5" r="54" fill="#ffad38"/>
  <path fill="#ffda61" d="M-53 -13A54 54 0 0 1 53 -13Z"/>
  <path d="M-115 -12H-23M42 -17H90M-53 -1H84" stroke="#fff2ab" stroke-width="5"/>
  <path d="M-141 29Q-99 -20 -60 7Q-45 -7 -14 9Q3 -1 26 9Q70 -21 105 18L143 19V60H-141Z" fill="#6f9f54"/>
  <path d="M-133 31Q-79 7 -53 20Q-11 6 40 21Q73 -3 121 26L131 60H-140Z" fill="#2a7560"/>
  <path d="M-10 10Q34 12 10 21Q-7 28 52 38L-19 39Q-25 26 2 20Q26 14 -10 10" fill="#ffeead"/>
  ${[-1,1].map(s => `<g transform="scale(${s} 1) translate(75 30)" fill="#103e39">
    ${Array.from({length:11},(_,j)=>`<path transform="rotate(${j*16-84})" d="M0 5Q-14 -26 1 ${-57-(j%3)*7}Q13 -27 0 5"/>`).join('')}
    <path d="M-30 -14Q-18 -54 27 -76L-20 -16M5 -12Q33 -54 64 -49L9 -6M18 1Q50 -18 68 -8L25 13"/>
  </g>`).join('')}
  <path fill="none" d="M-28 -39Q-18 -42 -11 -33Q-6 -45 6 -44M8 -24Q16 -25 20 -18Q25 -26 32 -26" stroke="#124540" stroke-width="4"/>
</g>`;

function rivet(x: number, y: number, a: number) {
  return `<g transform="translate(${x} ${y}) rotate(${a})" stroke="#0d3333" stroke-width="3">
    <circle r="8.5" fill="#92b6a0"/><path d="M-7 -2A7 7 0 0 1 7 -2" fill="#fff2cd" stroke="none"/>
    <path d="M-4 0H4"/>
  </g>`;
}
const badge = 'M22 156 Q22 131 48 126 L129 108 Q149 91 176 86 Q305 -42 444 86 Q472 92 491 108 L572 126 Q598 131 598 156 L585 339 Q584 368 564 378 L541 390 L541 427 Q541 445 521 447 L352 459 L310 480 L268 459 L99 447 Q79 445 79 427 L79 390 L56 378 Q36 368 35 339Z';
export const scrubLogo = `<svg class="scrub-logo" viewBox="0 0 620 500" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
  <defs>
    <linearGradient id="park-enamel" x2="0" y2="1">
      <stop stop-color="#267965"/><stop offset=".75" stop-color="#124b43"/><stop offset="1" stop-color="#103c39"/>
    </linearGradient>
    <linearGradient id="sprout-paint" x2="0" y2="1">
      <stop stop-color="#fffff3"/><stop offset=".48" stop-color="#fff9db"/><stop offset="1" stop-color="#ffdd8b"/>
    </linearGradient>
    <linearGradient id="sun-paint" x2="0" y2="1">
      <stop stop-color="#fff198"/><stop offset=".44" stop-color="#ffcb35"/><stop offset=".75" stop-color="#ffaa1a"/><stop offset="1" stop-color="#ff791c"/>
    </linearGradient>
  </defs>
  <path d="${badge}" transform="translate(0 9)" stroke="#082c2d" stroke-width="16" fill="#124441"/>
  <path d="${badge}" stroke="#0a3234" stroke-width="22" fill="none"/>
  <path d="${badge}" stroke="#ffbe52" stroke-width="10" fill="url(#park-enamel)"/>
  <path d="${badge}" transform="translate(13 12) scale(.958 .949)" stroke="#ffe194" stroke-width="3.7" fill="none"/>
  <g class="sprout" transform="translate(310 101)">${preserveMark}</g>
  <path d="M48 218Q177 144 317 170T568 217V324L310 452L51 325Z" fill="#103c39"/>
  <g transform="translate(17 60) scale(1.04 .956)">
    ${leaves(96, 220, -46, 1.1)}
    ${leaves(451, 214, 71, 1.17)}
    ${word([['S', 22, 67, -13, 1.06], ['C', 124, 49, -8, .98], ['R', 219, 37, -1], ['U', 316, 41, 4], ['B', 417, 62, 13, 1.04]], 'url(#sprout-paint)', '#c78035')}
    ${word([['B', 90, 178, -8, 1.14], ['O', 203, 169, 2, 1.19], ['T', 338, 178, 7, 1.1]], 'url(#sun-paint)', '#c24916')}
    ${bidens(74, 248, .74)}${bidens(50, 284, .43)}
    ${bidens(481, 264, .83)}${bidens(510, 228, .48)}
    <g transform="translate(280 248) rotate(5)">
      ${[40, 136, 220, 318].map(a => `<g transform="rotate(${a}) translate(0 -54) scale(.7)">${rivet(0,0,24)}</g>`).join('')}
    </g>
  </g>
  <path d="M98 395Q310 382 522 395V432Q310 448 98 432Z" fill="#113d3a"/>
  ${rivet(115,415,-36)}${rivet(505,415,35)}
  <text x="310" y="425" text-anchor="middle" textLength="331" lengthAdjust="spacingAndGlyphs" font-family="Nunito,sans-serif" font-size="25" font-weight="1000" letter-spacing="1.7" fill="#fff2c1">FLORIDA SCRUB PRESERVE</text>
  <path fill="#fbb543" d="M300 451L310 463L320 451Z"/>
</svg>`;


function tool(body: string) {
  return `<svg aria-hidden="true" viewBox="0 0 80 80" fill="none" stroke="#182f30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
export const storyBook = tool(`
  <g transform="rotate(-11 40 40)">
    <path fill="#d55932" d="M17 6H65V69L57 74H19Q9 74 9 63V17Q9 9 17 6Z"/>
    <path fill="#fff1b3" d="M63 58Q56 63 63 69H18Q8 65 18 58Z"/>
    <path fill="#f47040" d="M19 6H65V58H19Q11 58 10 63V16Q10 6 19 6Z"/>
    <path fill="#ae3630" d="M21 6V58L11 61V16Q11 6 21 6Z" stroke-width="2"/>
    <path fill="#fff6cd" d="M36 19Q36 16 40 18L55 29Q59 32 55 35L39 45Q35 46 35 42Z"/>
    <path stroke="#ffe375" stroke-width="3" d="M29 12L58 12M12 22L18 21M12 45L18 44"/>
    <path fill="#259685" d="M29 64L28 77L35 73L40 76L40 64" stroke-width="2"/>
  </g>`);

export const horn = tool(`
  <path fill="#a95323" d="M20 45L23 70Q29 77 37 70L33 39Z"/>
  <path fill="#ffc239" d="M9 30L26 29Q39 26 51 9L59 69Q42 55 25 53H10Q3 50 5 40Z"/>
  <path fill="#e18f31" d="M26 49L26 32L38 29L45 53Z" stroke="none"/>
  <ellipse fill="#ffdb65" transform="rotate(-8 52 39)" cx="52" cy="39" rx="12" ry="31"/>
  <ellipse fill="#984223" transform="rotate(-8 53 39)" cx="53" cy="39" rx="6" ry="23" stroke-width="2"/>
  <path stroke="#fff4b7" d="M14 36L28 35M44 20L47 15" stroke-width="3"/>
  <path class="sound-waves" d="M64 21L69 12M69 35L77 33M69 49L76 54" stroke-width="5"/>
  <g class="sound-off"><path stroke-width="13" d="M13 65L66 12"/><path stroke="#ff7653" stroke-width="7" d="M13 65L66 12"/></g>`);

export const helpLeaf = tool(`
  <path fill="#528933" d="M8 71Q17 62 17 57C-2 18 35 8 73 7Q68 18 70 35Q70 43 61 48L66 48Q57 75 24 62L14 77Z"/>
  <path fill="#97cc36" d="M19 55Q2 17 67 11Q52 39 19 55Z" stroke="none"/>
  <path d="M22 35Q27 21 42 18" stroke="#eaff92" stroke-width="3"/>
  <path d="M31 32C32 18 58 17 55 31C53 41 41 34 41 44M40 54L40 55" stroke-width="12"/>
  <path d="M31 32C32 18 58 17 55 31C53 41 41 34 41 44M40 54L40 55" stroke="#fff4c2" stroke-width="6"/>
`);

export const pack = tool(`
  <path d="M30 14Q29 0 45 5Q51 6 50 15" stroke-width="6"/>
  <path fill="#bd6833" d="M16 27Q17 12 34 12H52Q69 13 67 30L70 61Q71 73 60 73L16 72Q8 72 9 59Z"/>
  <path fill="#e99642" d="M16 32L10 24Q9 10 35 11L54 12Q72 13 70 28L65 37Q43 48 16 32Z"/>
  <path fill="#ffe189" d="M33 28H48V46H33Z" stroke-width="3"/>
  <path fill="#fabc65" d="M21 49L58 48L59 65H20Z" stroke-width="3"/>
  <path stroke="#ffe4a4" d="M18 21Q28 15 46 18"/>
`);

export const notebook = tool(`
  <path fill="#3c9374" d="M12 13L67 7L72 67L20 73Q10 73 9 65L5 23Q4 15 12 13Z"/>
  <path fill="#fff4c9" d="M19 12L64 7L70 60L24 65L17 69L12 19Z"/>
  <path d="M8 26L20 24M10 42L22 40M12 57L23 55M43 26L55 24M45 42L57 40" stroke-width="5"/>
  <path stroke="#31a050" d="M26 25L30 30L36 19M28 42L33 46L38 36"/>
`);

export const guideBook = tool(`
  <path fill="#2e917e" d="M12 5L61 8Q69 8 68 16L66 71L16 69Q7 68 7 60Z"/>
  <path fill="#ffedb6" d="M64 58Q59 62 64 70L16 67Q6 62 16 56Z"/>
  <path fill="#439e78" d="M9 14Q9 5 16 5L68 8L65 58L17 56Q10 55 8 61Z"/>
  <path stroke="#c5df97" stroke-width="3" d="M16 12V49"/>
  <path fill="#d5e354" d="M30 41Q22 23 56 16Q60 44 30 41L25 47Z"/>
  <path stroke-width="3" d="M30 41L47 26"/>
  <path fill="#eb6742" stroke-width="2" d="M44 62L44 76L51 72L56 76L56 63"/>
`);


export const pause = tool(`
  <circle fill="#9a4926" cx="40" cy="43" r="33"/>
  <circle fill="#ffc14b" cx="40" cy="37" r="33"/>
  <path d="M16 29Q20 17 33 13" stroke="#fff3b5" stroke-width="5"/>
  <g fill="#234938" stroke-width="3">
    <rect x="24" y="20" width="11" height="35" rx="3"/>
    <rect x="45" y="20" width="11" height="35" rx="3"/>
  </g>`);


export const eye = tool(`
  <path d="M6 42Q39 -9 74 42Q39 90 6 42Z" fill="#fff3cd"/>
  <circle cx="40" cy="41" r="18" fill="#39c19f"/>
  <circle cx="40" cy="41" r="10" fill="#1f3b38"/>
  <circle cx="46" cy="35" r="6" fill="#fff" stroke="none"/>`);
