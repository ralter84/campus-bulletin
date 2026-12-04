import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { z } from 'zod'

const cookieName = 'campus_session'
const sessionSeconds = 8 * 60 * 60
const publicUser = { id: true, fullName: true, email: true, role: true }

const password = z.string().min(1).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Password must be at most 72 bytes.',
)

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password,
})

const signupSchema = loginSchema.extend({
  fullName: z.string().trim().min(1, 'Enter your full name.').max(100),
  password: password.refine(
    (value) => value.length >= 12,
    'Use at least 12 characters.',
  ),
})

function validationError(response, error) {
  return response.status(400).json({
    code: 'VALIDATION_ERROR',
    message: 'Check the highlighted fields.',
    fields: z.flattenError(error).fieldErrors,
  })
}

function loginRequired(response) {
  return response.status(401).json({
    code: 'UNAUTHENTICATED',
    message: 'Please log in.',
  })
}

export default function createAuthRouter(prisma) {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('Set JWT_SECRET in server/.env before starting the API.')
  }

  const router = Router()
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }

  router.post('/signup', async (request, response) => {
    const result = signupSchema.safeParse(request.body)
    if (!result.success) return validationError(response, result.error)

    const { fullName, email, password } = result.data
    const passwordHash = await bcrypt.hash(password, 12)

    try {
      const user = await prisma.user.create({
        data: { fullName, email, passwordHash },
        select: publicUser,
      })
      return response.status(201).json({ user })
    } catch (error) {
      if (error.code !== 'P2002') throw error
      return response.status(409).json({
        code: 'EMAIL_IN_USE',
        message: 'An account already uses this email.',
        fields: { email: ['Use a different email or log in.'] },
      })
    }
  })

  router.post('/login', async (request, response) => {
    const result = loginSchema.safeParse(request.body)
    if (!result.success) return validationError(response, result.error)

    const { email, password } = result.data
    const user = await prisma.user.findUnique({
      where: { email },
      select: { ...publicUser, passwordHash: true },
    })

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      })
    }

    const token = jwt.sign({}, secret, {
      algorithm: 'HS256',
      subject: String(user.id),
      expiresIn: sessionSeconds,
    })

    const { passwordHash, ...profile } = user
    return response
      .cookie(cookieName, token, {
        ...cookieOptions,
        maxAge: sessionSeconds * 1000,
      })
      .json({ user: profile })
  })

  async function readUser(request) {
    const token = (request.get('Cookie') ?? '')
      .split(';')
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(`${cookieName}=`))
      ?.slice(cookieName.length + 1)

    if (!token) return null

    let claims
    try {
      claims = jwt.verify(token, secret, { algorithms: ['HS256'] })
    } catch {
      return null
    }

    const id = Number(claims.sub)
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
      return null
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: publicUser,
    })
    return user
  }

  async function requireAuth(request, response, next) {
    const user = await readUser(request)
    if (!user) return loginRequired(response)

    request.user = user
    next()
  }

  router.get('/me', requireAuth, (request, response) => {
    response.set('Cache-Control', 'no-store').json({ user: request.user })
  })

  router.post('/logout', (_request, response) => {
    response.clearCookie(cookieName, cookieOptions).status(204).end()
  })

  return { router, requireAuth, readUser }
}
