import axios, { AxiosHeaders, type AxiosError } from 'axios'
import { clearSession, getCsrfToken } from '@/lib/auth/session'

const apiClient = axios.create({
  baseURL: `${process.env.NEXT_PUBLIC_API_GATEWAY_URL || 'http://localhost:3001'}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  timeout: 10_000,
})

apiClient.interceptors.request.use((config) => {
  const csrfToken = getCsrfToken()
  if (csrfToken) {
    const normalizedHeaders = AxiosHeaders.from(config.headers ?? {})
    normalizedHeaders.set('X-CSRF-Token', csrfToken)
    config.headers = normalizedHeaders
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (process.env.NODE_ENV === 'development') {
      console.error('[API Error]', error.config?.url, error.response?.status, error.message)
    }

    // Session expired — redirect to login on 401
    if (error.response?.status === 401) {
      clearSession()
    }

    return Promise.reject(error)
  },
)

export { apiClient }
