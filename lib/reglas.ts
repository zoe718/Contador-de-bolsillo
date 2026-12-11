// Motor de reglas de deducibilidad.
// Determinístico: aquí decide el código, nunca la IA. La IA solo lee el ticket.
// Cada regla cita su fundamento. Es orientación, no asesoría fiscal.

export const REGLAS_VERSION = "2026.12";
export const TOPE_EFECTIVO = 2000;
export const PORCENTAJE_RESTAURANTE = 8.5;

export const TIPOS = ["ticket", "factura", "otro"] as const;
export const FORMAS_PAGO = [
  "efectivo",
  "tarjeta_credito",
  "tarjeta_debito",
  "transferencia",
  "vales",
  "otro",
  "no_visible",
] as const;
export const CATEGORIAS = [
  "combustible",
  "restaurante",
  "supermercado",
  "papeleria_oficina",
  "transporte",
  "hospedaje",
  "servicios",
  "mantenimiento",
  "equipo",
  "salud",
  "ropa",
  "entretenimiento",
  "otro",
] as const;
export const CAMPOS = [
  "tipo",
  "emisor",
  "rfc_emisor",
  "fecha",
  "subtotal",
  "iva",
  "total",
  "forma_pago",
  "categoria",
] as const;

export type Tipo = (typeof TIPOS)[number];
export type FormaPago = (typeof FORMAS_PAGO)[number];
export type Categoria = (typeof CATEGORIAS)[number];
export type Campo = (typeof CAMPOS)[number];

export interface Extraccion {
  tipo: Tipo;
  emisor: string | null;
  rfc_emisor: string | null;
  fecha: string | null;
  subtotal: number | null;
  iva: number | null;
  total: number | null;
  forma_pago: FormaPago;
  categoria: Categoria;
  descripcion: string | null;
  campos_dudosos: Campo[];
}

export type Estado =
  | "deducible"
  | "parcial"
  | "falta_factura"
  | "no_deducible"
  | "revisar"
  | "no_es_ticket";

export interface Razon {
  nivel: "bloqueo" | "alerta" | "ok" | "info";
  titulo: string;
  detalle: string;
  fundamento?: string;
}

export interface Veredicto {
  estado: Estado;
  titulo: string;
  resumen: string;
  porcentaje: number;
  iva_acreditable: number | null;
  razones: Razon[];
  pasos: string[];
  reglas_version: string;
}

export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  combustible: "Gasolina",
  restaurante: "Restaurante",
  supermercado: "Súper",
  papeleria_oficina: "Papelería y oficina",
  transporte: "Transporte y casetas",
  hospedaje: "Hospedaje",
  servicios: "Servicios",
  mantenimiento: "Mantenimiento",
  equipo: "Equipo y cómputo",
  salud: "Salud",
  ropa: "Ropa",
  entretenimiento: "Entretenimiento",
  otro: "Otro gasto",
};

export const ETIQUETA_FORMA_PAGO: Record<FormaPago, string> = {
  efectivo: "Efectivo",
  tarjeta_credito: "Tarjeta de crédito",
  tarjeta_debito: "Tarjeta de débito",
  transferencia: "Transferencia",
  vales: "Monedero electrónico",
  otro: "Otra",
  no_visible: "No se ve",
};

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  deducible: "Sí es deducible",
  parcial: "Deducible en parte",
  falta_factura: "Falta la factura",
  no_deducible: "No es deducible",
  revisar: "Por revisar",
  no_es_ticket: "No es un ticket",
};

const F_COMPROBANTE_Y_PAGO = "LISR art. 27, fracción III";
const F_RESTAURANTE = "LISR art. 28, fracción XX";
const F_INDISPENSABLE = "LISR art. 27, fracción I";
const F_IVA = "LIVA art. 5, fracción I";

const CON_TARJETA: readonly FormaPago[] = ["tarjeta_credito", "tarjeta_debito", "vales"];
const PERSONALES: readonly Categoria[] = ["supermercado", "salud", "ropa", "entretenimiento", "otro"];

const redondear = (n: number) => Math.round(n * 100) / 100;

function indiceMes(d: Date): number {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(d);
  const anio = Number(partes.find((p) => p.type === "year")?.value);
  const mes = Number(partes.find((p) => p.type === "month")?.value);
  return anio * 12 + mes - 1;
}

