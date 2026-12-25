export type SniffedKind = "jpeg" | "png" | "gif" | "webp" | "pdf" | "mp4" | "webm" | "quicktime";

export const KIND_MIME: Record<SniffedKind, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
  quicktime: "video/quicktime",
};

const KIND_EXT: Record<SniffedKind, readonly string[]> = {
  jpeg: ["jpg", "jpeg"],
  png: ["png"],
  gif: ["gif"],
  webp: ["webp"],
  pdf: ["pdf"],
  mp4: ["mp4"],
  webm: ["webm"],
  quicktime: ["mov"],
};

export const PHOTO_DEPOSIT_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const REPORT_DEPOSIT_MIMES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
export const DOCUMENT_DEPOSIT_MIMES = REPORT_DEPOSIT_MIMES;
export const MEDIA_DEPOSIT_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

const BLOCKED_EXT = new Set([
  "svg",
  "svgz",
  "html",
  "htm",
  "xhtml",
  "xml",
  "js",
  "mjs",
  "cjs",
  "php",
  "phtml",
  "exe",
  "sh",
  "bat",
  "cmd",
  "com",
  "dll",
  "jar",
  "wasm",
]);

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...Array.from(bytes.slice(start, start + length)));
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((value, index) => bytes[index] === value);
}

export function fileExtension(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  const trimmed = base.replace(/^\.+/, "");
  const dot = trimmed.lastIndexOf(".");
  if (dot <= 0) return "";
  return trimmed.slice(dot + 1).toLowerCase();
}

export function sniffFileKind(bytes: Uint8Array): SniffedKind | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return "gif";
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "webm";
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (brand === "qt  ") return "quicktime";
    if (
      ["isom", "iso2", "iso3", "iso4", "iso5", "iso6", "mp41", "mp42", "mp71", "avc1", "dash", "mmp4", "MSNV", "M4V "].includes(
        brand,
      )
    ) {
      return "mp4";
    }
    const compat = ascii(bytes, 8, Math.min(24, bytes.length - 8));
    if (compat.includes("qt")) return "quicktime";
    if (compat.includes("mp4") || compat.includes("isom") || compat.includes("iso2")) return "mp4";
  }
  return null;
}

function looksLikeMarkup(bytes: Uint8Array): boolean {
  const head = ascii(bytes, 0, Math.min(bytes.length, 96)).trimStart().toLowerCase();
  return (
    head.startsWith("<svg") ||
    head.startsWith("<html") ||
    head.startsWith("<!doctype") ||
    head.startsWith("<script") ||
    head.startsWith("<?php") ||
    head.startsWith("<?xml")
  );
}

export function unsafeUploadReason(
  bytes: Uint8Array,
  fileName: string,
  claimedMime: string,
  allowedMimes: ReadonlySet<string>,
): string | null {
  if (!bytes.length) return `${fileName} est vide.`;
  if (looksLikeMarkup(bytes)) return `Format non autorisé : ${fileName}.`;

  const ext = fileExtension(fileName);
  if (!ext || BLOCKED_EXT.has(ext)) return `Format non autorisé : ${fileName}.`;

  const kind = sniffFileKind(bytes);
  if (!kind) return `Format non accepté : ${fileName}. Le contenu ne correspond pas à un fichier autorisé.`;

  const mime = KIND_MIME[kind];
  if (!allowedMimes.has(mime)) {
    return `Format non autorisé : ${fileName}.`;
  }

  if (!KIND_EXT[kind].includes(ext)) {
    return `L’extension de ${fileName} ne correspond pas au fichier.`;
  }

  const claimed = claimedMime.trim().toLowerCase();
  const normalizedClaim =
    claimed === "image/jpg" || claimed === "image/pjpeg"
      ? "image/jpeg"
      : claimed === "image/x-png"
        ? "image/png"
        : claimed;
  if (normalizedClaim && normalizedClaim !== "application/octet-stream" && normalizedClaim !== mime) {
    return `Le type déclaré de ${fileName} ne correspond pas au fichier.`;
  }

  return null;
}

export function sniffedMime(bytes: Uint8Array): string | null {
  const kind = sniffFileKind(bytes);
  return kind ? KIND_MIME[kind] : null;
}
