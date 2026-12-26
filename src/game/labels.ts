import type { Enemy } from './engine';

export interface LabelLine {
  text: string;
  start: number;
}

export function wrapLabelText(
  word: string,
  maxWidth: number,
  measure: (text: string) => number
): LabelLine[] {
  const lines: LabelLine[] = [];
  let start = 0;
  while (start < word.length) {
    let end = start;
    while (end < word.length && measure(word.slice(start, end + 1)) <= maxWidth)
      end++;
    end = Math.max(start + 1, end);
    if (end < word.length) {
      const space = word.lastIndexOf(' ', end - 1);
      if (space > start) end = space + 1;
    }
    lines.push({ text: word.slice(start, end), start });
    start = end;
  }
  return lines;
}

export function boxingLabelLayout(
  enemy: Pick<Enemy, 'word' | 'kind' | 'x' | 'y'>,
  queued: boolean,
  arenaWidth: number,
  measure: (text: string, fontSize: number) => number
) {
  const maxWidth = queued ? 124 : Math.min(480, arenaWidth - 40);
  // Do not pin every off-screen fighter's label to the right edge.
  if (
    queued &&
    (enemy.x < 20 + maxWidth / 2 || enemy.x > arenaWidth - 20 - maxWidth / 2)
  )
    return null;
  let fontSize = queued ? 14 : enemy.kind === 'boss' ? 16 : 20;
  const wrap = () =>
    wrapLabelText(enemy.word, maxWidth - 28, (text) => measure(text, fontSize));
  let lines = wrap();
  while (queued && lines.length > 3 && fontSize > 11) {
    fontSize -= 0.5;
    lines = wrap();
  }
  const lineHeight = Math.ceil(fontSize + 6);
  const width = Math.max(
    84,
    ...lines.map((line) => measure(line.text, fontSize) + 28)
  );
  const height = lines.length * lineHeight + 16;
  const left = Math.min(
    arenaWidth - width - 20,
    Math.max(20, enemy.x - width / 2)
  );
  // Separate the current opponent from the queue and keep queue labels above heads.
  const top = queued ? enemy.y - 127 - height : 72;
  return { lines, fontSize, lineHeight, width, height, left, top };
}

export type BoxingLabelLayout = NonNullable<
  ReturnType<typeof boxingLabelLayout>
>;

export function layoutBoxingLabels(
  enemies: readonly Pick<Enemy, 'id' | 'word' | 'kind' | 'x' | 'y'>[],
  arenaWidth: number,
  measure: (text: string, fontSize: number) => number
) {
  const layouts = new Map<number, BoxingLabelLayout>();
  let previousCenter = -Infinity;
  for (const [rank, enemy] of [...enemies]
    .sort((a, b) => a.x - b.x)
    .entries()) {
    const center = rank ? Math.max(enemy.x, previousCenter + 145) : enemy.x;
    const layout = boxingLabelLayout(
      { ...enemy, x: center },
      rank > 0,
      arenaWidth,
      measure
    );
    if (!layout) continue;
    layouts.set(enemy.id, layout);
    if (rank) previousCenter = center;
  }
  return layouts;
}
