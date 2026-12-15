/** Сжимает фото в JPEG: длинная сторона не больше maxSide, чтобы файл был лёгким (лимит корзины 1 МБ). */
export async function shrinkToJpeg(file: File, maxSide = 1000, quality = 0.8): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bmp.width * k))
  canvas.height = Math.max(1, Math.round(bmp.height * k))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Не удалось обработать картинку')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality))
  if (!blob) throw new Error('Не удалось сжать картинку')
  return blob
}
