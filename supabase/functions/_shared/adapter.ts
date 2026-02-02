type NetlifyEvent = {
  httpMethod: string;
  headers: Record<string, string>;
  queryStringParameters: Record<string, string>;
  body: string;
};

type NetlifyResult = {
  statusCode: number;
  headers?: Record<string, string>;
  body?: string;
};

export async function toNetlifyEvent(req: Request): Promise<NetlifyEvent> {
  const url = new URL(req.url);
  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key] = value;
  });

  let body = '';
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await req.text();
  }

  return {
    httpMethod: req.method,
    headers,
    queryStringParameters: Object.fromEntries(url.searchParams.entries()),
    body
  };
}

export function fromNetlifyResult(result: NetlifyResult): Response {
  const status = result?.statusCode ?? 200;
  const headers = result?.headers ?? {};
  const body = result?.body ?? '';
  return new Response(body, { status, headers });
}
