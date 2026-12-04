
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { after, before, test } from 'node:test'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '../node_modules/.prisma/campus-bulletin/index.js'
import { createApp } from '../index.js'

const require = createRequire(import.meta.url)
let prisma
let server
let schemaName
let alice
let bob
let admin

const registrationForm = { fullName: 'Campus Attendee', email: 'attendee@example.test' }

before(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL)
  schemaName = 'campus_test_' + randomBytes(8).toString('hex')
  url.searchParams.set('schema', schemaName)
  const databaseUrl = url.toString()
  prisma = new PrismaClient({ datasourceUrl: databaseUrl })
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
  })

  const users = await Promise.all([
    makeUser('Alice', 'ATTENDEE'),
    makeUser('Bob', 'ATTENDEE'),
    makeUser('Admin', 'ADMIN'),
  ])
  ;[alice, bob, admin] = users
  server = createApp(prisma).listen(0, '127.0.0.1')
  await once(server, 'listening')
})

after(async () => {
  if (server?.listening) await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
  if (prisma) {
    try {
      // The identifier is generated above from random hex, independent of the database URL.
      await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`)
    } finally {
      await prisma.$disconnect()
    }
  }
})

function makeUser(fullName, role) {
  return prisma.user.create({
    data: { fullName, role, email: fullName.toLowerCase() + '@example.test', passwordHash: 'unused' },
  })
}

function makeEvent({ capacity = 2, priceCents = 0, closed = false } = {}) {
  const now = Date.now()
  return prisma.event.create({
    data: {
      title: 'Campus event',
      description: 'A test event',
      venue: 'University Quad',
      startsAt: new Date(now + 86_400_000),
      registrationClosesAt: new Date(now + (closed ? -1_000 : 3_600_000)),
      capacity,
      priceCents,
      status: 'PUBLISHED',
    },
  })
}

async function request(path, { user, method = 'GET', body, cookie } = {}) {
  const headers = {}
  if (user) {
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user.id), expiresIn: 60 })
    headers.Cookie = 'campus_session=' + token
  }
  if (cookie) headers.Cookie = cookie
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = response.status === 204 ? null : await response.json()
  return { status: response.status, data, cookie: response.headers.get('set-cookie') }
}

function register(event, user) {
  return request('/registrations/events/' + event.id, { method: 'POST', user, body: registrationForm })
}

function checkIn(event, referenceCode) {
  return request('/admin/events/' + event.id + '/check-ins', { method: 'POST', user: admin, body: { referenceCode } })
}

test('existing signup, login, session lookup, and logout work through Express', async () => {
  const credentials = { email: 'new-attendee@example.test', password: 'an example test password' }
  const signup = await request('/auth/signup', {
    method: 'POST',
    body: { ...credentials, fullName: 'New Attendee' },
  })
  assert.equal(signup.status, 201)
  assert.equal(signup.data.user.role, 'ATTENDEE')
  const invalid = await request('/auth/login', {
    method: 'POST',
    body: { ...credentials, password: 'wrong' },
  })
  assert.equal(invalid.data.code, 'INVALID_CREDENTIALS')
  const login = await request('/auth/login', { method: 'POST', body: credentials })
  assert.equal(login.status, 200)
  const cookie = login.cookie.split(';')[0]
  assert.equal((await request('/auth/me', { cookie })).data.user.id, signup.data.user.id)
  const logout = await request('/auth/logout', { method: 'POST', cookie })
  assert.equal(logout.status, 204)
  assert.match(logout.cookie, /^campus_session=;/)
  assert.equal((await request('/auth/me')).status, 401)
})

test('admin creates, edits, publishes and features an event visible to the public', async () => {
  const body = {
    title: 'Draft event',
    description: 'A test event',
    venue: 'University Quad',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    registrationClosesAt: new Date(Date.now() + 3_600_000).toISOString(),
    imageUrl: 'https://example.test/event.jpg',
    capacity: 5,
  }
  assert.equal((await request('/admin/events', { method: 'POST', user: alice, body })).status, 403)
  const invalid = await request('/admin/events', {
    method: 'POST', user: admin, body: { ...body, additionalImageUrls: ['file:///photo.jpg'] },
  })
  assert.equal(invalid.status, 400)
  assert.ok(invalid.data.fields.additionalImageUrls.length)
  const created = await request('/admin/events', { method: 'POST', user: admin, body })
  assert.equal(created.status, 201)
  const { id, status } = created.data.event
  assert.equal(status, 'DRAFT')
  assert.equal((await request('/events/' + id)).status, 404)
  assert.deepEqual(created.data.event.additionalImageUrls, [])
  const photos = ['https://example.test/quad.jpg', 'https://example.test/hall.jpg']
  const edited = await request('/admin/events/' + id, {
    method: 'PUT', user: admin, body: { ...body, title: 'Published event', additionalImageUrls: photos },
  })
  assert.equal(edited.data.event.title, 'Published event')
  assert.deepEqual(edited.data.event.additionalImageUrls, photos)
  const legacyEdit = await request('/admin/events/' + id, {
    method: 'PUT', user: admin, body: { ...body, title: 'Published event' },
  })
  assert.deepEqual(legacyEdit.data.event.additionalImageUrls, photos)
  const published = await request('/admin/events/' + id + '/publication', {
    method: 'PATCH', user: admin, body: { status: 'PUBLISHED', isFeatured: true },
  })
  assert.equal(published.status, 200)
  const detail = await request('/events/' + id)
  assert.equal(detail.data.availability, 'OPEN')
  assert.equal(detail.data.registration, null)
  assert.equal(detail.data.event.imageUrl, body.imageUrl)
  assert.deepEqual(detail.data.event.additionalImageUrls, photos)
  const listing = await request('/events')
  const featured = listing.data.events.find((event) => event.id === id && event.isFeatured)
  assert.deepEqual(featured.additionalImageUrls, photos)

  const cleared = await request('/admin/events/' + id, {
    method: 'PUT', user: admin, body: { ...body, additionalImageUrls: [] },
  })
  assert.deepEqual(cleared.data.event.additionalImageUrls, [])
  assert.equal(cleared.data.event.imageUrl, body.imageUrl)
})

test('competing requests cannot take the same last seat', async () => {
  const event = await makeEvent({ capacity: 1 })
  const first = await Promise.all([register(event, alice), register(event, bob)])
  assert.deepEqual(first.map(({ status }) => status).sort(), [201, 409])
  const winner = first[0].status === 201 ? alice : bob
  const loser = winner === alice ? bob : alice
  const registration = first.find(({ status }) => status === 201).data.registration
  assert.equal(first.find(({ status }) => status === 409).data.code, 'EVENT_FULL')
  assert.equal(registration.status, 'CONFIRMED')
  assert.equal(await prisma.registration.count({ where: { eventId: event.id } }), 1)

  const detail = await request('/events/' + event.id, { user: winner })
  assert.equal(detail.data.registration.id, registration.id)
  assert.equal(detail.data.availability, 'EVENT_FULL')
  const duplicate = await register(event, winner)
  assert.equal(duplicate.data.code, 'ALREADY_REGISTERED')
  assert.equal(duplicate.data.registrationId, registration.id)
  assert.equal((await request('/registrations/' + registration.id, { user: loser })).status, 404)
  assert.ok((await request('/registrations', { user: winner })).data.registrations.some(({ id }) => id === registration.id))
})

test('concurrent duplicate requests create one registration, and closed events reject new registrations', async () => {
  const event = await makeEvent()
  const duplicate = await Promise.all([register(event, alice), register(event, alice)])
  assert.deepEqual(duplicate.map(({ status }) => status).sort(), [201, 409])
  assert.equal(duplicate.find(({ status }) => status === 409).data.code, 'ALREADY_REGISTERED')
  const closed = await makeEvent({ closed: true })
  assert.equal((await register(closed, alice)).data.code, 'EVENT_CLOSED')
  assert.equal(await prisma.registration.count({ where: { eventId: closed.id } }), 0)
})

test('paid registration keeps one seat and succeeds on retry without making duplicate payments', async () => {
  const event = await makeEvent({ capacity: 1, priceCents: 15000 })
  const created = await register(event, alice)
  const { id, status } = created.data.registration
  assert.equal(status, 'PENDING_PAYMENT')
  const path = '/registrations/' + id + '/payment'
  const pay = (outcome, user = alice) => request(path, { method: 'POST', user, body: { outcome } })
  assert.equal((await pay('success', bob)).data.code, 'INVALID_REGISTRATION')
  assert.equal((await register(event, bob)).data.code, 'EVENT_FULL')

  const failed = await pay('failure')
  assert.equal(failed.data.registration.status, 'PENDING_PAYMENT')
  assert.equal(failed.data.registration.payment.attempts, 1)
  assert.equal((await checkIn(event, failed.data.registration.referenceCode)).data.code, 'INVALID_REGISTRATION')
  const retried = await Promise.all([pay('success'), pay('success')])
  for (const { data: { registration } } of retried) {
    assert.equal(registration.status, 'CONFIRMED')
    assert.equal(registration.payment.amountCents, 15000)
    assert.equal(registration.payment.attempts, 2)
  }
  assert.equal(await prisma.payment.count({ where: { registrationId: id } }), 1)
})

test('check-in rejects invalid or wrong-event tickets and records a valid arrival once', async () => {
  const event = await makeEvent()
  const other = await makeEvent()
  const created = await register(event, bob)
  const { id } = created.data.registration
  const ticket = await request('/registrations/' + id, { user: bob })
  const reference = ticket.data.registration.referenceCode
  assert.equal((await checkIn(event, 'unknown-ticket')).data.code, 'INVALID_REGISTRATION')
  assert.equal((await checkIn(other, reference)).data.code, 'INVALID_REGISTRATION')

  const attempts = await Promise.all([checkIn(event, reference), checkIn(event, reference.toLowerCase())])
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 409])
  const success = attempts.find(({ status }) => status === 200).data.registration
  const duplicate = attempts.find(({ status }) => status === 409).data
  assert.equal(duplicate.code, 'ALREADY_CHECKED_IN')
  assert.equal(duplicate.checkedInAt, success.checkedInAt)

  const recent = await request('/admin/events/' + event.id + '/check-ins', { user: admin })
  assert.deepEqual(recent.data.checkIns.map(({ id }) => id), [id])
  const table = await request('/admin/events/' + event.id + '/registrations', { user: admin })
  assert.deepEqual(table.data.registrations.map(({ id }) => id), [id])
})
