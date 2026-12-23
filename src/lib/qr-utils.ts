import QRCode from 'qrcode';

/**
 * Gera uma imagem PNG em Data URL (base64) de QR Code 100% localmente no navegador,
 * evitando falhas de rede/CORS com serviços externos durante capturas com html2canvas.
 */
export async function generateQrDataUrl(text: string, width = 250): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 1,
    color: {
      dark: '#022112',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}
