import QRCode from 'qrcode';

export interface BaseUpiDetails {
  vpa: string;
  payeeName: string;
  merchantCode: string;
  mode: string;
  purpose: string;
}

/**
 * Verified official base PhonePe/UPI parameters decoded from the attached base QR
 * (/public/assets/aistudio/image_1b69ce0a.jpeg):
 * upi://pay?pa=golaaq@ibl&pn=DHAN%20BAI%20DEVI&mc=0000&mode=02&purpose=00
 */
export const OFFICIAL_BASE_UPI: BaseUpiDetails = {
  vpa: 'golaaq@ibl',
  payeeName: 'DHAN BAI DEVI',
  merchantCode: '0000',
  mode: '02',
  purpose: '00',
};

export interface PendingQrSessionPayload {
  receiptNumber: string;
  accessToken: string;
  gatewayOrderId: string;
  amountPaise: number;
  amountFormatted: string;
  currency: 'INR';
  campaignTitle: string;
  campaignSlug: string | null;
  paymentGateway: string;
  beneficiaryLabel: string;
  upiUri: string;
  qrDataUrl: string;
  expiresAt: string;
  createdAt: string;
  isClientGeneratedPending?: boolean;
}

const SESSION_PREFIX = 'sf_pending_qr_v1:';

export function buildClientAmountLockedUpiUri(params: {
  amountPaise: number;
  receiptNumber: string;
}): string {
  const amountFormatted = (params.amountPaise / 100).toFixed(2);
  const queryParts = [
    ['pa', OFFICIAL_BASE_UPI.vpa],
    ['pn', OFFICIAL_BASE_UPI.payeeName],
    ['mc', OFFICIAL_BASE_UPI.merchantCode],
    ['mode', OFFICIAL_BASE_UPI.mode],
    ['purpose', OFFICIAL_BASE_UPI.purpose],
    ['am', amountFormatted],
    ['cu', 'INR'],
    ['tr', params.receiptNumber],
    ['tn', `Sanwariya Foundation ${params.receiptNumber}`],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');

  return `upi://pay?${queryParts}`;
}

export async function generateClientQrDataUrl(upiUri: string): Promise<string> {
  return QRCode.toDataURL(upiUri, {
    type: 'image/png',
    width: 520,
    margin: 3,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111827',
      light: '#FFFFFF',
    },
  });
}

function randomHex(byteCount: number): string {
  const arr = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < byteCount; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createPendingFallbackQrSession(params: {
  amountPaise: number;
  campaignTitle: string;
  campaignSlug: string | null;
}): Promise<PendingQrSessionPayload> {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const receiptNumber = `SF-${y}${m}${day}-${randomHex(3).toUpperCase()}`;
  const accessToken = randomHex(24);
  const gatewayOrderId = `order_qr_${randomHex(8)}`;
  const upiUri = buildClientAmountLockedUpiUri({
    amountPaise: params.amountPaise,
    receiptNumber,
  });
  const qrDataUrl = await generateClientQrDataUrl(upiUri);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  return {
    receiptNumber,
    accessToken,
    gatewayOrderId,
    amountPaise: params.amountPaise,
    amountFormatted: (params.amountPaise / 100).toFixed(2),
    currency: 'INR',
    campaignTitle: params.campaignTitle,
    campaignSlug: params.campaignSlug,
    paymentGateway: 'upi_qr',
    beneficiaryLabel: OFFICIAL_BASE_UPI.payeeName,
    upiUri,
    qrDataUrl,
    expiresAt,
    createdAt: now.toISOString(),
    isClientGeneratedPending: true,
  };
}

export function savePendingQrSession(payload: PendingQrSessionPayload): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      `${SESSION_PREFIX}${payload.receiptNumber}`,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPendingQrSession(
  receiptNumber: string,
  accessToken: string
): PendingQrSessionPayload | null {
  if (typeof window === 'undefined' || !window.sessionStorage || !receiptNumber || !accessToken) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${receiptNumber}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingQrSessionPayload>;
    if (
      parsed.receiptNumber !== receiptNumber ||
      parsed.accessToken !== accessToken ||
      !parsed.upiUri ||
      !parsed.qrDataUrl ||
      !parsed.amountPaise
    ) {
      return null;
    }
    return parsed as PendingQrSessionPayload;
  } catch {
    return null;
  }
}

export function clearPendingQrSession(receiptNumber: string): void {
  if (typeof window === 'undefined' || !window.sessionStorage || !receiptNumber) return;
  try {
    window.sessionStorage.removeItem(`${SESSION_PREFIX}${receiptNumber}`);
  } catch {
    // Ignore
  }
}
