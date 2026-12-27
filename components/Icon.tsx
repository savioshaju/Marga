import type { ReactNode } from "react";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const icons = {
  speaker: (
    <g {...line}>
      <path d="M3.5 9.5v5H7l5 4v-13l-5 4H3.5z" />
      <path d="M15.4 9a4.3 4.3 0 0 1 0 6M18.2 6.2a8.2 8.2 0 0 1 0 11.6" />
    </g>
  ),
  globe: (
    <g {...line} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" />
    </g>
  ),
  down: <path {...line} strokeWidth={2.6} d="m6 9.5 6 6 6-6" />,
  right: <path {...line} strokeWidth={2.6} d="m9 5.5 6.5 6.5L9 18.5" />,
  back: <path {...line} strokeWidth={2.6} d="M19.5 12h-15m6-6.5L4 12l6.5 6.5" />,
  forward: <path {...line} strokeWidth={2.4} d="M4 12h16m-6.5-6.5L20 12l-6.5 6.5" />,
  sun: (
    <g {...line}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" />
    </g>
  ),
  moon: <path {...line} d="M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5a8.7 8.7 0 1 0 10.7 10.7z" />,
  person: (
    <g {...line}>
      <circle cx="12" cy="7.8" r="4.3" />
      <path d="M3.8 20.5c.7-4.4 4-6.7 8.2-6.7s7.5 2.3 8.2 6.7" />
    </g>
  ),
  personAdd: (
    <g {...line}>
      <circle cx="9.5" cy="7.8" r="4.3" />
      <path d="M1.8 20.5c.7-4.4 3.7-6.7 7.7-6.7 1.9 0 3.6.5 4.9 1.5M18.8 13.8v7M15.3 17.3h7" />
    </g>
  ),
  home: <path {...line} d="M4 10.8 12 4l8 6.8v8.7a1 1 0 0 1-1 1h-4.5V15h-5v5.5H5a1 1 0 0 1-1-1z" />,
  check: <path {...line} strokeWidth={2.8} d="m5 12.5 4.7 4.7L19.5 7.3" />,
  cross: <path {...line} strokeWidth={2.8} d="M6 6l12 12M18 6 6 18" />,
  question: (
    <>
      <path {...line} strokeWidth={2.6} d="M8.2 8.6a3.9 3.9 0 1 1 6.3 3.1c-1.5 1.1-2.5 1.8-2.5 3.6" />
      <circle cx="12" cy="19.4" r="1.7" fill="currentColor" />
    </>
  ),
  alert: (
    <g {...line} strokeWidth={2.4}>
      <path d="M12 3.2 22 20.3H2z" />
      <path d="M12 9.8v4.6M12 17.3v.1" />
    </g>
  ),
  bell: (
    <g {...line}>
      <path d="M5.5 17V11a6.5 6.5 0 0 1 13 0v6l1.8 1.8H3.7zM9.8 21.3h4.4" />
    </g>
  ),
  print: (
    <g {...line}>
      <path d="M7 8.5V3.2h10v5.3M7 17.5H3.5V8.5h17v9H17" />
      <path d="M7 14h10v6.8H7z" />
    </g>
  ),
  open: <path {...line} d="M10.5 5H5v14h14v-5.5M14 4h6v6M20 4l-9 9" />,
  download: <path {...line} strokeWidth={2.4} d="M12 4v11.5m-4.8-4.6 4.8 4.8 4.8-4.8M4 14.8v4.4a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-4.4" />,
  undo: <path {...line} strokeWidth={2.4} d="M8.5 4.5 4 9l4.5 4.5M4 9h10a5.5 5.5 0 0 1 0 11H9" />,
  plus: <path {...line} strokeWidth={2.6} d="M12 4.5v15M4.5 12h15" />,
  clock: (
    <g {...line}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.8V12l3.6 2.4" />
    </g>
  ),
  pin: (
    <g {...line}>
      <path d="M12 21.5c-4.6-4.7-7-8.4-7-11.7a7 7 0 0 1 14 0c0 3.3-2.4 7-7 11.7z" />
      <circle cx="12" cy="9.8" r="2.4" />
    </g>
  ),
  rupee: <path {...line} strokeWidth={2.4} d="M6.5 4h11M6.5 8.5h11M9.5 4c7.6 0 7.6 9.5 0 9.5H7l8.5 7" />,
  calendar: (
    <g {...line}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </g>
  ),
  wheel: (
    <g {...line}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M3.3 10.3 9.6 11.6M20.7 10.3l-6.3 1.3M12 14.4V21" />
    </g>
  ),
  file: (
    <g {...line}>
      <path d="M6 2.8h8l4.5 4.5v12.4a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V4.3A1.5 1.5 0 0 1 6 2.8z" />
      <path d="M8.5 11.5h6.5M8.5 15.5h4.5" />
    </g>
  ),
  mic: (
    <>
      <rect x="8.5" y="2" width="7" height="12.5" rx="3.5" fill="currentColor" />
      <path {...line} strokeWidth={2.4} d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22" />
    </>
  ),
  camera: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M8.7 4h6.6a1.6 1.6 0 0 1 1.3.7l1.1 1.6h2.5A1.8 1.8 0 0 1 22 8.1v10.1a1.8 1.8 0 0 1-1.8 1.8H3.8A1.8 1.8 0 0 1 2 18.2V8.1a1.8 1.8 0 0 1 1.8-1.8h2.5l1.1-1.6A1.6 1.6 0 0 1 8.7 4zM12 8a4.9 4.9 0 1 0 0 9.8A4.9 4.9 0 0 0 12 8zm0 2.3a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z"
    />
  ),
  upload: <path {...line} strokeWidth={2.4} d="M12 15.5V4m-4.8 4.6L12 3.8l4.8 4.8M4 14.8v4.4a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-4.4" />,
  send: <path fill="currentColor" d="M3.7 4.3c-.4-1 .6-2 1.6-1.5l16 8.1c.9.5.9 1.7 0 2.2l-16 8.1c-1 .5-2-.5-1.6-1.5L6.5 13l7-1-7-1z" />,
  shield: (
    <>
      <path fill="currentColor" d="m12 1.8 8.6 3.1v6.3c0 5.3-3.5 9.3-8.6 11-5.1-1.7-8.6-5.7-8.6-11V4.9z" />
      <path {...line} stroke="var(--paper)" strokeWidth={2.6} d="m8 12 2.9 2.9L16.2 9.5" />
    </>
  ),
  heart: <path fill="currentColor" d="M12 21s-8.6-5.2-9.7-11.1C1.6 6.2 4.1 3.5 7.2 3.5c2 0 3.7 1 4.8 2.6 1.1-1.6 2.8-2.6 4.8-2.6 3.1 0 5.6 2.7 4.9 6.4C20.6 15.8 12 21 12 21z" />,
  pause: <path fill="currentColor" d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" />,
  play: <path fill="currentColor" d="M7 4.2c0-.9 1-1.4 1.7-.9l11 7.8c.6.4.6 1.3 0 1.8l-11 7.8c-.7.5-1.7 0-1.7-.9z" />,
  stop: <rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="currentColor" />,
  todo: <path {...line} d="M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5zM7 9l1.5 1.5L11 8m2.5 1.5H17M7 15.5l1.5 1.5 2.5-2.5m2.5 1.5H17" />,
  list: <path {...line} d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  folder: <path {...line} d="M3 7.5V6a1.5 1.5 0 0 1 1.5-1.5h4.6l2 2.5h8.4A1.5 1.5 0 0 1 21 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z" />,
  cap: <path {...line} d="m2.5 9 9.5-4.5L21.5 9 12 13.5zM6.5 11.2V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.8M21.5 9v5" />,
  idcard: <path {...line} d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 5zm4.5 4.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM5.8 16c.4-1.4 1.4-2 2.7-2s2.3.6 2.7 2M14 10h4M14 14h4" />,
  pencil: <path {...line} d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5zM14.5 6l3.5 3.5" />,
  trash: <path {...line} d="M4 6.5h16M9.5 6V4h5v2M6.5 6.5 7.5 20h9l1-13.5M10 10.5v5.5M14 10.5v5.5" />,
  archive: <path {...line} d="M3.5 4.5h17V9h-17zM5 9v10.5h14V9M10 13h4" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

/** Always decoration: the button or link around it carries the words. */
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg className={`icon ${className}`} data-icon={name} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {icons[name]}
    </svg>
  );
}
