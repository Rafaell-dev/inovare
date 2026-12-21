const MAX_FILE_BYTES = 512 * 1024; // 512 KB
const MAX_WIDTH_PX = 600;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Não foi possível ler o arquivo de imagem."));
      }
    };
    reader.onerror = () =>
      reject(new Error("Erro ao ler o arquivo selecionado."));
    reader.readAsDataURL(file);
  });
}

function rasterizeToPng(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || img.width || 300;
      const natH = img.naturalHeight || img.height || 100;
      const scale = natW > MAX_WIDTH_PX ? MAX_WIDTH_PX / natW : 1;
      const targetW = Math.max(1, Math.round(natW * scale));
      const targetH = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Não foi possível processar a imagem neste navegador."));
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () =>
      reject(new Error("Arquivo de imagem inválido ou corrompido."));
    img.src = src;
  });
}

/**
 * Valida e normaliza a logomarca enviada pelo usuário para PNG ou JPEG base64
 * seguro (compatível com `docx` ImageRun e protegido contra XSS em SVG).
 */
export async function processLogoFile(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Formato inválido. Envie PNG, JPG, WebP ou SVG.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("A imagem deve ter no máximo 500 KB.");
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  // WebP e SVG sempre são rasterizados para PNG (segurança + suporte nativo docx)
  if (file.type === "image/webp" || file.type === "image/svg+xml") {
    const png = await rasterizeToPng(rawDataUrl);
    if (png.length > 800_000) {
      throw new Error("A imagem processada ficou muito grande. Tente uma menor.");
    }
    return png;
  }

  // PNG/JPEG: redimensiona apenas se ultrapassar largura máxima
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || img.width || 0;
      if (natW > MAX_WIDTH_PX) {
        rasterizeToPng(rawDataUrl).then(resolve).catch(reject);
      } else {
        if (rawDataUrl.length > 800_000) {
          rasterizeToPng(rawDataUrl).then(resolve).catch(reject);
        } else {
          resolve(rawDataUrl);
        }
      }
    };
    img.onerror = () =>
      reject(new Error("Arquivo de imagem inválido ou corrompido."));
    img.src = rawDataUrl;
  });
}
