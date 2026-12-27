/** The milestones stand left and right in turn, and the last stretch leads to the sunrise. */
export function roadFrom(i: number, all: number) {
  const isLast = i === all - 1;
  if (i % 2 === 0) return isLast ? "sun" : "right";
  return isLast ? "sunFromRight" : "left";
}
