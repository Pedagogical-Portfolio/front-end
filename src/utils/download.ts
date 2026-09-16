// Sem <a href> direto: os endpoints de arquivo exigem o header de
// autenticação, então o blob precisa ser buscado via fetch (apiDownload)
// antes de virar um link de download.
export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
