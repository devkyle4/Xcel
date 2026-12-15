import { useEffect, useRef } from 'react';

/** Cloudflare's documented test site key (always passes) for local development. */
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** The standard widget is a fixed 300px wide; below that, use the 150px compact one. */
const NORMAL_WIDGET_WIDTH = 300;

interface TurnstileApi {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptLoading: Promise<void> | undefined;
function loadScript(): Promise<void> {
  scriptLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Turnstile could not be loaded'));
    document.head.appendChild(script);
  });
  return scriptLoading;
}

/**
 * Cloudflare Turnstile security check. Calls `onToken` with a token when the
 * check passes, and with null when it expires. Change `resetKey` to get a
 * fresh token (tokens can be used once).
 */
export function Turnstile({
  onToken,
  resetKey,
}: {
  onToken: (token: string | null) => void;
  resetKey: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const callback = useRef(onToken);
  useEffect(() => {
    callback.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !container.current || !window.turnstile) return;
        const available = container.current.parentElement?.clientWidth ?? NORMAL_WIDGET_WIDTH;
        widgetId.current = window.turnstile.render(container.current, {
          sitekey: SITE_KEY,
          size: available < NORMAL_WIDGET_WIDTH ? 'compact' : 'normal',
          callback: (token: string) => callback.current(token),
          'expired-callback': () => callback.current(null),
          'error-callback': () => callback.current(null),
        });
      })
      .catch(() => callback.current(null));
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetKey > 0 && widgetId.current && window.turnstile)
      window.turnstile.reset(widgetId.current);
  }, [resetKey]);

  // The widget draws inside its own frame; this ring shows keyboard focus on it too.
  return (
    <div
      ref={container}
      className="inline-block rounded-md focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-blue-700"
    />
  );
}
