import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DATA_DIR } from "@/lib/data-dir";

const FAVORITES_PATH = join(DATA_DIR, "favorites.json");

export function isValidHandle(value: string): boolean {
  return /^[a-z0-9._]{1,30}$/.test(value);
}

export async function readFavorites(): Promise<string[]> {
  try {
    const saved: unknown = JSON.parse(await readFile(FAVORITES_PATH, "utf8"));
    return Array.isArray(saved)
      ? saved.filter((v): v is string => typeof v === "string" && isValidHandle(v))
      : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

export async function setFavorite(
  username: string,
  saved: boolean,
): Promise<string[]> {
  const others = (await readFavorites()).filter((v) => v !== username);
  const next = saved ? [...others, username] : others;
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(`${FAVORITES_PATH}.tmp`, `${JSON.stringify(next)}\n`, "utf8");
  await rename(`${FAVORITES_PATH}.tmp`, FAVORITES_PATH);
  return next;
}
