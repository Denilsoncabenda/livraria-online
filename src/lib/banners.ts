import fs from "fs";
import path from "path";
import { HeroSlide, DEFAULT_SLIDES } from "./types/banners";

export * from "./types/banners";

const BANNERS_FILE_PATH = path.join(process.cwd(), "storage", "hero-banners.json");

export function getStoredBanners(): HeroSlide[] {
  try {
    if (!fs.existsSync(path.dirname(BANNERS_FILE_PATH))) {
      fs.mkdirSync(path.dirname(BANNERS_FILE_PATH), { recursive: true });
    }
    if (fs.existsSync(BANNERS_FILE_PATH)) {
      const data = fs.readFileSync(BANNERS_FILE_PATH, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error("Erro ao ler hero-banners.json:", err);
  }
  return DEFAULT_SLIDES;
}

export function saveStoredBanners(slides: HeroSlide[]): void {
  if (!fs.existsSync(path.dirname(BANNERS_FILE_PATH))) {
    fs.mkdirSync(path.dirname(BANNERS_FILE_PATH), { recursive: true });
  }
  fs.writeFileSync(BANNERS_FILE_PATH, JSON.stringify(slides, null, 2), "utf-8");
}
