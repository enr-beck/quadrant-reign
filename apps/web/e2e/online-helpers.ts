import { expect, type Page } from '@playwright/test';

export const E2E_PASSWORD = 'e2e-passwort';

let counter = 0;
/** Eindeutiger Benutzername (3–20 Zeichen) je Testlauf, Projekt und Aufruf */
export function uniqueUsername(prefix: string): string {
  counter += 1;
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1296).toString(36)}${counter}`;
  return `${prefix.replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 10)}_${suffix}`.slice(0, 20);
}

interface RegisterOptions {
  username?: string;
  /** Name des Imperiums */
  empire: string;
  /** angezeigter Name der Rasse, z. B. „Terraner“ */
  race?: string;
  server?: string;
  /** Smartphone: tippen statt klicken */
  touch?: boolean;
  /** Zusätzliche Eingaben vor „Imperium gründen“, z. B. das Wappen (Phase 67) */
  beforeFound?: (page: Page) => Promise<void>;
}

/** Startbildschirm → Online → Konto anlegen → Imperium gründen; wartet auf „● online“. Liefert den Benutzernamen. */
export async function registerOnline(page: Page, options: RegisterOptions): Promise<string> {
  const username = options.username ?? uniqueUsername(options.empire);
  const press = (name: string, exact = true) => {
    const button = page.getByRole('button', { name, exact });
    return options.touch ? button.tap() : button.click();
  };
  await press('Online');
  await press('Registrieren');
  await page.getByLabel('Benutzername').fill(username);
  await page.getByLabel('Passwort').fill(E2E_PASSWORD);
  if (options.server) await page.getByLabel('Server').fill(options.server);
  await press('Konto anlegen');
  await expect(page.getByText(`Angemeldet als ${username}`)).toBeVisible();
  await page.getByLabel('Name deines Imperiums').fill(options.empire);
  if (options.race) await page.getByText(options.race, { exact: true }).click();
  if (options.beforeFound) await options.beforeFound(page);
  await press('Imperium gründen');
  await expect(page.getByText('● online')).toBeVisible();
  return username;
}
