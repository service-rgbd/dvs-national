import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isAllowedCorsOrigin } from "./auth-cookies";
import { DOCUMENT_DEPOSIT_MIMES, unsafeUploadReason } from "./file-signature";
import { contentDisposition, safeDownloadFileName } from "./http-download";
import { findTransition } from "./workflow";
import { findMediaTransition } from "./media-workflow";

describe("CORS — origines", () => {
  it("autorise l'origine configurée par défaut de développement", () => {
    assert.equal(isAllowedCorsOrigin("http://localhost:26270"), true);
  });

  it("refuse une origine tierce", () => {
    assert.equal(isAllowedCorsOrigin("https://evil.example"), false);
  });

  it("autorise une requête sans Origin (clients hors navigateur)", () => {
    assert.equal(isAllowedCorsOrigin(undefined), true);
  });
});

describe("téléversements documents", () => {
  const pdf = Buffer.from("%PDF-1.4 test");
  const html = Buffer.from("<html><script>alert(1)</script></html>");

  it("accepte un PDF dont l'extension et le type correspondent", () => {
    assert.equal(unsafeUploadReason(pdf, "note.pdf", "application/pdf", DOCUMENT_DEPOSIT_MIMES), null);
  });

  it("refuse un HTML déguisé en PDF", () => {
    assert.ok(unsafeUploadReason(html, "note.pdf", "application/pdf", DOCUMENT_DEPOSIT_MIMES));
  });

  it("refuse une extension exécutable", () => {
    assert.ok(unsafeUploadReason(pdf, "note.exe", "application/pdf", DOCUMENT_DEPOSIT_MIMES));
  });
});

describe("en-têtes de téléchargement", () => {
  it("retire les retours ligne et guillemets du nom de fichier", () => {
    assert.equal(safeDownloadFileName('a"\r\nb.pdf'), "a___b.pdf");
    assert.match(contentDisposition('rapport.pdf', "attachment"), /^attachment; filename="/);
  });
});

describe("transitions de workflow", () => {
  it("interdit d'approuver une demande encore en brouillon", () => {
    assert.equal(findTransition("approve", "draft"), undefined);
  });

  it("autorise la DVS à publier un média déjà validé", () => {
    const rule = findMediaTransition("publish", "approved");
    assert.ok(rule);
    assert.equal(rule?.to, "published");
  });

  it("interdit de republier un média déjà publié", () => {
    assert.equal(findMediaTransition("publish", "published"), undefined);
  });
});
