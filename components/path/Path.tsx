import s from "./Path.module.css";

/** The stones that count the distance along an Indian road. */
export function Milestone({ number, done = false }: { number: number; done?: boolean }) {
  return (
    <svg className={s.stone} data-done={done} viewBox="0 0 64 82" aria-hidden="true" focusable="false">
      <ellipse className={s.ground} cx="32" cy="77" rx="31" ry="4.5" />
      <g className={s.slab}>
        <path className={s.face} d="M7 77V32a25 25 0 0 1 50 0v45z" />
        <path className={s.cap} d="M7 38v-6a25 25 0 0 1 50 0v6z" />
        <path className={s.rim} d="M7 77V32a25 25 0 0 1 50 0v45z" />
        {done ? (
          <path className={s.tick} pathLength="1" d="m21 58 8 8 15-17" />
        ) : (
          <text x="32" y="67" textAnchor="middle">
            {number}
          </text>
        )}
      </g>
    </svg>
  );
}

const bends = {
  right: "M32 0C32 48 68 52 68 100",
  left: "M68 0C68 48 32 52 32 100",
  // The last stretch runs into the middle ray of the sunrise, from a milestone on either side.
  sun: "M32 0C32 48 50 52 50 100",
  sunFromRight: "M68 0C68 48 50 52 50 100",
};

/** One stretch of the path, from this stop to the next. The orange line is uncovered when the stop has data-reached. */
export function Road({ to }: { to: keyof typeof bends }) {
  return (
    <span className={s.road} data-to={to === "sunFromRight" ? "sun" : to} aria-hidden="true">
      {[s.bed, s.walked].map((part) => (
        <svg key={part} className={part} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          <path d={bends[to]} />
        </svg>
      ))}
    </span>
  );
}
