import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "fs/promises";
import { tmpdir } from "os";
import path from "path";

// O módulo lê STORAGE_DIR ao ser carregado, então ele é importado depois de definir a pasta.
let storage: typeof import("../../src/lib/storage.ts");
before(async () => {
  process.env.STORAGE_DIR = await mkdtemp(path.join(tmpdir(), "photora-test-"));
  storage = await import("../../src/lib/storage.ts");
});

test("salva e lê o mesmo conteúdo", async () => {
  const data = Buffer.from([1, 2, 3, 4]);
  await storage.saveFile("usuario/foto.jpg", data);
  assert.deepEqual(await storage.readStored("usuario/foto.jpg"), data);
});

test("não deixa a chave sair da pasta de armazenamento", async () => {
  await assert.rejects(storage.saveFile("../fora.txt", Buffer.from("x")), /inválido/);
  await assert.rejects(storage.readStored("../../etc/passwd"), /inválido/);
});

test("remover arquivo inexistente não dá erro", async () => {
  await storage.removeStored("nao/existe.jpg");
});

test("não sobrescreve arquivo existente", async () => {
  await storage.saveFile("dup/a.png", Buffer.from("1"));
  await assert.rejects(storage.saveFile("dup/a.png", Buffer.from("2")));
});
