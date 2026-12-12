/**
 * Content-Security-Policy des Web-Clients (Phase 107). GitHub Pages kann keine eigenen HTTP-Header setzen, deshalb
 * steht die Richtlinie als `<meta http-equiv>` in der gebauten `index.html`. Nur im Build: Der Dev-Server von Vite
 * braucht Inline-Skripte (React Refresh) und `eval`.
 *
 * Erlaubt ist nur, was das Spiel braucht: eigene Skripte, Styles, Bilder (WebP, Icons, `data:` für SVG-Hintergründe,
 * `blob:` für Downloads), Service Worker und Manifest vom eigenen Ursprung sowie die WebSocket-Verbindung zum
 * Spielserver aus `VITE_GAME_SERVER_URL`. `frame-ancestors` wirkt im Meta-Tag nicht; das Einbetten in fremde Seiten
 * lässt sich auf GitHub Pages deshalb nicht verbieten.
 */
import type { Plugin } from 'vite';

export interface CspOptions {
  /** Adresse des Spielservers (`VITE_GAME_SERVER_URL`), z. B. `wss://game.example.com` */
  gameServerUrl?: string;
  /** Serverauswahl im Client (`VITE_SERVER_SELECTION`, nur Tests): dann jede WebSocket-Adresse erlauben */
  serverSelection?: boolean;
}

/** Ursprung der Serveradresse (`wss://host:port`), ohne Pfad; ungültige oder Nicht-WebSocket-Adressen fallen weg */
export function gameServerOrigin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy(options: CspOptions = {}): string {
  const connect = ["'self'"];
  if (options.serverSelection) connect.push('ws:', 'wss:');
  else {
    const origin = gameServerOrigin(options.gameServerUrl);
    if (origin) connect.push(origin);
  }
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': connect,
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

/** Meta-Tags für index.html: Richtlinie und Referrer (die Spieladresse geht nicht an fremde Seiten) */
export function cspMetaTags(options: CspOptions = {}): string {
  return [
    `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(options)}" />`,
    '<meta name="referrer" content="no-referrer" />',
  ].join('\n    ');
}

export function contentSecurityPolicyPlugin(options: CspOptions): Plugin {
  return {
    name: 'quadrant-reign-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Direkt hinter <meta charset>: Die Richtlinie gilt nur für Elemente, die nach ihr stehen, Vite setzt die
        // Skripte und Stylesheets aber schon vorher in den <head>.
        const charset = /<meta charset="[^"]*"\s*\/?>/i.exec(html);
        if (!charset) throw new Error('index.html: <meta charset> fehlt, die Content-Security-Policy hat keinen Platz');
        const end = charset.index + charset[0].length;
        return `${html.slice(0, end)}\n    ${cspMetaTags(options)}${html.slice(end)}`;
      },
    },
  };
}
