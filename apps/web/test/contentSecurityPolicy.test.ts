import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, contentSecurityPolicyPlugin, gameServerOrigin } from '../build/contentSecurityPolicy';

function directive(csp: string, name: string): string[] {
  const found = csp.split('; ').find((d) => d.startsWith(`${name} `));
  return found ? found.split(' ').slice(1) : [];
}

describe('Content-Security-Policy (Phase 107)', () => {
  it('erlaubt nur den eigenen Ursprung und den Spielserver', () => {
    const csp = contentSecurityPolicy({ gameServerUrl: 'wss://game.example.com/ws' });
    expect(directive(csp, 'connect-src')).toEqual(["'self'", 'wss://game.example.com']);
    expect(directive(csp, 'script-src')).toEqual(["'self'"]);
    expect(directive(csp, 'style-src')).toEqual(["'self'"]);
    expect(directive(csp, 'object-src')).toEqual(["'none'"]);
    expect(directive(csp, 'base-uri')).toEqual(["'none'"]);
    expect(csp).not.toContain('unsafe');
  });

  it('übernimmt nur WebSocket-Adressen als Ursprung', () => {
    expect(gameServerOrigin('ws://localhost:8788')).toBe('ws://localhost:8788');
    expect(gameServerOrigin('wss://a.example:9000/pfad?x=1')).toBe('wss://a.example:9000');
    expect(gameServerOrigin('https://a.example')).toBeNull();
    expect(gameServerOrigin('kein url')).toBeNull();
    expect(gameServerOrigin(undefined)).toBeNull();
    expect(directive(contentSecurityPolicy({ gameServerUrl: "x'; script-src *" }), 'connect-src')).toEqual(["'self'"]);
  });

  it('erlaubt mit Serverauswahl (Tests) jede WebSocket-Adresse', () => {
    expect(directive(contentSecurityPolicy({ serverSelection: true }), 'connect-src')).toEqual(["'self'", 'ws:', 'wss:']);
  });

  it('setzt die Richtlinie direkt hinter <meta charset>, vor alle Skripte', () => {
    const plugin = contentSecurityPolicyPlugin({ gameServerUrl: 'wss://game.example.com' });
    const hook = plugin.transformIndexHtml as { handler: (html: string) => string };
    const html = '<head>\n    <meta charset="UTF-8" />\n    <script type="module" src="./a.js"></script>\n</head>';
    const out = hook.handler(html);
    const meta = out.indexOf('http-equiv="Content-Security-Policy"');
    expect(meta).toBeGreaterThan(out.indexOf('charset'));
    expect(meta).toBeLessThan(out.indexOf('<script'));
    expect(out).toContain('<meta name="referrer" content="no-referrer" />');
    expect(() => hook.handler('<head></head>')).toThrow();
  });
});
