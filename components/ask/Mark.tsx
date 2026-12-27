import s from "./Ask.module.css";

/** The sun of our logo. It comes up behind the hills with every answer, and its rays take turns while Marga works. */
export function Mark({ busy = false }: { busy?: boolean }) {
  return (
    <svg className={s.mark} data-busy={busy} viewBox="0 0 104 71" aria-hidden="true" focusable="false">
      {/* The inner picture ends at the hills, so the sun stays hidden until it has come up. */}
      <svg width="104" height="46" viewBox="0 0 104 46">
        <g className={s.sun}>
          <g stroke="var(--sun)" strokeWidth="6.6" strokeLinecap="round">
            <path d="m14.2 27.6 12 5.4" />
            <path d="m29.6 10.6 7 11" />
            <path d="M51.8 3.6v13" />
            <path d="m74.2 10.6-7 11" />
            <path d="m89.6 27.6-12 5.4" />
          </g>
          <path fill="var(--sun)" d="M31 38a21.9 21.9 0 0 1 41.6 0c-7.6.5-13.5 4.2-20.8 4.2S38.6 38.5 31 38z" />
        </g>
      </svg>
      <path
        fill="var(--teal)"
        d="M0 69.8 17 47.6c2.9-3.8 7-5 11.6-5 4.4 0 7.8 1 10.8 3.4l12.4 9.2L64.2 46c3-2.4 6.4-3.4 10.8-3.4 4.6 0 8.7 1.2 11.6 5l17 22.2H85.6L74 57.6l-10.4 8.6c-3.6 2.8-7.2 3.6-11.8 3.6s-8.2-.8-11.8-3.6L29.6 57.6 18.4 69.8z"
      />
    </svg>
  );
}
