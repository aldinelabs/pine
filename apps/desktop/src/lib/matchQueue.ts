/**
 * Which item of `previous` each message of `next` still is, or undefined for
 * a new one. Messages can repeat, so text alone does not tell them apart. The
 * agent takes the first of two equal messages and adds new ones at the end,
 * so the ends that stayed the same are matched first: from the end when
 * messages left, from the start otherwise.
 */
export function matchQueue<T extends { message: string }>(
  previous: readonly T[],
  next: readonly string[],
): (T | undefined)[] {
  const matched = next.map((): T | undefined => undefined);
  const left = new Set(previous);
  const take = (index: number, item: T | undefined): boolean => {
    if (!item || matched[index] || !left.has(item)) return false;
    if (item.message !== next[index]) return false;
    matched[index] = item;
    left.delete(item);
    return true;
  };
  const fromStart = () => {
    for (let index = 0; index < next.length; index++)
      if (!take(index, previous[index])) return;
  };
  const fromEnd = () => {
    const shift = previous.length - next.length;
    for (let index = next.length - 1; index >= 0; index--)
      if (!take(index, previous[index + shift])) return;
  };
  if (next.length < previous.length) {
    fromEnd();
    fromStart();
  } else {
    fromStart();
    fromEnd();
  }
  next.forEach((message, index) => {
    if (matched[index]) return;
    for (const item of left)
      if (item.message === message && take(index, item)) return;
  });
  return matched;
}
