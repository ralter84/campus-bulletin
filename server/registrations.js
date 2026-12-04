
import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { eventMessages, holdingSpot, lockEvent, parseId, registrationAvailability } from './eventRules.js'
import { mockPaymentProvider } from './paymentProvider.js'

const registrationForm = z.strictObject({
  fullName: z.string().trim().min(1, 'Enter your full name.').max(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
})
const paymentForm = z.strictObject({ outcome: z.enum(['success', 'failure']) })
const registrationDetails = {
  event: { select: { id: true, title: true, startsAt: true, venue: true } },
  payment: { select: { amountCents: true, status: true, attempts: true } },
}

function invalidRegistration(response) {
  return response.status(404).json({
    code: 'INVALID_REGISTRATION',
    message: 'Registration not found.',
  })
}

export default function createRegistrationsRouter(prisma, requireAuth, paymentProvider = mockPaymentProvider) {
  const router = Router()
  router.use(requireAuth, (request, response, next) => {
    response.set('Cache-Control', 'no-store')
    if (request.user.role !== 'ATTENDEE') {
      return response.status(403).json({ code: 'FORBIDDEN', message: 'An attendee account is required.' })
    }
    next()
  })

  router.get('/', async (request, response) => {
    const registrations = await prisma.registration.findMany({
      where: { userId: request.user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: registrationDetails,
    })
    response.json({ registrations })
  })

  router.get('/:registrationId', async (request, response) => {
    const id = parseId(request.params.registrationId)
    const registration = id && await prisma.registration.findFirst({
      where: { id, userId: request.user.id },
      include: registrationDetails,
    })
    if (!registration) return invalidRegistration(response)
    return response.json({ registration })
  })

  router.post('/events/:eventId', async (request, response) => {
    const eventId = parseId(request.params.eventId)
    if (!eventId) {
      return response.status(404).json({ code: 'EVENT_NOT_FOUND', message: 'Event not found.' })
    }
    const result = registrationForm.safeParse(request.body)
    if (!result.success) {
      return response.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Check the highlighted fields.',
        fields: z.flattenError(result.error).fieldErrors,
      })
    }

    const userId = request.user.id
    const outcome = await prisma.$transaction(async (tx) => {
      // The event lock serializes seat claims and admin capacity changes.
      const event = await lockEvent(tx, eventId)
      if (!event || event.status !== 'PUBLISHED') return null

      const existing = await tx.registration.findUnique({
        where: { userId_eventId: { userId, eventId } },
        select: { id: true },
      })
      if (existing) return { code: 'ALREADY_REGISTERED', registrationId: existing.id }

      const count = await tx.registration.count({ where: { eventId, status: holdingSpot } })
      const availability = registrationAvailability(event, count)
      if (availability !== 'OPEN') return { code: availability }

      const requiresPayment = event.priceCents > 0
      const registration = await tx.registration.create({
        data: {
          userId,
          eventId,
          referenceCode: `CB-${randomBytes(16).toString('hex').toUpperCase()}`,
          status: requiresPayment ? 'PENDING_PAYMENT' : 'CONFIRMED',
          formData: result.data,
          payment: requiresPayment ? { create: { amountCents: event.priceCents } } : undefined,
        },
        select: { id: true, status: true },
      })
      return { registration }
    }, { isolationLevel: 'ReadCommitted' })

    if (!outcome) {
      return response.status(404).json({ code: 'EVENT_NOT_FOUND', message: 'Event not found.' })
    }
    if (outcome.code) {
      return response.status(409).json({ ...outcome, message: eventMessages[outcome.code] })
    }
    return response.status(201).json(outcome)
  })

  router.post('/:registrationId/payment', async (request, response) => {
    const id = parseId(request.params.registrationId)
    if (!id) return invalidRegistration(response)

    const result = paymentForm.safeParse(request.body)
    if (!result.success) {
      return response.status(400).json({ code: 'VALIDATION_ERROR', message: 'Select a mock payment result.' })
    }

    const userId = request.user.id
    const registration = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Registration" WHERE "id" = ${id} AND "userId" = ${userId} FOR UPDATE`
      const current = await tx.registration.findFirst({
        where: { id, userId },
        include: registrationDetails,
      })
      if (!current?.payment || current.status === 'CANCELLED') return null
      if (current.status === 'CONFIRMED') return current

      const verified = await paymentProvider.verify(result.data)
      await tx.payment.update({
        where: { registrationId: id },
        data: {
          attempts: { increment: 1 },
          status: verified ? 'VERIFIED' : 'PENDING',
          verifiedAt: verified ? new Date() : null,
        },
      })
      if (verified) {
        await tx.registration.update({ where: { id }, data: { status: 'CONFIRMED' } })
      }
      return tx.registration.findUnique({ where: { id }, include: registrationDetails })
    }, { isolationLevel: 'ReadCommitted' })

    if (!registration) return invalidRegistration(response)
    return response.json({ registration })
  })

  return router
}
