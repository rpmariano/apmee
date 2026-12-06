import { describe, expect, it } from 'vitest'
import { getInitials, isPortugueseMobile } from './utils'

describe('getInitials', () => {
  it('usa primeiro e último nome', () => {
    expect(getInitials('Rui Pedro Mariano')).toBe('RM')
  })

  it('usa as duas primeiras letras de um nome único', () => {
    expect(getInitials('Mariano')).toBe('MA')
  })

  it('usa a parte local de um email', () => {
    expect(getInitials('admin@apmee.pt')).toBe('AD')
  })

  it('devolve AP quando não há nome', () => {
    expect(getInitials(null)).toBe('AP')
    expect(getInitials('   ')).toBe('AP')
  })
})

describe('isPortugueseMobile', () => {
  it.each(['912345678', '93 123 45 67', '+351 961234567', '00351921234567', '(91) 234-5678'])(
    'aceita %s',
    (phone) => {
      expect(isPortugueseMobile(phone)).toBe(true)
    }
  )

  it.each(['212345678', '+44 7911 123456', '', null, undefined])('rejeita %s', (phone) => {
    expect(isPortugueseMobile(phone)).toBe(false)
  })
})
