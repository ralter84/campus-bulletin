
import { Router } from 'express'
import { holdingSpot, parseId, registrationAvailability } from './eventRules.js'

export default function createEventsRouter(prisma, readUser) {
  const router = Router()

  router.get('/', async (_request, response) => {
    const events = await prisma.event.findMany({
      where: { status: 'PUBLISHED', startsAt: { gte: new Date() } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    })
    response.json({ events })
  })

  router.get('/:eventId', async (request, response) => {
    const eventId = parseId(request.params.eventId)
    const event = eventId && await prisma.event.findFirst({
      where: { id: eventId, status: 'PUBLISHED' },
      include: { _count: { select: { registrations: { where: { status: holdingSpot } } } } },
    })
    if (!event) {
      return response.status(404).json({ code: 'EVENT_NOT_FOUND', message: 'Event not found.' })
    }

    const user = await readUser(request)
    const registration = user?.role === 'ATTENDEE' ? await prisma.registration.findUnique({
      where: { userId_eventId: { userId: user.id, eventId } },
      select: { id: true, status: true },
    }) : null
    const { _count, ...details } = event

    return response.set('Cache-Control', 'no-store').json({
      event: details,
      registration,
      availability: registrationAvailability(event, _count.registrations),
    })
  })

  return router
}
