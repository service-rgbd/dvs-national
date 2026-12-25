import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveDatabaseConnection } from "./ssl";

describe("TLS PostgreSQL — résolution de configuration", () => {
  it("désactive SSL pour une base locale de test", () => {
    const resolved = resolveDatabaseConnection(
      "postgresql://pnigvs_test:x@127.0.0.1:55435/pnigvs_preprod_test",
      { NODE_ENV: "development" },
    );
    assert.equal(resolved.local, true);
    assert.equal(resolved.ssl, false);
    assert.equal(resolved.sslMode, "disable");
  });

  it("active verify-full pour un hôte distant", () => {
    const resolved = resolveDatabaseConnection(
      "postgresql://app:x@ep-example.eu-central-1.aws.neon.tech/pnigvs?sslmode=require",
      { NODE_ENV: "production" },
    );
    assert.equal(resolved.local, false);
    assert.equal(resolved.sslMode, "verify-full");
    assert.equal(typeof resolved.ssl, "object");
    if (resolved.ssl) {
      assert.equal(resolved.ssl.rejectUnauthorized, true);
      assert.equal(resolved.ssl.servername, "ep-example.eu-central-1.aws.neon.tech");
    }
    assert.equal(resolved.connectionString.includes("sslmode="), false);
  });

  it("refuse no-verify même hors production", () => {
    assert.throws(
      () =>
        resolveDatabaseConnection(
          "postgresql://app:x@db.example.internal/pnigvs?sslmode=no-verify",
          { NODE_ENV: "development" },
        ),
      /validation TLS/,
    );
  });

  it("refuse une production distante sans TLS", () => {
    assert.throws(
      () =>
        resolveDatabaseConnection("postgresql://app:x@db.example.internal/pnigvs?sslmode=disable", {
          NODE_ENV: "production",
        }),
      /TLS/,
    );
  });

  it("refuse PNIGVS_DB_SSL_REJECT_UNAUTHORIZED=false", () => {
    assert.throws(
      () =>
        resolveDatabaseConnection("postgresql://app:x@db.example.internal/pnigvs", {
          NODE_ENV: "production",
          PNIGVS_DB_SSL_REJECT_UNAUTHORIZED: "false",
        }),
      /validation TLS/,
    );
  });
});
