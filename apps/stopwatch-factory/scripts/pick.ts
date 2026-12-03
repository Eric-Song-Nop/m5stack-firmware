// Source text of a nested conditional that selects a string literal by an
// integer: MicroTS takes image names and classes as the leaves of a ternary.
// The cases are halved, so a view evaluates log2(n) comparisons.

export type Case = [value: number, literal: string];

/** `otherwise` is the literal of a value without a case; left out, the value is one of the cases. */
export function pick(expression: string, cases: Case[], otherwise?: string): string {
  const sorted = [...cases].sort((a, b) => a[0] - b[0]);
  const build = (from: number, to: number): string => {
    const [value, literal] = sorted[from];
    if (otherwise === undefined && sorted.slice(from, to).every(entry => entry[1] === literal)) return JSON.stringify(literal);
    if (to - from === 1) return `${expression} === ${value} ? ${JSON.stringify(literal)} : ${JSON.stringify(otherwise)}`;
    const middle = (from + to) >> 1;
    return `${expression} < ${sorted[middle][0]} ? (${build(from, middle)}) : (${build(middle, to)})`;
  };
  return build(0, sorted.length);
}
