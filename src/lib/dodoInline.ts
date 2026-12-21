import { DodoPayments } from 'dodopayments-checkout';

export interface DodoInlineMountOptions {
  checkoutUrl: string;
  elementId: string;
  payButtonText?: string;
  isActiveMount: () => boolean;
  onReady: () => void;
  onSuccess: (paymentId?: string) => void;
  onError: (message: string) => void;
  onClosed?: () => void;
}

export function getDodoEnvironmentMode(checkoutUrl?: string, explicitMode?: string): 'live' | 'test' {
  if (checkoutUrl) {
    try {
      const host = new URL(checkoutUrl).hostname.toLowerCase();
      if (host.startsWith('test.') || host.includes('.test.')) return 'test';
      if (host.endsWith('dodopayments.com')) return 'live';
    } catch {
      const lowerUrl = checkoutUrl.toLowerCase();
      if (lowerUrl.includes('test.checkout.dodopayments.com') || lowerUrl.includes('test.dodopayments.com')) return 'test';
      if (lowerUrl.includes('checkout.dodopayments.com') || lowerUrl.includes('live.dodopayments.com')) return 'live';
    }
  }
  const raw = String(explicitMode || import.meta.env.VITE_DODO_ENVIRONMENT || (import.meta.env.PROD ? 'live' : 'test')).toLowerCase();
  return ['live_mode', 'live', 'production'].includes(raw) ? 'live' : 'test';
}

export function closeDodoInline(elementId?: string) {
  try {
    if (DodoPayments.Checkout.isOpen()) {
      DodoPayments.Checkout.close();
    }
  } catch {
    // ignore SDK state errors on teardown
  }
  if (elementId && typeof document !== 'undefined') {
    const el = document.getElementById(elementId);
    if (el) el.innerHTML = '';
  }
}

/**
 * Mounts Dodo Payments in Stripe-like inline embedded frame mode inside a host element.
 */
export async function openDodoInlineFrame({
  checkoutUrl,
  elementId,
  payButtonText,
  isActiveMount,
  onReady,
  onSuccess,
  onError,
  onClosed,
}: DodoInlineMountOptions): Promise<void> {
  closeDodoInline(elementId);

  let settled = false;
  const finishSuccess = (paymentId?: string) => {
    if (settled || !isActiveMount()) return;
    settled = true;
    onSuccess(paymentId);
  };

  DodoPayments.Initialize({
    mode: getDodoEnvironmentMode(checkoutUrl),
    displayType: 'inline',
    onEvent: (event: any) => {
      if (!isActiveMount()) return;
      switch (event.event_type) {
        case 'checkout.opened':
        case 'checkout.form_ready':
        case 'checkout.payment_page_opened':
          onReady();
          break;
        case 'checkout.resize':
          if (Number(event.data?.height || 0) > 100) {
            onReady();
          }
          break;
        case 'checkout.status':
          if (event.data?.status === 'succeeded') {
            finishSuccess(event.data?.payment_id);
          }
          break;
        case 'checkout.redirect':
          finishSuccess(event.data?.payment_id);
          break;
        case 'checkout.link_expired':
          onError('Checkout session expired. Please try again.');
          break;
        case 'checkout.error':
          onError(event.data?.message || 'Unable to load payment form. Please try again.');
          break;
        case 'checkout.closed':
          onClosed?.();
          break;
      }
    },
  });

  const hostEl = typeof document !== 'undefined' ? document.getElementById(elementId) : null;
  if (!hostEl) {
    throw new Error('Embedded payment container not found.');
  }
  hostEl.innerHTML = '';

  await DodoPayments.Checkout.open({
    checkoutUrl,
    elementId,
    options: {
      showTimer: false,
      showSecurityBadge: true,
      compactFooter: true,
      fontSize: 'md',
      fontWeight: 'medium',
      ...(payButtonText ? { payButtonText } : {}),
      themeConfig: {
        light: {
          bgPrimary: '#FFFFFF',
          bgSecondary: '#F8FAFC',
          buttonPrimary: '#5E4BF2',
          buttonPrimaryHover: '#4C3AE0',
          buttonTextPrimary: '#FFFFFF',
          textPrimary: '#0F172A',
          textSecondary: '#64748B',
        },
        radius: '12px',
      },
    },
  });

  window.setTimeout(() => {
    if (!isActiveMount()) return;
    if (document.getElementById(elementId)?.querySelector('iframe')) {
      onReady();
    }
  }, 1200);
}
