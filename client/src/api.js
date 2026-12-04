
import { useEffect, useReducer, useState } from 'react'

export async function api(path, { body, ...options } = {}) {
  const response = await fetch(path, {
    ...options,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw Object.assign(new Error(data?.message ?? 'Could not complete the request. Try again.'), {
      status: response.status,
      code: data?.code,
      fields: data?.fields,
      registrationId: data?.registrationId,
      checkedInAt: data?.checkedInAt,
    })
  }
  return data
}

export function useApi(path) {
  const [response, setResponse] = useState(null)
  const [version, reload] = useReducer((value) => value + 1, 0)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResponse({ path, version, data })
      },
      (error) => {
        if (!controller.signal.aborted) setResponse({ path, version, error: error.message })
      },
    )
    return () => controller.abort()
  }, [path, version])

  const current = response && response.path === path && response.version === version ? response : null
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current), reload }
}
