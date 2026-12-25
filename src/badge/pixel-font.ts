import { fillBox } from './pixel-art';

/** One letter of a font. */
export interface Glyph {
  /** How many rows down the letter starts. */
  top: number;
  width: number;
  rows: string[];
}

/** A set of letters, each drawn with a few pixels. */
export interface PixelFont {
  spaceWidth: number;
  glyphs: Map<string, Glyph>;
}

/** What to write, and where. */
export interface TextOptions {
  font: PixelFont;
  text: string;
  /** The left edge of the text, or its middle when it is centered. */
  x: number;
  y: number;
  color: string;
  letterGap?: number;
  isCentered?: boolean;
}

/** Everyday text. Capitals are 7 pixels tall, and small letters 5. */
export const TEXT_FONT: PixelFont = createFont(3, `
+ 1 ..#../..#../#####/..#../..#..
A 0 .##./#..#/#..#/####/#..#/#..#/#..#
B 0 ###./#..#/#..#/###./#..#/#..#/###.
C 0 .##./#..#/#.../#.../#.../#..#/.##.
D 0 ###./#..#/#..#/#..#/#..#/#..#/###.
E 0 ####/#.../#.../###./#.../#.../####
F 0 ####/#.../#.../###./#.../#.../#...
G 0 .##./#..#/#.../#.##/#..#/#..#/.###
H 0 #..#/#..#/#..#/####/#..#/#..#/#..#
I 0 ###/.#./.#./.#./.#./.#./###
J 0 ..##/...#/...#/...#/...#/#..#/.##.
K 0 #..#/#..#/#.#./##../#.#./#..#/#..#
L 0 #.../#.../#.../#.../#.../#.../####
M 0 #...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#
N 0 #...#/##..#/##..#/#.#.#/#..##/#..##/#...#
O 0 .##./#..#/#..#/#..#/#..#/#..#/.##.
P 0 ###./#..#/#..#/###./#.../#.../#...
Q 0 .##./#..#/#..#/#..#/#..#/#.##/.###
R 0 ###./#..#/#..#/###./#.#./#..#/#..#
S 0 .###/#.../#.../.##./...#/...#/###.
T 0 #####/..#../..#../..#../..#../..#../..#..
U 0 #..#/#..#/#..#/#..#/#..#/#..#/.##.
V 0 #...#/#...#/#...#/#...#/.#.#./.#.#./..#..
W 0 #...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#
X 0 #...#/#...#/.#.#./..#../.#.#./#...#/#...#
Y 0 #...#/#...#/.#.#./..#../..#../..#../..#..
Z 0 ####/...#/..#./.#../.#../#.../####
a 2 .##./...#/.###/#..#/.###
b 0 #.../#.../###./#..#/#..#/#..#/###.
c 2 .##/#../#../#../.##
d 0 ...#/...#/.###/#..#/#..#/#..#/.###
e 2 .##./#..#/####/#.../.###
f 0 .##/#../###/#../#../#../#..
g 2 .###/#..#/#..#/.###/...#/###.
h 0 #.../#.../###./#..#/#..#/#..#/#..#
i 0 #/./#/#/#/#/#
j 0 .#/../.#/.#/.#/.#/.#/#.
k 0 #.../#.../#..#/#.#./##../#.#./#..#
l 0 #/#/#/#/#/#/#
m 2 ####./#.#.#/#.#.#/#.#.#/#.#.#
n 2 ###./#..#/#..#/#..#/#..#
o 2 .##./#..#/#..#/#..#/.##.
p 2 ###./#..#/#..#/###./#.../#...
q 2 .###/#..#/#..#/.###/...#/...#
r 2 #.#/##./#../#../#..
s 2 .###/#.../.##./...#/###.
t 0 .#./.#./###/.#./.#./.#./..#
u 2 #..#/#..#/#..#/#..#/.###
v 2 #...#/#...#/.#.#./.#.#./..#..
w 2 #...#/#...#/#.#.#/#.#.#/.#.#.
x 2 #..#/#..#/.##./#..#/#..#
y 2 #..#/#..#/#..#/.###/...#/###.
z 2 ####/..#./.#../#.../####
0 0 .##./#..#/#..#/#..#/#..#/#..#/.##.
1 0 .#/##/.#/.#/.#/.#/.#
2 0 .##./#..#/...#/..#./.#../#.../####
3 0 ###./...#/...#/.##./...#/...#/###.
4 0 #..#/#..#/#..#/####/...#/...#/...#
6 0 .##./#.../#.../###./#..#/#..#/.##.
. 6 #
, 6 .#/#.
- 4 ##
/ 0 ..#/..#/.#./.#./.#./#../#..
: 3 #/./#
`);

