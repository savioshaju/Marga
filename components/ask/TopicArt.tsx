import type { Service } from "@/lib/agent/types";
import s from "./Topics.module.css";

/** One drawing per topic. Each has a single part that moves when someone points at the tile. */
export function TopicArt({ service }: { service: Service }) {
  return (
    <svg className={s.art} viewBox="0 0 98 70" aria-hidden="true" focusable="false">
      {art[service]}
    </svg>
  );
}

const art = {
  income_certificate: (
    <>
      <g className={s.coin}>
        <circle cx="63" cy="24" r="18" fill="var(--sun)" />
        <path
          d="M56.5 16.5H70M56.5 21.5H70M60.5 16.5c8 0 8 10.5 0 10.5h-3l9 8.5"
          fill="none"
          stroke="#fff"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <path
        fill="var(--teal)"
        d="M10 47.5 24 40.5c6-3 12-3 17.5-.3l8.5 4h7c3.3 0 5.3 1.8 5.3 4.3v.8L79 40.3c3-1.5 6-.8 7.3 1.3s.5 4.6-1.9 6.2L61.5 62.5c-4 2.6-8.5 3.3-13.5 2.3l-19-4.2c-2.5-.5-5-.3-7.5.6L11.5 65c-.8.3-1.5-.2-1.5-1z"
      />
      <path
        d="m40.5 51 15 2.7c4 .6 6.2-.9 6.9-4.2"
        fill="none"
        stroke="var(--mint)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  licence_renewal: (
    <>
      <rect x="7" y="9" width="84" height="52" rx="8" fill="var(--sun)" />
      <circle cx="29" cy="28" r="7.5" fill="#fff" />
      <path d="M15.5 50c0-8.5 6-12.5 13.5-12.5S42.5 41.5 42.5 50z" fill="#fff" />
      <path d="M52 50h30" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <g className={s.car}>
        <path
          fill="#fff"
          d="M50.5 36.5V32c0-1.7 1-2.8 2.6-3.2l4.2-.9 3.6-5c.7-1 1.7-1.4 2.9-1.4h6.7c1.2 0 2.2.5 2.9 1.5l3.2 4.9 4.2 1.1c1.7.5 2.7 1.6 2.7 3.2v4.3z"
        />
        <circle cx="58.5" cy="37" r="4" fill="#fff" stroke="var(--sun)" strokeWidth="2.2" />
        <circle cx="75.5" cy="37" r="4" fill="#fff" stroke="var(--sun)" strokeWidth="2.2" />
      </g>
    </>
  ),
  scholarship: (
    <>
      <path d="M23 36.5V51c4 6.3 13.5 9.8 24.5 9.8S68 57.3 72 51V36.5L47.5 45z" fill="var(--cap)" />
      <path
        d="m47.5 10.5 38 15.5-38 15.5L9.5 26z"
        fill="var(--cap)"
        stroke="var(--cap)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <g className={s.tassel}>
        <path d="M79.5 30v18" stroke="#f9ab00" strokeWidth="4" strokeLinecap="round" />
        <path d="M76.5 46.5h6l2.3 12c.5 2.6-1.8 3.5-5.3 3.5s-5.8-.9-5.3-3.5z" fill="#f9ab00" />
      </g>
    </>
  ),
};
