/** Estado del modo presentación y de los pasos del recorrido de la demo (solo en este navegador). */
type Fn = () => void;
const subs = new Set<Fn>();
let activo = false;
const eventos = new Set<string>();
const avisar = () => subs.forEach((f) => f());

export const presentacionStore = {
  activo: () => activo,
  eventos: () => eventos,
  iniciar() {
    activo = localStorage.getItem("racion-presentar") === "1";
    avisar();
  },
  set(v: boolean) {
    activo = v;
    localStorage.setItem("racion-presentar", v ? "1" : "0");
    avisar();
  },
  marcar(evento: string) {
    if (eventos.has(evento)) return;
    eventos.add(evento);
    avisar();
  },
  limpiar() {
    eventos.clear();
    avisar();
  },
  subscribe(f: Fn) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};
