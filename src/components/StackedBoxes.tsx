import { cn } from "@/lib/utils";

const WIDTH = 52;
const SLOPE = 26;
const HEIGHT = 58;

/** Boxes of the drawing by their place on the floor and their level, from the back to the front. */
const boxes: { x: number; y: number; level: number; accent?: boolean }[] = [
  { x: 0, y: 0, level: 0 },
  { x: 0, y: 0, level: 1 },
  { x: 0, y: 0, level: 2 },
  { x: 1, y: 0, level: 0 },
  { x: 1, y: 0, level: 1, accent: true },
  { x: 0, y: 1, level: 0 },
  { x: 0, y: 1, level: 1 },
  { x: 2, y: 0, level: 0 },
  { x: 1, y: 1, level: 0 },
  { x: 0, y: 2, level: 0 },
  { x: 2, y: 1, level: 0, accent: true },
  { x: 1, y: 2, level: 0 },
];

/** A stack of boxes in the same projection as the box of the logo. It takes its line color from the text. */
export function StackedBoxes({ className }: { className?: string }) {
  return (
    <svg viewBox="-170 -128 340 330" fill="none" aria-hidden className={cn("w-full", className)}>
      {boxes.map(({ x, y, level, accent }) => {
        const left = (x - y) * WIDTH;
        const top = (x + y) * SLOPE - level * HEIGHT;
        const faces = [
          `M${left} ${top} l${WIDTH} ${SLOPE} l${-WIDTH} ${SLOPE} l${-WIDTH} ${-SLOPE} Z`,
          `M${left - WIDTH} ${top + SLOPE} l${WIDTH} ${SLOPE} v${HEIGHT} l${-WIDTH} ${-SLOPE} Z`,
          `M${left + WIDTH} ${top + SLOPE} l${-WIDTH} ${SLOPE} v${HEIGHT} l${WIDTH} ${-SLOPE} Z`,
        ];
        const fills = accent ? ["#FBBF24", "#EA580C", "#C2410C"] : ["var(--box)", "var(--box)", "var(--box)"];

        return faces.map((path, index) => (
          <path
            key={`${x}${y}${level}${index}`}
            d={path}
            fill={fills[index]}
            stroke={accent ? fills[index] : "currentColor"}
            strokeWidth={1.25}
            strokeLinejoin="round"
          />
        ));
      })}
    </svg>
  );
}
