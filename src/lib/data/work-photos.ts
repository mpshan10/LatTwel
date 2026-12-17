export const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

export async function checkPhoto(file: File) {
  if (!photoTypes.includes(file.type) || !file.size || file.size > 5242880)
    throw new Error('Choose a JPEG, PNG or WebP photo up to 5 MB.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const ascii = String.fromCharCode(...bytes)
  const detected =
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      ? 'image/jpeg'
      : ascii.startsWith('\x89PNG\r\n\x1a\n')
        ? 'image/png'
        : ascii.startsWith('RIFF') && ascii.slice(8) === 'WEBP'
          ? 'image/webp'
          : ''
  if (detected !== file.type)
    throw new Error('The file contents do not match the photo format.')
  try {
    const image = await createImageBitmap(file)
    image.close()
  } catch {
    throw new Error('This photo cannot be opened. Choose another image.')
  }
}

// Only the application record carries status and notes. IndexedDB holds image bytes only.
export function previewPhoto(key: string, file?: File | null) {
  return new Promise<Blob | undefined>((resolve, reject) => {
    const failure = () =>
      reject(
        new Error(
          'Unable to access preview photo storage. Check browser permissions and available space.'
        )
      )
    const open = indexedDB.open('her-preview-photos', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('photos')
    open.onerror = failure
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction(
        'photos',
        file === undefined ? 'readonly' : 'readwrite'
      )
      const store = tx.objectStore('photos')
      const request =
        file === undefined
          ? store.get(key)
          : file === null
            ? store.delete(key)
            : store.add(file, key)
      tx.oncomplete = () =>
        resolve(file === undefined ? request.result : undefined)
      tx.onabort = failure
      db.close()
    }
  })
}
