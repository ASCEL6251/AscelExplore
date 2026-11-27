// Cloudflare serves files in dist first. Fetch uncached scene packs only.
const sceneOrigin = 'https://orvae.undreamstudio.com';

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (!/^\/d\/[a-f0-9]{20}\.bin$/.test(pathname)) {
      return new Response('Not found', { status: 404 });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    try {
      const asset = await fetch(new URL(pathname, sceneOrigin), {
        method: request.method,
        redirect: 'manual',
        signal: AbortSignal.timeout(12000)
      });
      if (asset.status === 404) return new Response('Scene asset not found', { status: 404 });
      if (asset.ok) {
        return new Response(asset.body, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Cache-Control': 'public, max-age=86400'
          }
        });
      }
    } catch (error) {
      console.error('Scene asset fetch failed', pathname, error.message);
    }
    return new Response('Scene asset unavailable', { status: 502 });
  }
};
