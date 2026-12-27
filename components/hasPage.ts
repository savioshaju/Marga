const pages = (process.env.MARGA_PAGES ?? "").split(" ");

/** Whether one of our own addresses has a page yet. Each of us adds pages, and the buttons to them then appear by themselves. */
export const hasPage = (address: string) => pages.includes(address.split(/[?#]/)[0]);
