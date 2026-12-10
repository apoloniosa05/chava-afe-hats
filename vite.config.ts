import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const API_ROUTE_MAP: Record<string, string> = {
  '/api/catalog': '/api/catalog.ts',
  '/api/cart': '/api/cart.ts',
  '/api/checkout': '/api/checkout.ts',
  '/api/orders': '/api/orders.ts',
  '/api/webhooks/stripe': '/api/webhooks/stripe.ts',
  '/api/webhooks/shippo': '/api/webhooks/shippo.ts',
  '/api/admin/auth': '/api/admin/auth.ts',
  '/api/admin/products': '/api/admin/products.ts',
  '/api/admin/orders': '/api/admin/orders.ts',
  '/api/admin/manage': '/api/admin/manage.ts',
  '/api/cron/release-reservations': '/api/cron/release-reservations.ts',
};

function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function localApiDevPlugin(): Plugin {
  return {
    name: 'local-api-dev-plugin',
    configureServer(server) {
      const env = loadEnv('', process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const rawUrl = req.url ?? '/';
        const pathname = rawUrl.split('?')[0] ?? '/';
        const modulePath = API_ROUTE_MAP[pathname];
        if (!modulePath) {
          next();
          return;
        }

        try {
          const mod = (await server.ssrLoadModule(modulePath)) as Record<
            string,
            ((request: Request) => Promise<Response>) | undefined
          >;
          const method = (req.method ?? 'GET').toUpperCase();
          const handler = mod[method];
          if (typeof handler !== 'function') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Method ${method} not allowed` }));
            return;
          }

          const host = req.headers.host ?? 'localhost:5173';
          const fullUrl = `http://${host}${rawUrl}`;
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
          }

          const hasBody = method !== 'GET' && method !== 'HEAD';
          const rawBody = hasBody ? await readRawBody(req) : undefined;
          const webReq = new Request(fullUrl, {
            method,
            headers,
            body: hasBody && rawBody && rawBody.length > 0 ? new Uint8Array(rawBody) : undefined,
          });

          const webRes = await handler(webReq);
          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const buf = Buffer.from(await webRes.arrayBuffer());
          res.end(buf);
        } catch (err) {
          console.error('[local-api-dev-plugin]', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Internal server error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiDevPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@server': path.resolve(__dirname, 'server'),
    },
  },
});
