/** Strips non-digit characters and optionally limits the string length. */
export function onlyDigits(value: string, maxLen?: number): string {
  const digits = value.replace(/\D/g, '')
  return maxLen !== undefined ? digits.slice(0, maxLen) : digits
}

/** Collapses extra internal spaces and trims outer whitespace from a person's name. */
export function cleanPersonName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

/** Normalizes a person's name (case- and accent-insensitive) for duplicate checks. */
export function normalizePersonName(raw: string): string {
  return cleanPersonName(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** Returns true when a client with the same normalized full name already exists. */
export function hasDuplicateClientName(raw: string, existingNames: readonly string[]): boolean {
  const target = normalizePersonName(raw)
  if (!target) return false
  return existingNames.some((n) => normalizePersonName(n) === target)
}

/** Validates a client's full name (requires at least first name and surname). */
export function validateClientName(raw: string): string | null {
  const clean = cleanPersonName(raw)
  if (!clean) {
    return 'Ingresa el nombre y apellido.'
  }
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ'-]+(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ'-]+)*$/.test(clean)) {
    return 'El nombre solo puede contener letras y espacios.'
  }
  const parts = clean.split(' ')
  if (parts.length < 2) {
    return 'Ingresa nombre y apellido (ej. Juan Pérez).'
  }
  const validWords = parts.filter((p) => p.replace(/['-]/g, '').length >= 2)
  if (validWords.length < 2) {
    return 'Ingresa el nombre y apellido completos (ej. Juan Pérez).'
  }
  return null
}

/** Validates an Ecuadorian 10-digit mobile phone number starting with 09. */
export function validatePhone(raw: string): string | null {
  const digits = onlyDigits(raw)
  if (!digits) return 'Ingresa el número de teléfono.'
  if (digits.length !== 10) return 'El teléfono debe tener 10 dígitos.'
  if (!digits.startsWith('09')) {
    return 'El celular debe empezar con 09 (ej. 0991234567).'
  }
  if (/^09(\d)\1{7}$/.test(digits)) {
    return 'Ingresa un número de teléfono válido.'
  }
  return null
}

/** Checks whether a 10-digit string passes Ecuadorian Registro Civil mod-10 cedula validation. */
export function isValidEcuadorianCedula(raw: string): boolean {
  return validateCedula(raw) === null
}

/** Validates an Ecuadorian 10-digit national ID (cédula), returning an error message or null. */
export function validateCedula(raw: string): string | null {
  const digits = onlyDigits(raw)
  if (!digits) return 'Ingresa el número de cédula.'
  if (digits.length !== 10) return 'La cédula debe tener 10 dígitos.'

  const prov = parseInt(digits.slice(0, 2), 10)
  if (!((prov >= 1 && prov <= 24) || prov === 30)) {
    return 'Código de provincia inválido en la cédula.'
  }

  const third = parseInt(digits[2], 10)
  if (third >= 6) {
    return 'El tercer dígito de la cédula no es válido.'
  }

  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2]
  let sum = 0
  for (let i = 0; i < 9; i++) {
    let prod = parseInt(digits[i], 10) * coefficients[i]
    if (prod >= 10) prod -= 9
    sum += prod
  }
  const expected = (10 - (sum % 10)) % 10
  if (expected !== parseInt(digits[9], 10)) {
    return 'Número de cédula ecuatoriana inválido.'
  }

  return null
}