export function evaluar(e: Extraccion, hoy: Date = new Date()): Veredicto {
  if (e.tipo === "otro") {
    return {
      estado: "no_es_ticket",
      titulo: "No parece un ticket",
      resumen: "Sube una foto donde se vea completo el ticket o la factura.",
      porcentaje: 0,
      iva_acreditable: null,
      razones: [],
      pasos: ["Toma la foto de frente, con buena luz y que salga el total."],
      reglas_version: REGLAS_VERSION,
    };
  }

  const razones: Razon[] = [];
  const pasos: string[] = [];
  let bloqueado = false;
  let pagoPorConfirmar = false;
  let depende = false;
  let porcentaje = 100;
  const pagoDesconocido = e.forma_pago === "no_visible" || e.forma_pago === "otro";

  if (e.categoria === "combustible") {
    if (e.forma_pago === "efectivo") {
      bloqueado = true;
      razones.push({
        nivel: "bloqueo",
        titulo: "Gasolina pagada en efectivo",
        detalle:
          "El combustible solo es deducible si lo pagas con tarjeta, transferencia, cheque nominativo o monedero electrónico, sin importar el monto.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
      pasos.push("La próxima carga págala con tarjeta o transferencia y pide la factura.");
    } else if (pagoDesconocido) {
      pagoPorConfirmar = true;
      razones.push({
        nivel: "alerta",
        titulo: "No se ve cómo pagaste",
        detalle: "Si la gasolina se pagó en efectivo, no es deducible aunque tengas factura.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
    } else {
      razones.push({
        nivel: "ok",
        titulo: "Gasolina pagada sin efectivo",
        detalle: "Cumple la forma de pago que la ley pide para combustibles.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
    }
  } else if (e.categoria === "restaurante") {
    if (CON_TARJETA.includes(e.forma_pago)) {
      porcentaje = PORCENTAJE_RESTAURANTE;
      razones.push({
        nivel: "alerta",
        titulo: "Restaurantes: solo se deduce el 8.5%",
        detalle: "Los consumos en restaurantes se deducen únicamente al 8.5%, y solo si se pagan con tarjeta.",
        fundamento: F_RESTAURANTE,
      });
    } else if (pagoDesconocido) {
      porcentaje = PORCENTAJE_RESTAURANTE;
      pagoPorConfirmar = true;
      razones.push({
        nivel: "alerta",
        titulo: "No se ve cómo pagaste",
        detalle: "Los consumos en restaurantes solo son deducibles, al 8.5%, si se pagan con tarjeta.",
        fundamento: F_RESTAURANTE,
      });
    } else {
      bloqueado = true;
      razones.push({
        nivel: "bloqueo",
        titulo: e.forma_pago === "efectivo" ? "Restaurante pagado en efectivo" : "Restaurante pagado sin tarjeta",
        detalle:
          "Los consumos en restaurantes solo son deducibles, al 8.5%, si se pagan con tarjeta de crédito, de débito o de servicios.",
        fundamento: F_RESTAURANTE,
      });
      pasos.push("En comidas de trabajo paga con tarjeta y pide la factura.");
    }
  } else if (e.forma_pago === "efectivo") {
    if (e.total === null) {
      pagoPorConfirmar = true;
      razones.push({
        nivel: "alerta",
        titulo: "No pude leer el total",
        detalle: "Si el gasto pasa de $2,000 y se pagó en efectivo, no es deducible.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
    } else if (e.total > TOPE_EFECTIVO) {
      bloqueado = true;
      razones.push({
        nivel: "bloqueo",
        titulo: "Más de $2,000 pagados en efectivo",
        detalle:
          "Los gastos mayores a $2,000 solo son deducibles si se pagan con tarjeta, transferencia, cheque nominativo o monedero electrónico.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
      pasos.push("Los gastos de más de $2,000 págalos con tarjeta o transferencia.");
    } else {
      razones.push({
        nivel: "ok",
        titulo: "Efectivo dentro del límite",
        detalle: "Los pagos en efectivo de hasta $2,000 sí pueden deducirse.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
    }
  } else if (pagoDesconocido) {
    if (e.total === null || e.total > TOPE_EFECTIVO) {
      pagoPorConfirmar = true;
      razones.push({
        nivel: "alerta",
        titulo: "No se ve cómo pagaste",
        detalle: "Un gasto mayor a $2,000 solo es deducible si no se pagó en efectivo.",
        fundamento: F_COMPROBANTE_Y_PAGO,
      });
    }
  } else {
    razones.push({
      nivel: "ok",
      titulo: "Pago sin efectivo",
      detalle: "La forma de pago cumple, sin importar el monto.",
      fundamento: F_COMPROBANTE_Y_PAGO,
    });
  }

  if (PERSONALES.includes(e.categoria)) {
    depende = true;
    razones.push({
      nivel: "alerta",
      titulo: "Solo si es para tu negocio",
      detalle:
        e.categoria === "salud"
          ? "No es un gasto del negocio. Honorarios médicos, dentales y hospital pueden ser deducción personal en tu declaración anual si no los pagas en efectivo."
          : "Solo es deducible si el gasto es estrictamente indispensable para tu actividad. Los gastos personales no cuentan.",
      fundamento: e.categoria === "salud" ? "LISR art. 151, fracción I" : F_INDISPENSABLE,
    });
  }

  if (e.tipo === "ticket") {
    razones.push({
      nivel: bloqueado ? "info" : "alerta",
      titulo: "Es un ticket, no una factura",
      detalle: "Para deducir necesitas la factura (CFDI) a tu nombre y con tu RFC. El ticket solo es evidencia.",
      fundamento: F_COMPROBANTE_Y_PAGO,
    });
    if (!bloqueado) {
      pasos.push(
        "Pide la factura con tu RFC: en caja o en el portal de facturación del comercio, con los datos de este ticket.",
      );
      if (e.fecha !== null) {
        const [anio, mes] = e.fecha.split("-").map(Number);
        if (anio * 12 + mes - 1 < indiceMes(hoy)) {
          razones.push({
            nivel: "alerta",
            titulo: "El ticket es de un mes anterior",
            detalle: "Muchos comercios ya no facturan compras de meses pasados. Inténtalo hoy mismo.",
          });
        } else {
          pasos.push("No lo dejes pasar: muchos comercios solo facturan dentro del mismo mes de la compra.");
        }
      }
    }
  } else {
    razones.push({
      nivel: "ok",
      titulo: "Tienes factura (CFDI)",
      detalle: "Es el comprobante que la ley pide para deducir.",
      fundamento: F_COMPROBANTE_Y_PAGO,
    });
    if (!bloqueado) {
      pasos.push("Revisa que la factura traiga bien tu RFC, tu nombre, tu código postal y tu régimen.");
    }
  }

  if (pagoPorConfirmar && !bloqueado) {
    pasos.push("Confirma cómo pagaste: con tarjeta o transferencia vas del lado seguro.");
  }

  if (bloqueado) {
    razones.push({
      nivel: "info",
      titulo: "Tampoco puedes acreditar su IVA",
      detalle: "Si un gasto no es deducible, el IVA que pagaste en él tampoco se acredita.",
      fundamento: F_IVA,
    });
  } else {
    razones.push({
      nivel: "info",
      titulo: "Si estás en RESICO",
      detalle: "Los gastos no bajan tu ISR, pero el IVA de un gasto deducible con factura sí lo puedes acreditar.",
      fundamento: "LISR art. 113-E; " + F_IVA,
    });
  }

  let estado: Estado;
  let titulo: string;
  let resumen: string;
  if (bloqueado) {
    estado = "no_deducible";
    titulo = "No es deducible";
    resumen = `${razones[0].titulo}: ni con factura se puede deducir.`;
    porcentaje = 0;
  } else if (depende) {
    estado = "revisar";
    titulo = "Depende de tu actividad";
    resumen = "Solo cuenta si este gasto es indispensable para tu negocio.";
  } else if (pagoPorConfirmar) {
    estado = "revisar";
    titulo = "Depende de cómo pagaste";
    resumen = "En el comprobante no se ve la forma de pago, y de eso depende que sea deducible.";
  } else if (e.tipo === "ticket") {
    estado = "falta_factura";
    titulo = "Te falta la factura";
    resumen =
      porcentaje < 100
        ? `Con el ticket no basta. Con factura podrás deducir el ${porcentaje}%.`
        : "Con el ticket no basta. Pide la factura y este gasto será deducible.";
  } else if (porcentaje < 100) {
    estado = "parcial";
    titulo = `Deducible solo al ${porcentaje}%`;
    resumen = "Tienes factura y pagaste con tarjeta, pero de restaurantes solo se deduce una parte.";
  } else {
    estado = "deducible";
    titulo = "Sí es deducible";
    resumen = "Tienes factura y la forma de pago cumple.";
  }

  return {
    estado,
    titulo,
    resumen,
    porcentaje,
    iva_acreditable: e.iva === null ? null : redondear((e.iva * porcentaje) / 100),
    razones,
    pasos,
    reglas_version: REGLAS_VERSION,
  };
}
