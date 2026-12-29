/** APK de Life Counter: GitHub lo reemplaza en este mismo enlace con cada subida de esa app. */
export const LIFE_COUNTER_APK_URL =
  'https://github.com/JocsanPerezC/Life-Counter-EDH-Tournaments/releases/download/prueba/life-counter.apk';

export type DevicePlatform = 'android' | 'ios' | 'other';

/** Sistema del dispositivo. El iPad se presenta como Mac: se distingue porque tiene pantalla táctil. */
export function devicePlatform({
  userAgent,
  maxTouchPoints,
}: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): DevicePlatform {
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  return /macintosh/i.test(userAgent) && maxTouchPoints > 1 ? 'ios' : 'other';
}
