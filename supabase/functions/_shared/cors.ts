export function buildCorsHeaders(requestOrigin: string | null): Record<string, string> {
  const configured = Deno.env.get('ALLOWED_ORIGINS');
  let allowOrigin = '*';

  if (configured && configured.trim() !== '') {
    const allowedList = configured
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (requestOrigin && allowedList.includes(requestOrigin)) {
      allowOrigin = requestOrigin;
    } else if (allowedList.length > 0) {
      allowOrigin = allowedList[0];
    }
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    ...(configured && configured.trim() !== '' ? { Vary: 'Origin' } : {}),
  };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return req.headers.get('cf-connecting-ip') ?? 'unknown';
}