/** Small print. Capitals are 6 pixels tall, and small letters 4. */
export const SMALL_FONT: PixelFont = createFont(2, `
A 0 .#./#.#/#.#/###/#.#/#.#
B 0 ##./#.#/##./#.#/#.#/##.
C 0 .##/#../#../#../#../.##
D 0 ##./#.#/#.#/#.#/#.#/##.
E 0 ###/#../##./#../#../###
F 0 ###/#../##./#../#../#..
G 0 .###/#.../#.../#.##/#..#/.###
H 0 #.#/#.#/###/#.#/#.#/#.#
I 0 #/#/#/#/#/#
L 0 #../#../#../#../#../###
M 0 #...#/##.##/#.#.#/#.#.#/#...#/#...#
N 0 #..#/##.#/##.#/#.##/#.##/#..#
P 0 ##./#.#/#.#/##./#../#..
Q 0 .##./#..#/#..#/#..#/#.#./.#.#
R 0 ##./#.#/#.#/##./#.#/#.#
S 0 .##/#../.#./..#/..#/##.
T 0 ###/.#./.#./.#./.#./.#.
V 0 #...#/#...#/.#.#./.#.#./.#.#./..#..
W 0 #...#/#...#/#.#.#/#.#.#/##.##/#...#
a 2 .##/#.#/#.#/.##
b 0 #../#../##./#.#/#.#/##.
c 2 .##/#../#../.##
d 0 ..#/..#/.##/#.#/#.#/.##
e 2 .#./#.#/##./.##
f 0 .#/#./##/#./#./#.
g 2 .##/#.#/.##/..#/##.
h 0 #../#../##./#.#/#.#/#.#
i 0 #/./#/#/#/#
k 0 #../#../#.#/##./#.#/#.#
l 0 #/#/#/#/#/#
m 2 ####./#.#.#/#.#.#/#.#.#
n 2 ##./#.#/#.#/#.#
o 2 .#./#.#/#.#/.#.
p 2 ##./#.#/#.#/##./#..
r 2 .#/#./#./#.
s 2 .##/##./..#/##.
t 0 .#./.#./###/.#./.#./..#
u 2 #.#/#.#/#.#/.##
v 2 #.#/#.#/#.#/.#.
w 2 #.#.#/#.#.#/#.#.#/.#.#.
x 2 #.#/.#./.#./#.#
y 2 #.#/#.#/.##/..#/##.
z 2 ###/.#./#../###
0 0 .#./#.#/#.#/#.#/#.#/.#.
1 0 .#/##/.#/.#/.#/.#
2 0 ##./..#/..#/.#./#../###
3 0 ##./..#/.#./..#/..#/##.
. 5 #
, 5 .#/#.
- 3 ##
/ 0 ..#/..#/.#./.#./#../#..
`);

/** Big letters with thick strokes, 10 pixels tall. It only has the letters that the card needs. */
export const BIG_FONT: PixelFont = createFont(5, `
S 0 .#####./##...##/##...../###..../.#####./....###/.....##/.....##/##...##/.#####.
L 0 ##..../##..../##..../##..../##..../##..../##..../##..../######/######
W 0 ##..##..##/##..##..##/##..##..##/##..##..##/
##..##..##/##..##..##/##..##..##/##..##..##/.########./..##..##..
I 0 ##/##/##/##/##/##/##/##/##/##
a 3 .####./....##/....##/.#####/##..##/##..##/.#####
c 3 .####./##..##/##..../##..../##..../##..##/.####.
h 0 ##..../##..../##..../#####./##..##/##..##/##..##/##..##/##..##/##..##
m 3 #########./##..##..##/##..##..##/##..##..##/##..##..##/##..##..##/##..##..##
o 3 .####./##..##/##..##/##..##/##..##/##..##/.####.
t 1 .##../.##../#####/.##../.##../.##../.##../.##../..###
`);

// Each line of the source has a letter, the row it starts on, and its rows of pixels.
// A line that ends with a slash goes on in the next one.
function createFont(spaceWidth: number, source: string): PixelFont {
  const glyphs = new Map<string, Glyph>();
  for (const line of source.replaceAll('/\n', '/').trim().split('\n')) {
    const [letter, top, pixels] = line.split(' ');
    const rows = pixels.split('/');
    glyphs.set(letter, { top: Number(top), width: rows[0].length, rows });
  }
  return { spaceWidth, glyphs };
}

function getGlyph(font: PixelFont, letter: string): Glyph {
  const glyph = font.glyphs.get(letter);
  if (!glyph) {
    throw new Error(`The badge font has no drawing for the letter "${letter}".`);
  }
  return glyph;
}

/** How many pixels wide a text is. */
export function measureText(font: PixelFont, text: string, letterGap: number): number {
  // Add up the letters and the gaps between them
  let width = 0;
  for (const letter of text) {
    width += (letter === ' ' ? font.spaceWidth : getGlyph(font, letter).width) + letterGap;
  }

  // There is no gap after the last letter
  return width - letterGap;
}

/** Writes one line of pixel text. */
export function drawText(context: CanvasRenderingContext2D, options: TextOptions): void {
  const { font, text, x, y, color, letterGap = 1, isCentered = false } = options;
  let letterX = isCentered ? Math.round(x - measureText(font, text, letterGap) / 2) : x;

  for (const letter of text) {
    // A space only moves the next letter along
    if (letter === ' ') {
      letterX += font.spaceWidth + letterGap;
      continue;
    }

    // Fill in the letter's pixels, row by row
    const glyph = getGlyph(font, letter);
    glyph.rows.forEach((row, rowIndex) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '#') {
          fillBox(context, letterX + i, y + glyph.top + rowIndex, 1, 1, color);
        }
      }
    });
    letterX += glyph.width + letterGap;
  }
}
