import http from 'node:http';

const port = Number(process.env.PORT || 3000);
const allowedOrigin = process.env.ALLOWED_ORIGIN || 'https://ustazera-43tf.onrender.com';
const apiUrl = process.env.AI_API_URL;
const apiKey = process.env.AI_API_KEY;
const model = process.env.AI_MODEL;
const usage = new Map();

function send(res, status, data, origin) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin === allowedOrigin ? origin : allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && origin !== allowedOrigin) return send(res, 403, { error: 'Origin not allowed' }, origin);
  if (req.method === 'OPTIONS') return send(res, 204, {}, origin);
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { status: 'ok', aiConfigured: Boolean(apiUrl && apiKey && model) }, origin);
  }
  if (req.method !== 'POST' || req.url !== '/api/ai') return send(res, 404, { error: 'Not found' }, origin);
  if (origin !== allowedOrigin) return send(res, 403, { error: 'Origin required' }, origin);
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress;
  const now = Date.now();
  const prior = usage.get(ip);
  const window = prior && now - prior.start < 3600000 ? prior : { start: now, count: 0 };
  if (++window.count > 20) return send(res, 429, { error: 'Hourly request limit reached' }, origin);
  usage.set(ip, window);
  if (!apiUrl || !apiKey || !model) return send(res, 503, { error: 'AI API is not configured yet' }, origin);
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 30000) return send(res, 413, { error: 'Request too large' }, origin);
  }
  let prompt;
  try { prompt = JSON.parse(body).prompt; } catch { return send(res, 400, { error: 'Invalid JSON' }, origin); }
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 25000) return send(res, 400, { error: 'Invalid prompt' }, origin);
  try {
    const upstream = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.5, max_tokens: 3000 }),
      signal: AbortSignal.timeout(90000),
    });
    const data = await upstream.json();
    if (!upstream.ok) return send(res, 502, { error: 'AI provider request failed', providerStatus: upstream.status }, origin);
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) return send(res, 502, { error: 'AI provider returned no text' }, origin);
    return send(res, 200, { text: text.trim() }, origin);
  } catch {
    return send(res, 502, { error: 'AI provider unavailable' }, origin);
  }
}).listen(port, '0.0.0.0', () => console.log(`UstazERA API listening on ${port}`));
