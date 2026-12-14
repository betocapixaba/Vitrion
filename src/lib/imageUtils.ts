/**
 * Shared image compression and local date helpers for due-date signage controls.
 */

export function getLocalTodayYYYYMMDD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Normalizes a date string (YYYY-MM-DD, ISO prefix, or DD/MM/YYYY) into YYYY-MM-DD.
 * Returns empty string if input cannot be parsed as a valid date.
 */
export function normalizeDateToYYYYMMDD(dateStr?: string | null): string {
  if (!dateStr) return '';
  const trimmed = String(dateStr).trim();
  if (!trimmed) return '';

  // Match YYYY-MM-DD or ISO YYYY-MM-DDTHH:mm...
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Match DD/MM/YYYY
  const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }

  return '';
}

/**
 * Compresses local images client-side when necessary so the Base64 payload
 * fits safely inside Firestore's 1MB document limit.
 */
export async function compressImageFileToDataUrl(file: File): Promise<string> {
  const MAX_RAW_BYTES = 550 * 1024;

  const readAsDataURL = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
      reader.readAsDataURL(f);
    });

  const rawDataUrl = await readAsDataURL(file);
  if (file.size <= MAX_RAW_BYTES) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxWidth = 1920;
      const maxHeight = 1080;
      let { width, height } = img;

      const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Não foi possível processar a imagem.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      let quality = 0.85;
      let output = canvas.toDataURL('image/jpeg', quality);
      while (output.length > 780 * 1024 && quality > 0.35) {
        quality -= 0.1;
        output = canvas.toDataURL('image/jpeg', quality);
      }
      resolve(output);
    };
    img.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
    img.src = rawDataUrl;
  });
}
