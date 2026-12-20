import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function AcercaDatos({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger className={className ?? "flex min-h-12 items-center text-primary underline"}>Acerca de los datos</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Acerca de los datos</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-base">
          <p>Los residentes y sus registros son simulados: nunca usamos datos reales de personas en una demo.</p>
          <p>Los niveles de ingesta están calibrados con un estudio en una residencia geriátrica (Sustainability, 2021; 103 residentes y 2.987 comidas): en torno al 12 % de lo servido vuelve en el plato, la cena deja más restos que la comida y el pescado más que la carne.</p>
          <p>La proporción de residentes con caída de ingesta (1 de cada 10) y en vigilancia (2 de cada 10) está en línea con el estudio DREAM+65 en la Comunidad de Madrid: 10 % de desnutrición y 23,3 % en riesgo entre mayores de 65 atendidos en centros sanitarios y residencias.</p>
          <p>La IA y las fotos de la demo son reales: cada bandeja se analiza en directo.</p>
          <div className="border-t pt-3">
            <div className="font-bold">Fuentes</div>
            <ul className="mt-1 space-y-1">
              <li><a className="inline-flex min-h-12 items-center break-all text-primary underline" href="https://www.mdpi.com/2071-1050/13/5/2452" target="_blank" rel="noreferrer">Sustainability, 2021 (MDPI)</a></li>
              <li><a className="inline-flex min-h-12 items-center break-all text-primary underline" href="https://doaj.org/article/aa68cdfad9364e159e7eabed3fd4640b" target="_blank" rel="noreferrer">Estudio DREAM+65 (DOAJ)</a></li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
