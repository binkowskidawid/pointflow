'use client'

import { useSyncExternalStore } from 'react'
import type { LoginDto, LoginResponseDto } from '@pointflow/contracts'
import { API_ROUTES } from '@/lib/api-routes'

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous'
export type LoginCredentials = Pick<LoginDto, 'identifier' | 'password' | 'tenantId'>
export type AuthUser = LoginResponseDto['user']

type AuthState = {
  csrfToken: string | null
  user: AuthUser | null
  status: AuthStatus
}

const API_GATEWAY_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL || 'http://localhost:3001'
const AUTH_BASE_URL = `${API_GATEWAY_URL}/api/v1`

let authState: AuthState = {
  csrfToken: null,
  user: null,
  status: 'checking',
}
const listeners = new Set<() => void>()

function notifyListeners(): void {
  listeners.forEach((listener) => listener())
}

function setAuthState(nextState: AuthState): void {
  authState = nextState
  notifyListeners()
}

export function getCsrfToken(): string | null {
  return authState.csrfToken
}

export function getAuthStatus(): AuthStatus {
  return authState.status
}

export function setSession(csrfToken: string, user?: AuthUser): void {
  setAuthState({ csrfToken, user: user ?? authState.user, status: 'authenticated' })
}

export function clearSession(): void {
  setAuthState({ csrfToken: null, user: null, status: 'anonymous' })
}

export function subscribeToAuthState(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAuthSession(): AuthState {
  return useSyncExternalStore(
    subscribeToAuthState,
    () => authState,
    () => authState,
  )
}

export async function bootstrapSession(): Promise<void> {
  if (authState.csrfToken) {
    setAuthState({ csrfToken: authState.csrfToken, user: authState.user, status: 'authenticated' })
    return
  }

  try {
    const response = await fetch(`${AUTH_BASE_URL}${API_ROUTES.AUTH.CSRF}`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'X-Requested-With': 'pointflow' },
    })

    if (!response.ok) {
      clearSession()
      return
    }

    const { csrfToken } = (await response.json()) as { csrfToken: string }
    // GET /csrf does not return user — refetch /me to populate user
    const meResponse = await fetch(`${AUTH_BASE_URL}${API_ROUTES.AUTH.ME}`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    })

    if (!meResponse.ok) {
      clearSession()
      return
    }

    const user = (await meResponse.json()) as AuthUser
    setSession(csrfToken, user)
  } catch {
    clearSession()
  }
}

export async function logoutSession(): Promise<void> {
  try {
    const csrfToken = getCsrfToken()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken
    }
    const response = await fetch(`${AUTH_BASE_URL}${API_ROUTES.AUTH.LOGOUT}`, {
      method: 'POST',
      credentials: 'include',
      headers,
    })
    if (!response.ok && response.status !== 401) {
      throw new Error(`Logout failed with status ${response.status}`)
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[Auth] Logout request failed — clearing local session', error)
    }
  } finally {
    clearSession()
  }
}
