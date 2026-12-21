/**
 * Client-side image compression before upload: phone cameras produce 4-12 MB photos,
 * Gemini only needs ~1600px. This cuts upload time on mobile data dramatically.
 */
export async function compressImage(file: Blob, maxSize = 1600, quality = 0.85): Promise<File> {
  const name = file instanceof File ? file.name.replace(/\.\w+$/, '') : 'capture';
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d context');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('toBlob failed');
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
  } catch {
    // Unsupported format (e.g. HEIC on some browsers) - upload original.
    return file instanceof File ? file : new File([file], `${name}.jpg`, { type: file.type || 'image/jpeg' });
  }
}
