import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPasswordHash, ARGON2ID_HASH_OPTIONS } from '../src'

describe('hashPassword', () => {
  it('uses Argon2id configuration and verifies hashes', async () => {
    const password = 'password123!'

    const hash = await hashPassword(password)

    expect(hash).toContain('$argon2id$')
    expect(hash).toContain(`m=${ARGON2ID_HASH_OPTIONS.memoryCost}`)
    expect(hash).toContain(`t=${ARGON2ID_HASH_OPTIONS.timeCost}`)
    expect(await verifyPasswordHash(hash, password)).toBe(true)
    expect(await verifyPasswordHash(hash, 'wrong-password')).toBe(false)
  })
})
