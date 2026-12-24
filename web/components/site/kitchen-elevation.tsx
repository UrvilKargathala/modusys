const MM = 0.25;
const FLOOR = 560;
const LEFT = 20;

const TALL = { width: 600, height: 2100 };
const BASE_UNITS = [
  { width: 450, kind: "drawers" },
  { width: 900, kind: "doors" },
  { width: 600, kind: "oven" },
  { width: 900, kind: "drawers" },
  { width: 450, kind: "door" },
] as const;
const WALL_UNITS = [
  { width: 450, tone: "fill-primary-200" },
  { width: 900, tone: "fill-primary-200" },
  { width: 600, tone: "" },
  { width: 900, tone: "fill-primary-200" },
  { width: 450, tone: "fill-sand" },
] as const;

const BASE_TOP = FLOOR - 870 * MM;
const PLINTH = 100 * MM;
const WALL_TOP = FLOOR - TALL.height * MM;
const WALL_HEIGHT = 700 * MM;

function withPositions<T extends { width: number }>(units: readonly T[], start: number) {
  return units.map((unit, i) => ({
    ...unit,
    x: start + units.slice(0, i).reduce((sum, u) => sum + u.width * MM, 0),
    w: unit.width * MM,
  }));
}

export function KitchenElevation({ className }: { className?: string }) {
  const start = LEFT + TALL.width * MM;
  const base = withPositions(BASE_UNITS, start);
  const wall = withPositions(WALL_UNITS, start);
  const bottom = FLOOR - PLINTH;
  const bodyHeight = bottom - BASE_TOP - 10;
  const dims = [{ width: TALL.width, x: LEFT, w: TALL.width * MM }, ...base];
  const right = start + BASE_UNITS.reduce((sum, u) => sum + u.width * MM, 0);

  return (
    <svg
      viewBox="0 0 1040 630"
      className={className}
      role="img"
      aria-label="Front elevation of a modular kitchen, with the width of each unit marked in millimetres"
    >
      <g className="stroke-white" strokeWidth="3">
        <rect x={LEFT} y={WALL_TOP} width={TALL.width * MM} height={330} className="fill-primary-900" />
        <rect x={LEFT} y={WALL_TOP + 330} width={TALL.width * MM} height={bottom - WALL_TOP - 330} className="fill-primary-900" />

        {wall.map((u) =>
          u.tone ? (
            <g key={u.x}>
              {(u.width === 900 ? [0, 0.5] : [0]).map((offset) => (
                <rect
                  key={offset}
                  x={u.x + u.w * offset}
                  y={WALL_TOP}
                  width={u.width === 900 ? u.w / 2 : u.w}
                  height={WALL_HEIGHT}
                  className={u.tone}
                />
              ))}
            </g>
          ) : (
            <g key={u.x} className="fill-slate">
              <rect x={u.x + 45} y={WALL_TOP} width={u.w - 90} height={105} />
              <path d={`M${u.x + 45} ${WALL_TOP + 105} H${u.x + u.w - 45} L${u.x + u.w - 6} ${WALL_TOP + 160} H${u.x + 6} Z`} />
            </g>
          ),
        )}

        {base.map((u) => {
          const y = BASE_TOP + 10;
          if (u.kind === "drawers") {
            return [0.24, 0.38, 0.38].map((share, i, all) => (
              <rect
                key={`${u.x}-${i}`}
                x={u.x}
                y={y + bodyHeight * all.slice(0, i).reduce((a, b) => a + b, 0)}
                width={u.w}
                height={bodyHeight * share}
                className="fill-primary-900"
              />
            ));
          }
          if (u.kind === "doors") {
            return [0, 0.5].map((offset) => (
              <rect key={`${u.x}-${offset}`} x={u.x + u.w * offset} y={y} width={u.w / 2} height={bodyHeight} className="fill-primary-900" />
            ));
          }
          if (u.kind === "oven") {
            return (
              <g key={u.x}>
                <rect x={u.x} y={y} width={u.w} height={bodyHeight} className="fill-slate" />
                <rect x={u.x + 20} y={y + 48} width={u.w - 40} height={bodyHeight - 72} className="fill-ice-200" stroke="none" />
                <path d={`M${u.x + 20} ${y + 32} H${u.x + u.w - 20}`} strokeWidth="5" />
              </g>
            );
          }
          return <rect key={u.x} x={u.x} y={y} width={u.w} height={bodyHeight} className="fill-primary-900" />;
        })}
      </g>

      <g className="stroke-white" strokeWidth="4" strokeLinecap="round">
        <path d={`M${LEFT + TALL.width * MM - 16} ${WALL_TOP + 240} v60`} />
        <path d={`M${LEFT + TALL.width * MM - 16} ${WALL_TOP + 350} v50`} />
        <path d={`M${base[1].x + base[1].w / 2 - 14} ${BASE_TOP + 34} v44`} />
        <path d={`M${base[1].x + base[1].w / 2 + 14} ${BASE_TOP + 34} v44`} />
        <path d={`M${base[4].x + 16} ${BASE_TOP + 34} v44`} />
        {[base[0], base[3]].map((u) =>
          [0, 0.24, 0.62].map((share) => (
            <path key={`${u.x}-${share}`} d={`M${u.x + u.w / 2 - 22} ${BASE_TOP + 28 + bodyHeight * share} h44`} />
          )),
        )}
      </g>

      <path
        d={`M${base[1].x + base[1].w / 2} ${BASE_TOP} v-52 q0 -26 26 -26 q26 0 26 26 v8`}
        className="fill-none stroke-slate"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <rect x={start} y={BASE_TOP} width={right - start} height="10" className="fill-taupe" />
      <rect x={LEFT} y={bottom} width={right - LEFT} height={PLINTH} className="fill-slate" />
      <path d={`M0 ${FLOOR} H1040`} className="stroke-grey-400" strokeWidth="2" />

      <g className="stroke-grey-500" strokeWidth="1.5">
        <path d={`M${LEFT} 584 H${right}`} />
        {[...dims.map((d) => d.x), right].map((x) => (
          <path key={x} d={`M${x} 576 v16`} />
        ))}
      </g>
      <g className="fill-grey-600 font-number" fontSize="19" textAnchor="middle">
        {dims.map((d) => (
          <text key={d.x} x={d.x + d.w / 2} y="614">
            {d.width}
          </text>
        ))}
      </g>
    </svg>
  );
}
