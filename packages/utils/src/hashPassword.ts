import * as argon2 from 'argon2'

export const ARGON2ID_HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 262144,
  timeCost: 4,
  parallelism: 4,
} as const

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2ID_HASH_OPTIONS)
}

export async function verifyPasswordHash(passwordHash: string, password: string): Promise<boolean> {
  return argon2.verify(passwordHash, password)
}
