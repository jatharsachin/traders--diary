import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const ALLOWED_YAHOO_HOSTS = new Set([
  'query1.finance.yahoo.com',
  'query2.finance.yahoo.com',
]);

function localYahooProxyPlugin(): Plugin {
  const handler = async (req: any, res: any, next: () => void) => {
    if (!req.url?.startsWith('/api/yahoo-proxy')) return next();
    try {
      const reqUrl = new URL(req.url, 'http://localhost');
      const target = reqUrl.searchParams.get('url');
      if (!target) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Missing url parameter' }));
        return;
      }
      const parsed = new URL(target);
      if (parsed.protocol !== 'https:' || !ALLOWED_YAHOO_HOSTS.has(parsed.hostname)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: 'Host not allowed' }));
        return;
      }
      const upstream = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TradeDiaryPro/1.0)' },
      });
      const body = await upstream.text();
      res.statusCode = upstream.status;
      res.setHeader('Content-Type', 'application/json');
      res.end(body);
    } catch {
      res.statusCode = 502;
      res.end(JSON.stringify({ error: 'Yahoo proxy error' }));
    }
  };
  return {
    name: 'local-yahoo-proxy',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localYahooProxyPlugin()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts')) return 'vendor-charts';
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          if (id.includes('node_modules/@supabase')) return 'vendor-supabase';
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'vendor-react';
        }
      }
    }
  }
});
