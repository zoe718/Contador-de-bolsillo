// Prepara la foto en el navegador: la reduce y la convierte a JPEG antes de subirla.
// Así pesa poco (sube rápido con mala señal) y el lector la procesa más barato.

const LADO_MAXIMO = 1568;

export async function prepararImagen(fuente: Blob | string): Promise<Blob> {
  const esRuta = typeof fuente === "string";
  const url = esRuta ? fuente : URL.createObjectURL(fuente);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();

    const lado = Math.max(img.naturalWidth, img.naturalHeight);
    if (!lado) throw new Error("imagen vacía");
    // Los ejemplos son SVG pequeños: se dibujan al doble para que el texto quede nítido.
    const escala = esRuta && url.endsWith(".svg") ? 2 : Math.min(1, LADO_MAXIMO / lado);
    const ancho = Math.round(img.naturalWidth * escala);
    const alto = Math.round(img.naturalHeight * escala);

    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    if (!ctx) throw new Error("sin canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);

    return await new Promise<Blob>((ok, mal) =>
      lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("no se pudo convertir"))), "image/jpeg", 0.85),
    );
  } catch {
    throw new Error("No pude abrir esa imagen. Usa una foto JPG o PNG.");
  } finally {
    if (!esRuta) URL.revokeObjectURL(url);
  }
}

export function idDispositivo(): string {
  const CLAVE = "cdb_dispositivo";
  let id = localStorage.getItem(CLAVE);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(CLAVE, id);
  }
  return id;
}
