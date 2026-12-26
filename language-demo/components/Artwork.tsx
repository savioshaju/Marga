const paths = {
  speaker: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  globe: "M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M2 12h20 M12 2c-6 6-6 14 0 20 6-6 6-14 0-20",
  reset: "M4 5v6h6 M4 11a8 8 0 1 1 2 7",
  play: "M6 4v16l13-8z",
  pause: "M6 5h4v14H6z M14 5h4v14h-4z",
  stop: "M5 5h14v14H5z",
  down: "m6 9 6 6 6-6",
};

export function Icon({name}: {name: keyof typeof paths}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24"
    stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
    fill={["play", "pause", "stop"].includes(name) ? "currentColor" : "none"}>
    <path d={paths[name]} />
  </svg>;
}

export function Wordmark() {
  return <div className="brand" lang="en">
    <svg width="54" height="46" viewBox="0 0 54 46" aria-hidden="true">
      <path fill="#f58b00" d="M11 28a16 16 0 0 1 32 0Z"/>
      <path d="M27 2v5M10 8l4 4M44 8l-4 4M2 20l4 1M52 20l-4 1"
        stroke="#f58b00" strokeLinecap="round" strokeWidth="3.5"/>
      <path d="M3 29h48M10 36h34M20 43h14" stroke="#00584f" strokeLinecap="round" strokeWidth="4"/>
    </svg>
    Marga
  </div>;
}
