import { prisma } from "./prisma";
import { PlatformSettings, DEFAULT_SETTINGS } from "./types/settings";
import fs from "fs";
import path from "path";

export * from "./types/settings";

const SETTINGS_KEY = "PLATFORM_SETTINGS";
const SETTINGS_FILE_PATH = path.join(process.cwd(), "storage", "platform-settings.json");

/**
 * Retorna as configurações gerais da loja:
 * 1. Tenta buscar no banco de dados (Prisma SystemSetting)
 * 2. Fallback para arquivo local ou DEFAULT_SETTINGS
 */
export async function getStoredSettings(): Promise<PlatformSettings> {
  try {
    const record = await prisma.systemSetting.findUnique({
      where: { key: SETTINGS_KEY },
    });
    if (record?.value) {
      const parsed = JSON.parse(record.value);
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
  } catch (err) {
    // Fallback silencioso
  }

  // Fallback para arquivo
  try {
    if (fs.existsSync(SETTINGS_FILE_PATH)) {
      const data = fs.readFileSync(SETTINGS_FILE_PATH, "utf-8");
      return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
    }
  } catch {
    // Ignora erro de arquivo
  }

  return DEFAULT_SETTINGS;
}

/**
 * Salva as configurações gerais da plataforma no banco de dados:
 * Funciona de forma resiliente tanto na nuvem (Vercel) quanto em localhost.
 */
export async function saveStoredSettings(settings: PlatformSettings): Promise<void> {
  const jsonValue = JSON.stringify(settings);

  // 1. Salvar no banco de dados
  await prisma.systemSetting.upsert({
    where: { key: SETTINGS_KEY },
    update: { value: jsonValue },
    create: { key: SETTINGS_KEY, value: jsonValue },
  });

  // 2. Backup opcional em arquivo se permitido pelo ambiente
  try {
    const dir = path.dirname(SETTINGS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(settings, null, 2), "utf-8");
  } catch {
    // Na Vercel, o banco cuida de tudo
  }
}
