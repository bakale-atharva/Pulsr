const BARS = [
  { x: 0, h: 20, w: 2 },
  { x: 3.5, h: 11.5, w: 1 },
  { x: 6, h: 12, w: 2 },
  { x: 9, h: 12, w: 2 },
  { x: 12, h: 11.5, w: 2 },
  { x: 15.5, h: 10, w: 1 },
  { x: 18, h: 7.5, w: 2 },
];

export function Mark({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      className={className ? `shrink-0 ${className}` : "shrink-0"}
      fill="currentColor"
    >
      {BARS.map((bar) => (
        <rect key={bar.x} x={bar.x} y={0} width={bar.w} height={bar.h} />
      ))}
    </svg>
  );
}
