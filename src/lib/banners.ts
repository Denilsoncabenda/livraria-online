import { prisma } from "./prisma";
import { HeroSlide, DEFAULT_SLIDES } from "./types/banners";

export * from "./types/banners";

const BANNERS_KEY = "HERO_BANNERS";

/**
 * Retorna os banners da vitrine principal:
 * 1. Tenta buscar no banco de dados (Prisma SystemSetting)
 * 2. Usa defaults de código quando ainda não há configuração
 */
export async function getStoredBanners(): Promise<HeroSlide[]> {
  try {
    const record = await prisma.systemSetting.findUnique({
      where: { key: BANNERS_KEY },
    });
    if (record?.value) {
      const parsed = JSON.parse(record.value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Defaults de código mantêm a página disponível durante o arranque.
  }

  return DEFAULT_SLIDES;
}

/** Persiste banners na base de dados; não lê nem escreve JSON local. */
export async function saveStoredBanners(slides: HeroSlide[]): Promise<void> {
  const jsonValue = JSON.stringify(slides);

  await prisma.systemSetting.upsert({
    where: { key: BANNERS_KEY },
    update: { value: jsonValue },
    create: { key: BANNERS_KEY, value: jsonValue },
  });
}
