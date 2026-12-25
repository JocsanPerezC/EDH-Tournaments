import { text } from './http.ts';

const unavailableLocation = 'Ubicación no disponible';

export type LoginAccessRow = {
  account_id: string;
  accessed_at: string;
  ip_address: string | null;
  country: string;
  city: string;
  browser: string;
  operating_system: string;
  device_type: string;
};
export type LoginAccess = {
  accessedAt: string;
  location: string;
  browser: string;
  operatingSystem: string;
  deviceType: string;
  maskedIp: string;
};

/** Columnas de un acceso que necesita `serializeLoginAccess`. */
export const loginAccessColumns =
  'account_id, accessed_at, ip_address, country, city, browser, operating_system, device_type';

export function clientIp(headers: Headers) {
  return (
    headers.get('cf-connecting-ip') ??
    headers.get('x-real-ip') ??
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    null
  );
}

function isPrivateIp(ip: string) {
  return (
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('127.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    ip.startsWith('fc') ||
    ip.startsWith('fd')
  );
}

export async function approximateLocation(ip: string | null) {
  if (!ip || isPrivateIp(ip)) return { country: unavailableLocation, city: unavailableLocation };
  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2_500),
    });
    const data = (await response.json()) as {
      success?: boolean;
      city?: string;
      country_code?: string;
    };
    if (!response.ok || !data.success || !text(data.city) || !text(data.country_code))
      throw new Error();
    return { country: text(data.country_code), city: text(data.city) };
  } catch {
    return { country: unavailableLocation, city: unavailableLocation };
  }
}

export function userAgentDetails(userAgent: string | null) {
  const value = userAgent ?? '';
  const browser = /Edg\//.test(value)
    ? 'Microsoft Edge'
    : /OPR\//.test(value)
      ? 'Opera'
      : /Firefox\//.test(value)
        ? 'Firefox'
        : /Chrome\//.test(value)
          ? 'Chrome'
          : /Safari\//.test(value)
            ? 'Safari'
            : 'Navegador no disponible';
  const operatingSystem = /Windows NT/.test(value)
    ? 'Windows'
    : /Android/.test(value)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(value)
        ? 'iOS'
        : /Mac OS X/.test(value)
          ? 'macOS'
          : /Linux/.test(value)
            ? 'Linux'
            : 'Sistema operativo no disponible';
  const deviceType = /iPad|Tablet/.test(value)
    ? 'Tableta'
    : /Mobi|Android/.test(value)
      ? 'Móvil'
      : value
        ? 'Escritorio'
        : 'Dispositivo no disponible';
  return { browser, operatingSystem, deviceType };
}

function maskedIp(ip: string | null) {
  if (!ip) return 'IP no disponible';
  const ipv4 = ip.split('.');
  if (ipv4.length === 4) return `${ipv4[0]}.${ipv4[1]}.xxx.xxx`;
  const ipv6 = ip.split(':').filter(Boolean);
  return ipv6.length ? `${ipv6.slice(0, 2).join(':')}:xxxx:xxxx` : 'IP no disponible';
}

export function serializeLoginAccess(access: LoginAccessRow): LoginAccess {
  const location =
    access.city === unavailableLocation || access.country === unavailableLocation
      ? unavailableLocation
      : `${access.city}, ${access.country}`;
  return {
    accessedAt: access.accessed_at,
    location,
    browser: access.browser,
    operatingSystem: access.operating_system,
    deviceType: access.device_type,
    maskedIp: maskedIp(access.ip_address),
  };
}
