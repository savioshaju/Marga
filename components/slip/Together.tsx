import s from "./Together.module.css";

// Measured from the drawing (1090 x 789): the arcs of her voice and the bars on the phone were lifted out of it,
// and are drawn here again in the same places, so that they can move.
const arcs = [
  "M595.3 397.4Q614.5 385.4 633.7 399.8",
  "M599.5 373.3Q628.4 368.4 644.5 394.6",
  "M613 353.7Q644.9 357.2 654.9 388.6",
];
/** Each bar: middle across, middle down, how far it is turned, how long it is. The two dots are the shortest. */
const bars: [number, number, number, number][] = [
  [663.5, 459.8, 41, 0.5],
  [670.3, 457.9, 71.6, 7.3],
  [677.9, 456.1, 70, 15.8],
  [685.9, 454, 70.1, 24.3],
  [694.1, 451.8, 70.4, 40.1],
  [702.6, 450, 70.5, 23.9],
  [710.8, 448.2, 70.6, 13.4],
  [718.4, 446.1, 69.7, 7.1],
  [724.5, 444.5, 0, 0.1],
];

/** Mother and son at home: she asks Marga aloud about the paper that he holds. */
export function Together() {
  return (
    <div className={s.scene}>
      <picture>
        <source type="image/avif" srcSet="/art/together.avif" />
        <img src="/art/together.webp" alt="" width={1090} height={789} />
      </picture>
      <svg viewBox="0 0 1090 789" aria-hidden="true" focusable="false">
        {arcs.map((d) => (
          <path key={d} className={s.arc} d={d} />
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
