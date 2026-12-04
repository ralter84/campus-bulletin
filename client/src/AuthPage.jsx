import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

const inputClass =
  'mt-1 block w-full border border-campus-green/40 bg-white px-4 py-3'

export default function AuthPage({ isSignUp = false, onLogin }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const title = isSignUp ? 'Sign Up' : 'Log In'

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    const formData = new FormData(event.currentTarget)
    const body = Object.fromEntries(formData)
    const endpoint = isSignUp ? 'signup' : 'login'

    setError('')
    setIsSubmitting(true)

    try {
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => null)

      if (!response.ok || !data?.user) {
        const fieldErrors = Object.values(data?.fields ?? {}).flat()
        setError(
          fieldErrors.join(' ') ||
            data?.message ||
            'Could not complete the request. Check that Express is running.',
        )
        return
      }

      if (isSignUp) {
        navigate('/login', { replace: true, state: { signupComplete: true } })
        return
      }
      onLogin(data.user)
      const destination = data.user.role === 'ADMIN' ? '/admin' : '/events'
      navigate(destination, { replace: true })
    } catch {
      setError('Could not reach the API. Check that Express is running.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="auth-title"
      className="mx-auto max-w-md px-6 py-8 sm:py-12"
    >
      <h1
        id="auth-title"
        className="headline border-b border-campus-green pb-3 text-4xl"
      >
        {title}
      </h1>

      {!isSignUp && location.state?.signupComplete && (
        <p role="status" className="mt-4 text-sm font-semibold">
          Account created. You can now log in.
        </p>
      )}

      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        {isSignUp && (
          <label className="block font-bold">
            Full name
            <input
              className={inputClass}
              name="fullName"
              autoComplete="name"
              required
            />
          </label>
        )}

        <label className="block font-bold">
          Email
          <input
            className={inputClass}
            name="email"
            type="email"
            autoComplete={isSignUp ? 'email' : 'username'}
            required
          />
        </label>

        <label className="block font-bold">
          Password
          <input
            className={inputClass}
            name="password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            minLength={isSignUp ? 12 : undefined}
            required
          />
        </label>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="headline w-full bg-campus-gold px-6 py-3 text-xl disabled:opacity-60"
        >
          {isSubmitting ? 'Please wait…' : title}
        </button>
      </form>

      <p className="mt-4 text-sm">
        {isSignUp ? 'Already have an account? ' : 'Need an account? '}
        <Link
          to={isSignUp ? '/login' : '/sign-up'}
          className="font-bold underline"
        >
          {isSignUp ? 'Log in' : 'Sign up'}
        </Link>
      </p>
    </section>
  )
}
