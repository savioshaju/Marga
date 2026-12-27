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
/**
 * Where each firefly is, in percent of the picture, and then how it moves: its size in rem, the seconds of one round,
 * where in that round it starts and which way it drifts. No two are alike, so they never light up together.
 */
const fireflies = [
  [2, 52, 0.25, 8.4, 1.1, 1, 1],
  [5, 44, 0.1875, 10.2, 6.3, -0.8, 0.6],
  [8, 58, 0.3125, 7.3, 3.8, 0.7, 1.2],
  [11, 49, 0.1875, 9.1, 0.4, -1.1, -0.5],
  [14, 56, 0.25, 8, 5.6, 1.2, 0.8],
  [18, 41, 0.1875, 11, 2.2, 0.6, -0.9],
  [21, 59, 0.25, 6.8, 4.9, -0.9, 1],
  [25, 50, 0.3125, 9.6, 7.7, 0.8, 0.7],
  [29, 55, 0.1875, 7.9, 1.9, -1.3, 0.9],
  [32, 46, 0.25, 10.5, 9.2, 1, -0.6],
  [36, 59, 0.1875, 8.7, 0.9, 0.9, 1.1],
  [40, 53, 0.25, 7.1, 3.1, -0.7, 0.8],
  [44, 60, 0.3125, 9.9, 6.8, 1.1, 0.6],
  [48, 51, 0.1875, 8.2, 2.7, -1, -0.8],
  [51, 57, 0.25, 11.3, 5.1, 0.6, 1],
  [55, 60, 0.1875, 7.6, 7.2, -1.2, 0.7],
  [58, 48, 0.25, 9.3, 1.4, 0.9, 0.9],
  [62, 56, 0.3125, 8.9, 4.3, -0.8, 1.1],
  [65, 43, 0.1875, 10.8, 8.6, 1.3, -0.7],
  [68, 59, 0.25, 7.4, 2.5, -0.6, 0.9],
  [72, 50, 0.1875, 9.8, 0.2, 1, 0.8],
  [75, 55, 0.25, 8.5, 6, -1.1, -0.6],
  [79, 58, 0.3125, 7, 3.4, 0.8, 1],
  [82, 46, 0.1875, 10.1, 5.4, -0.9, 0.7],
  [85, 53, 0.25, 8.1, 1.7, 1.2, 0.9],
  [88, 40, 0.1875, 11.6, 7, -0.7, -1],
  [90, 59, 0.25, 9.4, 4.6, 0.9, 0.8],
  [93, 49, 0.3125, 7.8, 2, -1.2, 0.6],
  [96, 56, 0.1875, 8.8, 8.1, 0.7, 1.1],
  [98, 45, 0.25, 10.4, 3.6, -1, -0.8],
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
        {fireflies.map(([left, top, size, seconds, start, right, up]) => (
          <i
            key={left}
            style={{ left: `${left}%`, top: `${top}%`, "--size": `${size}rem`, "--round": `${seconds}s`, "--start": `-${start}s`, "--right": right, "--up": up } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
