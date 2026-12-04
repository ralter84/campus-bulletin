
import { Router } from 'express'
import { z } from 'zod'
import { holdingSpot, lockEvent, parseId } from './eventRules.js'

const photoUrl = z.string().trim().max(2048)
  .pipe(z.url({ protocol: /^https?$/, error: 'Enter a valid HTTP or HTTPS image URL.' }))
const eventSchema = z.strictObject({
  title: z.string().trim().min(1, 'Enter an event title.').max(150),
  description: z.string().trim().min(1, 'Enter a description.').max(5000),
  venue: z.string().trim().min(1, 'Enter a venue.').max(200),
  startsAt: z.iso.datetime({ offset: true }),
  registrationClosesAt: z.iso.datetime({ offset: true }),
  capacity: z.number().int().min(1).max(2147483647),
  priceCents: z.number().int().min(0).max(2147483647).default(0),
  imageUrl: photoUrl.nullable().optional(),
  additionalImageUrls: z.array(photoUrl).optional(),
}).refine(
  (event) => Date.parse(event.registrationClosesAt) < Date.parse(event.startsAt),
  {
    path: ['registrationClosesAt'],
    message: 'Registration must close before the event starts.',
  },
)
const publicationSchema = z.strictObject({
  status: z.literal('PUBLISHED').optional(),
  isFeatured: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0)
const checkInSchema = z.strictObject({ referenceCode: z.string().trim().min(1).max(100) })
const attendeeDetails = { select: { fullName: true, email: true } }

function requireAdmin(request, response, next) {
  if (request.user.role !== 'ADMIN') {
    return response.status(403).json({
      code: 'FORBIDDEN',
      message: 'An admin account is required.',
    })
  }
  next()
}

function eventInput(data) {
  return {
    ...data,
    startsAt: new Date(data.startsAt),
    registrationClosesAt: new Date(data.registrationClosesAt),
  }
}

function validationError(response, error) {
  return response.status(400).json({
    code: 'VALIDATION_ERROR',
    message: 'Check the event details.',
    fields: z.flattenError(error).fieldErrors,
  })
}

function eventNotFound(response) {
  return response.status(404).json({ code: 'EVENT_NOT_FOUND', message: 'Event not found.' })
}

function invalidRegistration(response) {
  return response.status(404).json({
    code: 'INVALID_REGISTRATION',
    message: 'This reference is not valid for the selected event.',
  })
}

export default function createAdminEventsRouter(prisma, requireAuth) {
  const router = Router()
  router.use(requireAuth, requireAdmin, (_request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })

  router.param('eventId', (request, response, next, value) => {
    const eventId = parseId(value)
    if (!eventId) return eventNotFound(response)
    response.locals.eventId = eventId
    next()
  })

  router.get('/', async (_request, response) => {
    const events = await prisma.event.findMany({ orderBy: [{ startsAt: 'asc' }, { id: 'asc' }] })
    return response.json({ events })
  })

  router.post('/', async (request, response) => {
    const result = eventSchema.safeParse(request.body)
    if (!result.success) return validationError(response, result.error)

    const event = await prisma.event.create({ data: eventInput(result.data) })
    return response.status(201).json({ event })
  })

  router.get('/:eventId', async (_request, response) => {
    const id = response.locals.eventId
    const event = await prisma.event.findUnique({ where: { id } })
    if (!event) return eventNotFound(response)
    return response.json({ event })
  })

  router.put('/:eventId', async (request, response) => {
    const result = eventSchema.safeParse(request.body)
    if (!result.success) return validationError(response, result.error)

    const id = response.locals.eventId
    const outcome = await prisma.$transaction(async (tx) => {
      const event = await lockEvent(tx, id)
      if (!event) return { missing: true }
      const count = await tx.registration.count({ where: { eventId: id, status: holdingSpot } })
      if (result.data.capacity < count) return { capacityTooLow: true }
      return { event: await tx.event.update({ where: { id }, data: eventInput(result.data) }) }
    }, { isolationLevel: 'ReadCommitted' })

    if (outcome.missing) return eventNotFound(response)
    if (outcome.capacityTooLow) {
      return response.status(409).json({
        code: 'CAPACITY_TOO_LOW',
        message: 'Capacity cannot be lower than the number of reserved places.',
        fields: { capacity: ['Increase capacity to cover the existing registrations.'] },
      })
    }
    return response.json(outcome)
  })

  router.patch('/:eventId/publication', async (request, response) => {
    const result = publicationSchema.safeParse(request.body)
    if (!result.success) return validationError(response, result.error)

    const id = response.locals.eventId
    try {
      const event = await prisma.event.update({ where: { id }, data: result.data })
      return response.json({ event })
    } catch (error) {
      if (error.code === 'P2025') return eventNotFound(response)
      throw error
    }
  })

  router.get('/:eventId/registrations', async (_request, response) => {
    const id = response.locals.eventId
    const event = await prisma.event.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        registrations: {
          include: { user: attendeeDetails },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        },
      },
    })
    if (!event) return eventNotFound(response)
    const { registrations, ...details } = event
    return response.json({ event: details, registrations })
  })

  router.get('/:eventId/check-ins', async (_request, response) => {
    const eventId = response.locals.eventId
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } })
    if (!event) return eventNotFound(response)

    const checkIns = await prisma.registration.findMany({
      where: { eventId, checkedInAt: { not: null } },
      include: { user: attendeeDetails },
      orderBy: [{ checkedInAt: 'desc' }, { id: 'desc' }],
      take: 20,
    })
    return response.json({ checkIns })
  })

  router.post('/:eventId/check-ins', async (request, response) => {
    const result = checkInSchema.safeParse(request.body)
    if (!result.success) return invalidRegistration(response)

    const where = {
      eventId: response.locals.eventId,
      referenceCode: result.data.referenceCode.toUpperCase(),
      status: 'CONFIRMED',
    }
    const outcome = await prisma.$transaction(async (tx) => {
      const updated = await tx.registration.updateMany({
        where: { ...where, checkedInAt: null },
        data: { checkedInAt: new Date() },
      })
      const registration = await tx.registration.findFirst({ where, include: { user: attendeeDetails } })
      return { registration, checkedIn: updated.count === 1 }
    }, { isolationLevel: 'ReadCommitted' })

    if (!outcome.registration) return invalidRegistration(response)
    if (!outcome.checkedIn) {
      return response.status(409).json({
        code: 'ALREADY_CHECKED_IN',
        message: 'This attendee has already checked in.',
        checkedInAt: outcome.registration.checkedInAt,
      })
    }
    return response.json({ registration: outcome.registration, message: 'Check-in successful.' })
  })

  return router
}
