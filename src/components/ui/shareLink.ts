import { copyLinkWithToast } from '@/components/ui/clipboard';

/**
 * Comparte un enlace con el menú del sistema (WhatsApp, Discord, correo…), en celular y en
 * computadora. Donde el navegador no lo ofrece (Firefox de escritorio), lo copia y lo avisa.
 */
export async function shareLink(url: string, title: string) {
  const data = { title, url };
  if (typeof navigator.share === 'function' && (navigator.canShare?.(data) ?? true)) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      // Cerrar el menú no es un error; si falló de verdad, se copia el enlace.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  await copyLinkWithToast(url);
}
