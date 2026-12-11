import { Analizador } from "@/components/Analizador";
import { EnVivo } from "@/components/EnVivo";

const PASOS = [
  {
    titulo: "La IA solo lee",
    texto: "Un modelo de visión transcribe comercio, total, IVA y forma de pago. Lo que no se lee, queda vacío: no inventa.",
  },
  {
    titulo: "Las reglas deciden",
    texto: "El veredicto sale de reglas fijas escritas en código, cada una con su artículo de la ley. La IA nunca decide.",
  },
  {
    titulo: "Tú actúas hoy",
    texto: "Te digo qué falta: pedir la factura, cambiar la forma de pago o revisarlo con tu contador.",
  },
];

export default function Inicio() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-5 pb-14 sm:px-8">
      <header className="flex items-center gap-2.5 py-5">
        <svg viewBox="0 0 64 64" className="size-8" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#17140f" />
          <path d="M18 10h28v42l-4.67-4-4.66 4-4.67-4-4.67 4-4.66-4L18 52z" fill="#fffdf8" />
          <path d="M24 21h16M24 28h10" stroke="#17140f" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M24.5 37.5l5 5 10-11"
            fill="none"
            stroke="#17663d"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="text-[15px] font-semibold tracking-tight">Contador de bolsillo</span>
      </header>

      <main className="pt-4 sm:pt-8">
        <Analizador />

        <EnVivo />

        <section className="mt-16 grid gap-8 border-t border-linea pt-10 sm:grid-cols-3 sm:gap-10">
          {PASOS.map((paso, i) => (
            <div key={paso.titulo}>
              <p className="font-mono text-xs tabular-nums text-gris">0{i + 1}</p>
              <h3 className="mt-2 text-lg font-semibold tracking-tight">{paso.titulo}</h3>
              <p className="mt-1.5 text-[15px] leading-snug text-gris">{paso.texto}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mt-14 border-t border-linea pt-5 text-xs leading-relaxed text-gris">
        Contador de bolsillo da orientación general con base en la Ley del ISR y la Ley del IVA. No es asesoría
        fiscal ni sustituye a un contador. Hecho en el Supabase Builder Day, Ciudad de México.
      </footer>
    </div>
  );
}
