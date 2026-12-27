import s from "./Together.module.css";

// Measured on the drawing: the arcs of her voice and the bars on the phone were lifted out of it, and are
// drawn here again in the same places, so that they can move.
const arcs = [
  "M702.9 454.8Q721.7 436.9 744.3 452.5",
  "M699.9 424.1Q733.4 414.6 754.9 443.2",
  "M715.7 396.4Q750.7 400.6 766.1 433.9",
];
/** Each bar: middle across, middle down, how far it is turned, how long it is. The two dots are the shortest. */
const bars: [number, number, number, number][] = [
  [765, 510.8, 90, 0.1],
  [771.7, 508.5, 67.9, 6.5],
  [778.6, 505.6, 67.5, 13.8],
  [786.5, 504.5, 69, 24.4],
  [794.5, 502.1, 68.8, 38.4],
  [802.8, 500.2, 68.9, 23.5],
  [810.4, 498.6, 69, 12.4],
  [817.4, 496.9, 66.9, 5.5],
  [823.5, 494.5, 0, 0.1],
];

/** Fireflies of the evening: across, down, size, and when each one starts. */
const flies = [
  [95, 250, 6, 0],
  [265, 640, 4.5, -2.2],
  [420, 120, 4, -4.1],
  [1240, 330, 6, -1.3],
  [1330, 640, 4.5, -3.4],
  [1090, 150, 4, -5.2],
  [70, 760, 5, -2.9],
  [1270, 880, 4, -0.7],
];

/** Mother and son at home: she asks Marga aloud about the paper that he holds. */
export function Together() {
  return (
    <div className={s.scene}>
      {/* One drawing for the day and one for the evening. Only the one on show is downloaded. */}
      {["", "-night"].map((time) => (
        <picture key={time} className={time ? s.night : s.day}>
          <source type="image/avif" srcSet={`/art/slip-home${time}.avif`} />
          <img src={`/art/slip-home${time}.webp`} alt="" width={1100} height={880} decoding="async" loading="lazy" />
        </picture>
      ))}
      <svg viewBox="0 0 1402 1122" preserveAspectRatio="xMinYMax meet" aria-hidden="true" focusable="false">
        <g className={s.evening}>
          <path className={s.moon} d="M262 42a52 52 0 1 0 50 75a42 42 0 1 1-50-75z" />
          {flies.map(([x, y, size, start]) => (
            <circle key={x} className={s.fly} cx={x} cy={y} r={size} style={{ animationDelay: `${start}s` }} />
          ))}
        </g>
        {arcs.map((d) => (
          <g key={d} className={s.arc}>
            <path className={s.rim} d={d} />
            <path d={d} />
          </g>
        ))}
        {bars.map(([x, y, turn, length]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <line className={s.bar} x1={-length / 2} x2={length / 2} />
          </g>
        ))}
      </svg>
    </div>
  );
}
