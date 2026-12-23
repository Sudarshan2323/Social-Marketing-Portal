import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../../config/env.js';
import { db } from '../../store/memoryStore.js';

export interface YoupiQrSession {
  provider: 'youpi_pg';
  mode: 'live' | 'qr_scan_review';
  merchantVpa: string;
  merchantName: string;
  orderRef: string;
  amountPaise: number;
  amountRupees: string;
  upiUri: string;
  qrDataUrl: string;
  expiresAt: string;
  gatewayReference: string | null;
}

export function isLiveYoupiConfigured(): boolean {
  return Boolean(env.YOUPI_API_URL && env.YOUPI_MERCHANT_API_KEY);
}

export function buildUpiIntentUri(input: {
  vpa: string;
  merchantName: string;
  amountPaise: number;
  orderRef: string;
  note: string;
}): string {
  const amountRupees = (input.amountPaise / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: input.vpa,
    pn: input.merchantName,
    am: amountRupees,
    cu: 'INR',
    tr: input.orderRef,
    tn: input.note,
  });
  return `upi://pay?${params.toString()}`;
}

export async function createYoupiQrSession(input: {
  orderRef: string;
  invoiceNumber: string;
  amountPaise: number;
  note: string;
}): Promise<YoupiQrSession> {
  const settings = db.state.platformSettings;
  const merchantVpa = settings.upiMerchantVpa || env.UPI_MERCHANT_VPA || 'sid08022022@okaxis';
  const merchantName = settings.upiMerchantName || env.UPI_MERCHANT_NAME || 'PracharSetu';
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
  const amountRupees = (input.amountPaise / 100).toFixed(2);

  let upiUri = buildUpiIntentUri({
    vpa: merchantVpa,
    merchantName,
    amountPaise: input.amountPaise,
    orderRef: input.orderRef,
    note: input.note,
  });
  let gatewayReference: string | null = null;
  let mode: 'live' | 'qr_scan_review' = 'qr_scan_review';

  if (isLiveYoupiConfigured()) {
    try {
      const response = await fetch(`${env.YOUPI_API_URL.replace(/\/$/, '')}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Merchant-Id': env.YOUPI_MERCHANT_ID,
          Authorization: `Bearer ${env.YOUPI_MERCHANT_API_KEY}`,
        },
        body: JSON.stringify({
          orderId: input.orderRef,
          amount: Number(amountRupees),
          currency: 'INR',
          vpa: merchantVpa,
          merchantName,
          note: input.note,
        }),
      });
      if (response.ok) {
        const json = (await response.json()) as {
          upiUri?: string;
          qrUri?: string;
          sessionId?: string;
          id?: string;
        };
        if (json.upiUri || json.qrUri) {
          upiUri = json.upiUri || json.qrUri || upiUri;
          gatewayReference = json.sessionId || json.id || input.orderRef;
          mode = 'live';
        }
      }
    } catch {
      // Fall back to direct NPCI/YouPI-PG dynamic QR generation with UTR validation
    }
  }

  const qrDataUrl = await QRCode.toDataURL(upiUri, {
    width: 260,
    margin: 1,
    color: {
      dark: '#111827',
      light: '#FFFFFF',
    },
  });

  return {
    provider: 'youpi_pg',
    mode,
    merchantVpa,
    merchantName,
    orderRef: input.orderRef,
    amountPaise: input.amountPaise,
    amountRupees,
    upiUri,
    qrDataUrl,
    expiresAt,
    gatewayReference,
  };
}

export function verifyYoupiWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
): boolean {
  const secret = env.YOUPI_WEBHOOK_SECRET;
  if (!secret) {
    return false;
  }
  if (!signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
