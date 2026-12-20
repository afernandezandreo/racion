export interface Aviso { id: string; nombre: string; at: number }
let actual: Aviso | null = null;
const subs = new Set<(a: Aviso | null) => void>();
export const avisoStore = {
  get: () => actual,
  set(a: Aviso | null) {
    actual = a;
    subs.forEach((f) => f(a));
  },
  subscribe(f: (a: Aviso | null) => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};
