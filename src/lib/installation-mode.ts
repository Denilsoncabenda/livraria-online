export type InstallationMode = "auto" | "locked";
export const FIRST_ADMIN_BOOTSTRAP_KEY = "FIRST_ADMIN";

export function parseInstallationMode(value: string | undefined): InstallationMode | null {
  if (value === undefined || value === "" || value === "auto") return "auto";
  if (value === "locked") return "locked";
  return null;
}

/** Fail closed until the committed bootstrap marker is visible. */
export async function isInstallationAuthenticationEnabled(
  hasBootstrapMarker: () => Promise<boolean>,
  configuredMode = process.env.INSTALLATION_MODE,
): Promise<boolean> {
  const mode = parseInstallationMode(configuredMode);
  if (mode !== "auto") return false;

  try {
    return await hasBootstrapMarker();
  } catch {
    return false;
  }
}

