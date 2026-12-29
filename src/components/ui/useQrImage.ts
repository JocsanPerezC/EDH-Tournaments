import { useEffect, useState } from 'react';
import * as QRCode from 'qrcode';

/** Dibuja el QR de un enlace como imagen; `failed` avisa cuando no se pudo generar. */
export function useQrImage(url: string) {
  const [image, setImage] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 1120,
      color: { dark: '#111111', light: '#fffdf7' },
    })
      .then((next) => active && setImage(next))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [url]);
  return { image, failed };
}
