/** Exact rational arithmetic for inheritance shares (no floating-point drift). */
export class Fraction {
  readonly n: number;
  readonly d: number;

  constructor(n: number, d = 1) {
    if (d === 0) throw new Error("Fraction with zero denominator");
    if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error("Fraction parts must be integers");
    const sign = d < 0 ? -1 : 1;
    const g = gcd(Math.abs(n), Math.abs(d)) || 1;
    this.n = (sign * n) / g;
    this.d = Math.abs(d) / g;
  }

  static readonly ZERO = new Fraction(0);
  static readonly ONE = new Fraction(1);

  add(o: Fraction) {
    return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o: Fraction) {
    return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o: Fraction | number) {
    const f = typeof o === "number" ? new Fraction(o) : o;
    return new Fraction(this.n * f.n, this.d * f.d);
  }
  div(o: Fraction | number) {
    const f = typeof o === "number" ? new Fraction(o) : o;
    return new Fraction(this.n * f.d, this.d * f.n);
  }
  cmp(o: Fraction) {
    return this.n * o.d - o.n * this.d;
  }
  isZero() {
    return this.n === 0;
  }
  valueOf() {
    return this.n / this.d;
  }
  toString() {
    return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`;
  }
  equals(o: Fraction) {
    return this.n === o.n && this.d === o.d;
  }
}

export const frac = (n: number, d = 1) => new Fraction(n, d);

export function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

export function sum(fs: Fraction[]) {
  return fs.reduce((acc, f) => acc.add(f), Fraction.ZERO);
}
