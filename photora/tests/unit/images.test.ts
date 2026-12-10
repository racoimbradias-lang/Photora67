import { test } from "node:test";
import assert from "node:assert/strict";
import { extFromMime, mimeFromKey, sniffImage } from "../../src/lib/images.ts";

test("reconhece JPEG, PNG e WebP pela assinatura do arquivo", () => {
  assert.deepEqual(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), { mime: "image/jpeg", ext: "jpg" });
  assert.deepEqual(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), { mime: "image/png", ext: "png" });
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBP")]);
  assert.deepEqual(sniffImage(webp), { mime: "image/webp", ext: "webp" });
});

test("rejeita conteúdo que não é imagem, mesmo com nome de imagem", () => {
  assert.equal(sniffImage(Buffer.from("<html><script>alert(1)</script>")), null);
  assert.equal(sniffImage(Buffer.from([0xff, 0xd8])), null);
  assert.equal(sniffImage(Buffer.from("RIFF0000AVI ")), null);
  assert.equal(sniffImage(Buffer.alloc(0)), null);
});

test("extensão a partir do tipo confirmado", () => {
  assert.equal(extFromMime("image/png"), "png");
  assert.equal(extFromMime("application/x-desconhecido"), "bin");
});

test("mime a partir da chave guardada", () => {
  assert.equal(mimeFromKey("u/avatar-1.png"), "image/png");
  assert.equal(mimeFromKey("u/avatar-1.webp"), "image/webp");
  assert.equal(mimeFromKey("u/avatar-1.jpg"), "image/jpeg");
});
