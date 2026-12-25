export function safeDownloadFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? "fichier";
  const cleaned = base.replace(/[\r\n"]/g, "_").trim();
  return cleaned.slice(0, 180) || "fichier";
}

export function contentDisposition(
  fileName: string,
  disposition: "attachment" | "inline",
): string {
  const safe = safeDownloadFileName(fileName);
  return `${disposition}; filename="${encodeURIComponent(safe)}"`;
}
