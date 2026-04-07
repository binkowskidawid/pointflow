import axios from 'axios'

// Unauthenticated axios instance — no JWT interceptors, public endpoints only
const publicApiClient = axios.create({
  baseURL: `${process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:3001'}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10_000,
})

export default publicApiClient
