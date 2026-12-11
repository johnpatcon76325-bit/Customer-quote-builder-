export async function compressImage(file: File): Promise<{ dataUrl: string; byteLength: number; contentType: "image/jpeg" }> {
  const bitmap = await createImageBitmap(file)
  try {
    const maxEdge = 1600
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Could not read that photo.")
    context.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72))
    if (!blob) throw new Error("Could not compress that photo.")
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error("Could not read that photo."))
      reader.readAsDataURL(blob)
    })
    return { dataUrl, byteLength: blob.size, contentType: "image/jpeg" }
  } finally {
    bitmap.close()
  }
}
