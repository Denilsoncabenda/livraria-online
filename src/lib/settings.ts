import fs from "fs";
import path from "path";
import { PlatformSettings, DEFAULT_SETTINGS } from "./types/settings";

export * from "./types/settings";

const SETTINGS_FILE_PATH = path.join(process.cwd(), "storage", "platform-settings.json");

export function getStoredSettings(): PlatformSettings {
  try {
    if (!fs.existsSync(path.dirname(SETTINGS_FILE_PATH))) {
      fs.mkdirSync(path.dirname(SETTINGS_FILE_PATH), { recursive: true });
    }
    if (fs.existsSync(SETTINGS_FILE_PATH)) {
      const data = fs.readFileSync(SETTINGS_FILE_PATH, "utf-8");
      return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
    }
  } catch (err) {
    console.error("Erro ao ler platform-settings.json:", err);
  }
  return DEFAULT_SETTINGS;
}

export function saveStoredSettings(settings: PlatformSettings): void {
  if (!fs.existsSync(path.dirname(SETTINGS_FILE_PATH))) {
    fs.mkdirSync(path.dirname(SETTINGS_FILE_PATH), { recursive: true });
  }
  fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(settings, null, 2), "utf-8");
}
