import type { CSSProperties } from "react";
import s from "./Village.module.css";

// Every place is in the pixels of the drawing, which is 2880 wide and 900 high.
type Palm = { leaves: "a" | "b" | "c"; left: number; top: number; width: number; turned?: boolean };
const palms: Palm[] = [
  { leaves: "c", left: 14.7, top: 13.5, width: 270.6, turned: true },
  { leaves: "a", left: 301.5, top: 179, width: 181, turned: true },
  { leaves: "b", left: 1689.2, top: 182.8, width: 201.6 },
  { leaves: "a", left: 1885.2, top: 63, width: 249.6 },
  { leaves: "b", left: 2408.8, top: 189.2, width: 182.4, turned: true },
  { leaves: "c", left: 2536.9, top: -47.9, width: 306.2 },
];
const sizes = { a: [250, 250], b: [154, 144], c: [285, 314] };

const at = (left: number, top: number, width: number): CSSProperties => ({
  left: `${(left / 2880) * 100}%`,
  top: `${(top / 900) * 100}%`,
  width: `${(width / 2880) * 100}%`,
});

/** Places inside the flock, in rem. The first bird leads. */
const birds = [
  { x: 9.5, y: 1.8, size: 3.6 },
  { x: 6.2, y: 0.5, size: 3.1 },
  { x: 5.6, y: 3.6, size: 3.2 },
  { x: 2.1, y: -0.4, size: 2.7 },
  { x: 1, y: 5.1, size: 2.8 },
];
/** In percent of the picture. */
const fireflies = [
  [5, 50],
  [14, 57],
  [27, 53],
  [39, 57.5],
  [52, 54],
  [63, 57],
  [71, 50],
  [83, 56.5],
  [93, 52],
];

/** Every bird shows the same 25 drawings, one beat of the wings and a glide, but none beats in step with the others. */
function Flock({ far = false }: { far?: boolean }) {
  return (
    <div className={s.flock} data-far={far}>
      {birds.slice(far ? 2 : 0).map(({ x, y, size }, i) => (
        <span key={x} className={s.bird} style={{ left: `${x}rem`, top: `${y}rem`, width: `${size}rem`, "--late": `${i * -0.83}s` } as CSSProperties}>
          <img src="/art/bird.svg" alt="" width={500} height={17} />
        </span>
      ))}
    </div>
  );
}

/**
 * The village of the landing page, as wide as the screen. The sun comes up between two hills, as in our logo, and
 * birds cross the sky. At night the moon takes its place, someone is home and fireflies are out.
 * All of it leaves with the first question.
 */
export function Village() {
  return (
    <div className={s.village} style={{ viewTransitionName: "village" }} aria-hidden="true">
      <i className={s.stars} />
      <i className={s.glow} />
      <div className={s.world}>
        <div className={s.sky}>
          <img className={s.sun} src="/art/sun.webp" alt="" width={420} height={420} />
          <img className={s.moon} src="/art/moon.webp" alt="" width={420} height={420} />
        </div>
        <Flock far />
        <Flock />
        <picture>
          <source media="(max-width: 47.99rem)" type="image/avif" srcSet="/art/village-sm.avif" />
          <source media="(max-width: 47.99rem)" srcSet="/art/village-sm.webp" />
          <source type="image/avif" srcSet="/art/village-md.avif 1440w, /art/village.avif 2880w" sizes="100vw" />
          <img className={s.land} src="/art/village-md.webp" alt="" width={2880} height={900} />
        </picture>
        <i className={s.shine} />
        {palms.map(({ leaves, left, top, width, turned }) => (
          <img
            key={left}
            className={s.palm}
            data-turned={turned}
            src={`/art/palm-${leaves}.webp`}
            alt=""
            width={sizes[leaves][0]}
            height={sizes[leaves][1]}
            style={at(left, top, width)}
          />
        ))}
        <div className={s.house} style={at(2114, 386, 272)}>
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className={s.fireflies}>
        {fireflies.map(([left, top], i) => (
          <i key={left} style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${i * -2.3}s` }} />
        ))}
      </div>
    </div>
  );
}
