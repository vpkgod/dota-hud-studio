// Готовый PNG по силуэту оригинала: превью и мод используют одни и те же пиксели.
export async function shapeImage(sourceUrl, maskUrl) {
  async function load(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('image');
    return createImageBitmap(await response.blob());
  }
  const [source, mask] = await Promise.all([load(sourceUrl), load(maskUrl)]);
  try {
    const canvas = Object.assign(document.createElement('canvas'), { width: mask.width, height: mask.height });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(mask, 0, 0);
    const { data } = context.getImageData(0, 0, mask.width, mask.height);
    let left = mask.width, top = mask.height, right = -1, bottom = -1;
    for (let y = 0; y < mask.height; y += 1) {
      for (let x = 0; x < mask.width; x += 1) {
        // Едва заметная тень не должна увеличивать область, в которую растягиваем картинку.
        if (data[(y * mask.width + x) * 4 + 3] < 16) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) throw new Error('empty mask');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, left, top, right - left + 1, bottom - top + 1);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('png')), 'image/png'));
  } finally {
    source.close(); mask.close();
  }
}
