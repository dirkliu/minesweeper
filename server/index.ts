import { existsSync } from 'node:fs'
import { buildApp } from './app'

if (existsSync('.env')) {
  process.loadEnvFile('.env')
}

const port = Number(process.env.PORT ?? 3001)
const host = process.env.HOST ?? '127.0.0.1'
const sessionTtlDays = Number(process.env.SESSION_TTL_DAYS ?? 7)
const sessionTtlSeconds = Number.isFinite(sessionTtlDays) && sessionTtlDays > 0
  ? Math.trunc(sessionTtlDays * 24 * 60 * 60)
  : 7 * 24 * 60 * 60

const app = await buildApp({
  databasePath: process.env.DATABASE_PATH,
  sessionTtlSeconds,
  logger: true,
})

async function shutdown(signal: string): Promise<void> {
  app.log.info({ signal }, '正在关闭 API 服务')
  try {
    await app.close()
    process.exit(0)
  } catch (error) {
    app.log.error(error, '关闭服务失败')
    process.exit(1)
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT')
})
process.on('SIGTERM', () => {
  void shutdown('SIGTERM')
})

try {
  await app.listen({ port, host })
  app.log.info(`扫雷 API 已启动：http://${host}:${port}`)
} catch (error) {
  app.log.error(error, 'API 启动失败')
  process.exit(1)
}
