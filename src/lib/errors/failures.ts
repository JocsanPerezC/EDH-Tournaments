/** Qué fallos merecen avisarse. Lo previsto (validaciones, sin conexión) solo haría ruido. */

export type RequestFailure = { message: string };

/** Respuestas de la base que la app espera y ya le explica a la persona. */
const EXPECTED_CODES = new Set([
  'P0001', // Reglas propias: `raise exception` en las funciones.
  '23503', // Algo todavía en uso (una sede con eventos).
  '23505', // Repetido (un apodo ocupado).
  '22P02', // Un enlace con un identificador mal escrito.
  'PGRST116', // Se pidió una fila y no existe.
]);

/** Describe una respuesta fallida de Supabase, o `undefined` si es un fallo previsto. */
export function requestFailure(
  method: string,
  url: string,
  status: number,
  body: string,
): RequestFailure | undefined {
  const { pathname } = new URL(url);
  // El propio aviso: reportarlo entraría en un bucle.
  if (status < 400 || pathname.endsWith('/rpc/report_app_error')) return undefined;
  let detail: { code?: unknown; message?: unknown; msg?: unknown; error?: unknown } = {};
  try {
    detail = (JSON.parse(body) as typeof detail | null) ?? {};
  } catch {
    // Sin JSON (una página de error del servidor): alcanza con el estado.
  }
  const code = String(detail.code ?? '');
  const text = String(detail.message ?? detail.msg ?? detail.error ?? '');
  // 429: límite de correos o de intentos, que puede dejar gente sin poder registrarse.
  if (status < 500 && status !== 429) {
    // En Auth y en las funciones, un 4xx es una validación (contraseña incorrecta, por ejemplo).
    if (!/^\/(rest|storage)\//.test(pathname) || status === 401) return undefined;
    if (EXPECTED_CODES.has(code)) return undefined;
    // Límites que la base explica con su propio mensaje, y publicar algo oculto por administración.
    if (code === '23514' && !/violates check constraint/.test(text)) return undefined;
    if (code === '23514' && /_hidden_check/.test(text)) return undefined;
  }
  return {
    message: [`${method} ${pathname} → ${status}`, [code, text].filter(Boolean).join(' ')]
      .filter(Boolean)
      .join(': '),
  };
}

/** `fetch` que avisa de las respuestas fallidas inesperadas, sin alterar lo que recibe la app. */
export function watchedFetch(onFailure: (failure: RequestFailure) => void): typeof fetch {
  return async (input, init) => {
    const response = await fetch(input, init);
    if (!response.ok)
      void response
        .clone()
        .text()
        .catch(() => '')
        .then((body) => {
          const request = input instanceof Request ? input : undefined;
          const failure = requestFailure(
            init?.method ?? request?.method ?? 'GET',
            request?.url ?? String(input),
            response.status,
            body,
          );
          if (failure) onFailure(failure);
        })
        .catch(() => undefined);
    return response;
  };
}

/** Fallos sueltos del navegador que no son de la app: red, extensiones y avisos inofensivos. */
export function isNoise(error: unknown): boolean {
  // Supabase rechaza con objetos; si importan, ya los avisó watchedFetch.
  if (!(error instanceof Error)) return true;
  return (
    error.name === 'AbortError' ||
    /ResizeObserver loop|^Script error|Failed to fetch|NetworkError|Load failed|dynamically imported module|Importing a module script failed/i.test(
      error.message,
    ) ||
    /(chrome|moz|safari-web)-extension:\/\//.test(error.stack ?? '')
  );
}

/** Navegador y sistema en pocas palabras, sin guardar el identificador completo. */
export function describeBrowser(userAgent: string): string {
  const find = (options: [RegExp, string][]) =>
    options.find(([pattern]) => pattern.test(userAgent))?.[1];
  const browser = find([
    [/FBAN|FBAV|Instagram/, 'Facebook/Instagram'],
    [/Edg/, 'Edge'],
    [/OPR|Opera/, 'Opera'],
    [/SamsungBrowser/, 'Samsung Internet'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ]);
  const system = find([
    [/iPhone|iPad/, 'iOS'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/Mac OS/, 'macOS'],
    [/Linux/, 'Linux'],
  ]);
  return [browser, system].filter(Boolean).join(' · ');
}
