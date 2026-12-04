
import express from 'express'
import { PrismaClient } from './node_modules/.prisma/campus-bulletin/index.js'
import createAdminEventsRouter from './adminEvents.js'
import createAuthRouter from './auth.js'
import createEventsRouter from './events.js'
import createRegistrationsRouter from './registrations.js'

export function createApp(prisma) {
  const app = express()
  app.use(express.json())

  const { router: authRouter, requireAuth, readUser } = createAuthRouter(prisma)
  app.use('/api/auth', authRouter)
  app.use('/api/events', createEventsRouter(prisma, readUser))
  app.use('/api/registrations', createRegistrationsRouter(prisma, requireAuth))
  app.use('/api/admin/events', createAdminEventsRouter(prisma, requireAuth))

  app.get('/api/health', (_request, response) => {
    response.json({ message: 'Campus Bulletin API is running.' })
  })

  app.get('/api/health/db', async (_request, response) => {
    try {
      const userCount = await prisma.user.count()
      response.json({ message: 'Database connected.', userCount })
    } catch (error) {
      console.error('Database check failed:', error.message)
      response.status(503).json({ message: 'Database unavailable.' })
    }
  })

  app.use('/api', (_request, response) => {
    response.status(404).json({ code: 'NOT_FOUND', message: 'This endpoint was not found.' })
  })

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error)
    if (error.type === 'entity.parse.failed') {
      return response.status(400).json({ code: 'INVALID_JSON', message: 'Send a valid JSON request.' })
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ code: 'REQUEST_TOO_LARGE', message: 'This request is too large.' })
    }
    console.error('API request failed:', error.code ?? error.name)
    return response.status(500).json({ code: 'SERVER_ERROR', message: 'Something went wrong. Try again.' })
  })

  return app
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 4001)
  const host = process.env.PORT ? '0.0.0.0' : '127.0.0.1'
  const prisma = new PrismaClient()

  createApp(prisma).listen(port, host, (error) => {
    if (error) throw error
    console.log(`Campus Bulletin API listening on ${host}:${port}`)
  })
}