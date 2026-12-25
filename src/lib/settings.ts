import { prisma } from "./prisma";
import { PlatformSettings, DEFAULT_SETTINGS } from "./types/settings";

export * from "./types/settings";

const SETTINGS_KEY = "PLATFORM_SETTINGS";

/**
 * Retorna as configurações gerais da loja:
 * 1. Tenta buscar no banco de dados (Prisma SystemSetting)
 * 2. Usa defaults de código quando ainda não há configuração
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
  } catch {
    // Defaults de código mantêm a página disponível durante o arranque.
  }

  return DEFAULT_SETTINGS;
}

/** Reads the catalog visibility flag fail-closed when the settings store is unavailable. */
export async function getCatalogPublicSetting(): Promise<boolean> {
  try {
    const record = await prisma.systemSetting.findUnique({
      where: { key: SETTINGS_KEY },
      select: { value: true },
    });
    if (!record?.value) return DEFAULT_SETTINGS.catalogPublic;

    const parsed = JSON.parse(record.value);
    return typeof parsed.catalogPublic === "boolean"
      ? parsed.catalogPublic
      : DEFAULT_SETTINGS.catalogPublic;
  } catch {
    return false;
  }
}

/** Persiste configurações na base de dados; não lê nem escreve JSON local. */
export async function saveStoredSettings(settings: PlatformSettings): Promise<void> {
  const jsonValue = JSON.stringify(settings);

  await prisma.systemSetting.upsert({
    where: { key: SETTINGS_KEY },
    update: { value: jsonValue },
    create: { key: SETTINGS_KEY, value: jsonValue },
  });
}
