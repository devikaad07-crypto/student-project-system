import fs from 'fs';
import path from 'path';
import express from 'express';
import { env } from './server/src/config/env.ts';
import { createApiApp } from './server/src/app.ts';

async function startServer() {
  const app = createApiApp();
  const isProd = env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`ProjectHub server listening on http://0.0.0.0:${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ProjectHub server:', err);
  process.exit(1);
});
