const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

export function errorResponse(
  message: string,
  status = 400,
  code?: string,
  details?: unknown
): Response {
  return jsonResponse(
    {
      error: message,
      ...(code ? { code } : {}),
      ...(details !== undefined ? { details } : {}),
    },
    status
  );
}

export async function parseJsonBody<T = unknown>(
  request: Request,
  maxBytes = 256_000
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (Number.isFinite(len) && len > maxBytes) {
      return { ok: false, response: errorResponse('Payload too large', 413, 'PAYLOAD_TOO_LARGE') };
    }
  }

  let raw = '';
  try {
    raw = await request.text();
  } catch {
    return { ok: false, response: errorResponse('Unable to read request body', 400, 'BAD_BODY') };
  }

  if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
    return { ok: false, response: errorResponse('Payload too large', 413, 'PAYLOAD_TOO_LARGE') };
  }

  if (!raw.trim()) {
    return { ok: false, response: errorResponse('Request body is required', 400, 'EMPTY_BODY') };
  }

  try {
    return { ok: true, data: JSON.parse(raw) as T };
  } catch {
    return { ok: false, response: errorResponse('Invalid JSON payload', 400, 'INVALID_JSON') };
  }
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function getUserAgent(request: Request): string {
  return request.headers.get('user-agent')?.slice(0, 300) || 'unknown';
}
