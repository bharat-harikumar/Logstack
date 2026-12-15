import { randomInt } from 'node:crypto'

// No 0/O, 1/l/I: the admin reads this out or types it for the user.
export const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
const LENGTH = 14

export function generateTempPassword(): string {
  return Array.from({ length: LENGTH }, () => TEMP_PASSWORD_ALPHABET[randomInt(TEMP_PASSWORD_ALPHABET.length)]).join('')
}
