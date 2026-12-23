export function nextMenuIndex(key: string, current: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowUp":
      return current <= 0 ? count - 1 : current - 1;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export function typeaheadIndex(text: string, current: number, labels: readonly string[]): number {
  const repeated = Array.from(text).every((character) => character === text[0]);
  const query = repeated ? text.slice(0, 1) : text;
  const offset = repeated ? 1 : 0;
  for (let step = 0; step < labels.length; step += 1) {
    const index = (Math.max(current, 0) + offset + step) % labels.length;
    if (labels[index]?.startsWith(query)) return index;
  }
  return current;
}
