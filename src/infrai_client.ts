type EnvelopeSuccess<T> = {
  ok: true;
  data: T;
  error?: undefined;
  metadata?: Record<string, unknown>;
};

type EnvelopeFailure = {
  ok: false;
  data?: undefined;
  error: {
    code: string;
    message?: string;
    details?: unknown;
  };
  metadata?: Record<string, unknown>;
};

type Envelope<T> = EnvelopeSuccess<T> | EnvelopeFailure;

type CaptchaVerifyInput = {
  widget_record_id: string;
  token: string;
  vendor?: string;
  ip?: string;
  action?: string;
  score_threshold?: number;
};

type CaptchaVerifyOutput = {
  verified?: boolean;
  score?: number;
  action?: string;
  [key: string]: unknown;
};

export class InfraiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'InfraiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const BASE_URL = 'https://api.infrai.cc/v1';

function getApiKey(): string {
  const key = process.env.INFRAI_API_KEY;
  if (!key) {
    throw new Error('INFRAI_API_KEY is required');
  }
  return key;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const dateMs = Date.parse(value);
  if (Number.isNaN(dateMs)) return null;
  return Math.max(0, dateMs - Date.now());
}

async function post<T>(path: string, body: Record<string, unknown>, attempt = 0): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${getApiKey()}`
    },
    body: JSON.stringify(body)
  });

  let envelope: Envelope<T> | null = null;
  try {
    envelope = (await response.json()) as Envelope<T>;
  } catch {
    if (response.status >= 500) {
      throw new Error(`Infrai transport failure: ${response.status}`);
    }
    throw new Error('Infrai returned a non-JSON response');
  }

  if (response.status === 429 && attempt < 3) {
    const retryAfterMs = parseRetryAfter(response.headers.get('retry-after')) ?? 250 * Math.pow(2, attempt);
    await sleep(retryAfterMs);
    return post<T>(path, body, attempt + 1);
  }

  if (!envelope.ok) {
    throw new InfraiError(
      envelope.error.code,
      envelope.error.message ?? 'Infrai request failed',
      response.status,
      envelope.error.details
    );
  }

  if (response.status >= 500) {
    throw new Error(`Infrai transport failure: ${response.status}`);
  }

  return envelope.data;
}

export const infrai = {
  captcha: {
    verify(input: CaptchaVerifyInput): Promise<CaptchaVerifyOutput> {
      return post<CaptchaVerifyOutput>('/captcha/verify', input);
    }
  }
};
