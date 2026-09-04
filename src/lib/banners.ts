import { prisma } from "./prisma";
import { HeroSlide, DEFAULT_SLIDES } from "./types/banners";
import fs from "fs";
import path from "path";

export * from "./types/banners";

const BANNERS_KEY = "HERO_BANNERS";
const BANNERS_FILE_PATH = path.join(process.cwd(), "storage", "hero-banners.json");

/**
 * Retorna os banners da vitrine principal:
 * 1. Tenta buscar no banco de dados (Prisma SystemSetting)
 * 2. Fallback para arquivo local (desenvolvimento) ou DEFAULT_SLIDES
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
  } catch (err) {
    // Fallback gracioso caso o banco esteja indisponível ou tabela inicializando
  }

  // Fallback para arquivo em dev
  try {
    if (fs.existsSync(BANNERS_FILE_PATH)) {
      const data = fs.readFileSync(BANNERS_FILE_PATH, "utf-8");
      return JSON.parse(data);
    }
  } catch {
    // Ignora erro de arquivo
  }

  return DEFAULT_SLIDES;
}

/**
 * Salva os banners da vitrine principal:
 * 1. Persiste de forma segura e durável no banco de dados
 * 2. Tenta espelhar no arquivo em desenvolvimento (se filesystem for gravável)
 */
export async function saveStoredBanners(slides: HeroSlide[]): Promise<void> {
  const jsonValue = JSON.stringify(slides);

  // 1. Salvar no banco de dados (funciona na Vercel e em qualquer cloud)
  await prisma.systemSetting.upsert({
    where: { key: BANNERS_KEY },
    update: { value: jsonValue },
    create: { key: BANNERS_KEY, value: jsonValue },
  });

  // 2. Backup opcional em arquivo (apenas se o filesystem permitir)
  try {
    const dir = path.dirname(BANNERS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(BANNERS_FILE_PATH, JSON.stringify(slides, null, 2), "utf-8");
  } catch {
    // Na Vercel (read-only filesystem), a escrita no arquivo falha silenciosamente
    // enquanto o banco de dados preserva tudo com segurança.
  }
}
