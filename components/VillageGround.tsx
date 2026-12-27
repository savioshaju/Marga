import { Village } from "./ask/Village";
import s from "./VillageGround.module.css";

/** Our village at the foot of a page, so that a plain task page belongs to the same place as the rest. */
export function VillageGround() {
  return (
    <div className={s.ground}>
      <Village />
    </div>
  );
}
