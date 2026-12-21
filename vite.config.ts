import { localSwiggyRoutes } from './src/server/swiggy.ts'
import { poolApi } from './src/server/poolApi.ts'
import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import { catalog } from './src/server/provider.ts'
async function configure(server: ViteDevServer | PreviewServer) {
  const pools = await poolApi(
    server.config.mode === 'test' ? ':memory:' : undefined,
  )
  server.httpServer?.once('close', pools.close)
  server.middlewares.use('/api/pools', pools.handle)
  server.middlewares.use('/api/swiggy', localSwiggyRoutes())
  server.middlewares.use('/api/catalog', async (_, res) => {
    res.setHeader(
      'X-Pool-Mode',
      server.config.mode === 'test' ? 'test' : 'demo',
    )
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(await catalog()))
  })
}
export default defineConfig({
  server: {
    watch: { ignored: ['**/.pool-data/**'] },
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.pool-data/**',
        '**/*.sqlite*',
      ],
    },
  },
  plugins: [
    {
      name: 'food-catalog',
      configureServer: configure,
      configurePreviewServer: configure,
    },
  ],
})
