import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";

const ROOT = path.resolve(process.env.STORAGE_DIR ?? "./storage");

// Impede caminhos que saiam da pasta de armazenamento.
function safePath(key: string) {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Caminho de arquivo inválido.");
  return full;
}

export async function saveFile(key: string, data: Buffer) {
  const full = safePath(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data, { flag: "wx" });
}

// async: um caminho inválido vira rejeição (capturada pelo .catch das rotas), não erro síncrono.
export const readStored = async (key: string) => readFile(safePath(key));

export async function removeStored(key: string) {
  try {
    await unlink(safePath(key));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
}
