import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'

describe('cn', () => {
  it('menggabungkan beberapa class', () => {
    expect(cn('px-2', 'py-1')).toBe('px-2 py-1')
  })

  it('mengabaikan nilai false/undefined', () => {
    expect(cn('px-2', false && 'hidden', undefined)).toBe('px-2')
  })

  it('class Tailwind yang bentrok: yang terakhir menang', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4')
  })
})
