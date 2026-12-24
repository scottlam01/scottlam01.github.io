import { CARD_HEIGHT, CARD_WIDTH } from './constants';
import { INK, PAPER_LINE, PURPLE, WHITE, WINE } from './colors';
import { drawBlankCard } from './card-shape';
import { createSurface, drawPicture, fillBox } from './pixel-art';
import { BIG_FONT, drawText, SMALL_FONT, TEXT_FONT } from './pixel-font';

const HEADER_HEIGHT = 11;

// The lines about him, and the rows of the square bullets in front of them.
// The last line belongs to the one above it, so it has no bullet.
const FACT_LINES = [
  { text: 'Full-stack developer', y: 34 },
  { text: 'Computer science', y: 43 },
  { text: 'graduate', y: 51 },
];
const BULLET_ROWS = [36, 45];

// The middle of the column next to the code
const SCAN_MIDDLE = 86;

// The code opens https://github.com/scottlam01. Each number is one row of 25 dots, as bits.
const QR_ROWS = [
  0x1fd747f, 0x104c941, 0x1745c5d, 0x1740f5d, 0x1749d5d, 0x1047c41, 0x1fd557f, 0x0015a00,
  0x1b4c741, 0x122b23e, 0x0656ea9, 0x1d0e66f, 0x07c9161, 0x18bae92, 0x1a7c3df, 0x100936d,
  0x15cbbf6, 0x0014916, 0x1fcb151, 0x104cb13, 0x17577f2, 0x175e3c3, 0x174709f, 0x105a2b7,
  0x1fd21c9,
];

// Scanners need an empty border of 4 dots around the code
const QR_BORDER = 4;
const QR_DOT_SIZE = 2;
const QR_LEFT = 6;
const QR_TOP = 62;

// A hand in a wine red sleeve that points at the code
const POINTING_HAND = [
  '......kkkkk...',
  '.....kwwwwwkkk',
  'kkkkkkwwwwwkpp',
  'kwwwwwwwwwwkpp',
  'kkkkkkwwwwwkpp',
  '....kwwwwwskpp',
  '....kkkwwwskpp',
  '....kwwwwsskkk',
  '.....kkkkkk...',
];
const HAND_COLORS = { k: INK, w: WHITE, s: PAPER_LINE, p: WINE };

/** Draws the back of the card: what he does, and a code that opens his GitHub page. */
export function createBackArt(): HTMLCanvasElement {
  const { canvas, context } = createSurface(CARD_WIDTH, CARD_HEIGHT);
  drawBlankCard(context, HEADER_HEIGHT);

  // What he is, as a short list
  drawText(context, { font: BIG_FONT, text: 'What I am', x: 8, y: 19, color: INK });
  for (const y of BULLET_ROWS) {
    fillBox(context, 8, y, 3, 3, PURPLE);
  }
  for (const { text, y } of FACT_LINES) {
    drawText(context, { font: SMALL_FONT, text, x: 14, y, color: INK });
  }

  // The code, with an invitation and a hand next to it
  drawQrCode(context);
  const scanText = { font: TEXT_FONT, x: SCAN_MIDDLE, color: PURPLE, isCentered: true };
  drawText(context, { ...scanText, text: 'Scan', y: 74 });
  drawText(context, { ...scanText, text: 'me', y: 84 });
  drawPicture(context, POINTING_HAND, 79, 97, HAND_COLORS);

  // The same address in words
  drawText(context, {
    font: SMALL_FONT,
    text: 'github.com/scottlam01',
    x: CARD_WIDTH / 2,
    y: 131,
    color: PURPLE,
    isCentered: true,
  });

  return canvas;
}

function drawQrCode(context: CanvasRenderingContext2D) {
  const dotCount = QR_ROWS.length;
  const size = (dotCount + QR_BORDER * 2) * QR_DOT_SIZE;

  // White paper with a soft line under it
  fillBox(context, QR_LEFT, QR_TOP + size, size, 1, PAPER_LINE);
  fillBox(context, QR_LEFT, QR_TOP, size, size, WHITE);

  // Fill in a dot for every bit that is on. The highest bit is the first dot of the row.
  QR_ROWS.forEach((bits, row) => {
    for (let column = 0; column < dotCount; column++) {
      const isDark = ((bits >> (dotCount - 1 - column)) & 1) === 1;
      if (isDark) {
        const x = QR_LEFT + (QR_BORDER + column) * QR_DOT_SIZE;
        const y = QR_TOP + (QR_BORDER + row) * QR_DOT_SIZE;
        fillBox(context, x, y, QR_DOT_SIZE, QR_DOT_SIZE, INK);
      }
    }
  });
}
