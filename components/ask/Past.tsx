import { Mark } from "./Mark";
import { Said } from "./Said";
import type { PastTurn } from "./useMarga";
import s from "./Ask.module.css";

/** An earlier exchange in the chat: the person's words, and what Marga answered. Its buttons are gone. */
export function Past({ turn }: { turn: PastTurn }) {
  return (
    <>
      {turn.said && <Said said={turn.said} onChange={null} />}
      <div className={s.past}>
        <Mark />
        <div className={s.bubble}>
          {turn.lines.map((line, i) => (
            <p key={i}>{line.text}</p>
          ))}
        </div>
      </div>
    </>
  );
}
