type Shape = {
  kind: "circle" | "blob" | "triangle" | "star" | "pill" | "plus";
  className: string; // positioning + size + color
  rotate?: number;
};

const DEFAULT_SHAPES: Shape[] = [
  { kind: "blob",     className: "left-[-3rem] top-6 size-40 text-brand-yellow", rotate: -12 },
  { kind: "triangle", className: "left-12 top-44 size-24 text-brand-green",       rotate: 18 },
  { kind: "circle",   className: "left-4 bottom-12 size-28 text-brand-orange" },
  { kind: "pill",     className: "right-8 top-4 size-32 text-brand-sky",          rotate: 30 },
  { kind: "star",     className: "right-[-2rem] top-40 size-28 text-brand-pink",  rotate: -8 },
  { kind: "plus",     className: "right-16 bottom-16 size-24 text-brand-violet", rotate: 12 },
];

function ShapeSvg({ kind }: { kind: Shape["kind"] }) {
  switch (kind) {
    case "circle":
      return (
        <svg viewBox="0 0 100 100" className="size-full" fill="currentColor" aria-hidden>
          <circle cx="50" cy="50" r="48" />
        </svg>
      );
    case "blob":
      return (
        <svg viewBox="0 0 200 200" className="size-full" fill="currentColor" aria-hidden>
          <path d="M44.7,-66.3C56.6,-58.7,64.3,-44.2,69.6,-29.4C74.9,-14.6,77.8,0.4,74.7,14.4C71.6,28.4,62.6,41.4,50.9,51.4C39.2,61.4,24.8,68.5,8.9,71.6C-7,74.7,-24.5,74,-39.5,66.8C-54.5,59.6,-67,45.9,-71.3,30.2C-75.7,14.5,-72,-3.2,-65.6,-19.1C-59.3,-35,-50.4,-49.1,-38.3,-57.5C-26.2,-65.9,-13.1,-68.6,1.9,-71.4C16.9,-74.2,33.8,-77.1,44.7,-66.3Z" transform="translate(100 100)" />
        </svg>
      );
    case "triangle":
      return (
        <svg viewBox="0 0 100 100" className="size-full" fill="currentColor" aria-hidden>
          <path d="M50 8 L92 84 L8 84 Z" />
        </svg>
      );
    case "star":
      return (
        <svg viewBox="0 0 100 100" className="size-full" fill="currentColor" aria-hidden>
          <path d="M50 6 L61 38 L94 38 L67 58 L77 90 L50 70 L23 90 L33 58 L6 38 L39 38 Z" />
        </svg>
      );
    case "pill":
      return (
        <svg viewBox="0 0 200 100" className="size-full" fill="currentColor" aria-hidden>
          <rect x="2" y="2" width="196" height="96" rx="48" />
        </svg>
      );
    case "plus":
      return (
        <svg viewBox="0 0 100 100" className="size-full" fill="currentColor" aria-hidden>
          <path d="M40 8 H60 V40 H92 V60 H60 V92 H40 V60 H8 V40 H40 Z" />
        </svg>
      );
  }
}

export function DecorativeShapes({
  shapes = DEFAULT_SHAPES,
  className = "",
}: {
  shapes?: Shape[];
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {shapes.map((s, i) => (
        <div
          key={i}
          className={`absolute ${s.className}`}
          style={s.rotate ? { transform: `rotate(${s.rotate}deg)` } : undefined}
        >
          <ShapeSvg kind={s.kind} />
        </div>
      ))}
    </div>
  );
}
