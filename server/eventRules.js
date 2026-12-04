
export function parseId(value) {
  const id = Number(value)
  return /^\d+$/.test(value) && id > 0 && id <= 2147483647 ? id : null
}

export const holdingSpot = { in: ['PENDING_PAYMENT', 'CONFIRMED'] }

export function registrationAvailability(event, count, now = new Date()) {
  if (event.status !== 'PUBLISHED' || event.registrationClosesAt <= now || event.startsAt <= now) {
    return 'EVENT_CLOSED'
  }
  return count >= event.capacity ? 'EVENT_FULL' : 'OPEN'
}

export const eventMessages = {
  EVENT_CLOSED: 'Registration is closed for this event.',
  EVENT_FULL: 'This event is full.',
  ALREADY_REGISTERED: 'You already have a registration for this event.',
}

export async function lockEvent(db, eventId) {
  await db.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`
  return db.event.findUnique({ where: { id: eventId } })
}
