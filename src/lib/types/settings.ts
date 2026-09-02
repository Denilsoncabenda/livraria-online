export interface PlatformSettings {
  storeName: string;
  currencySymbol: string;
  catalogPublic: boolean;
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  storeName: "Livraria Online",
  currencySymbol: "Kz",
  catalogPublic: true,
};
