function baseHeaders(extra: Record<string, string> = {}) {
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, X-ONETV-App-Version, X-ONETV-Admin-Token, If-None-Match',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    ...extra
  };
}

export function json(statusCode: number, bodyObj: unknown, extraHeaders: Record<string, string> = {}) {
  return {
    statusCode,
    headers: baseHeaders(extraHeaders),
    body: JSON.stringify(bodyObj ?? {})
  };
}

export function noContent(statusCode: number, extraHeaders: Record<string, string> = {}) {
  return { statusCode, headers: baseHeaders(extraHeaders), body: '' };
}
