// Shared by the public form and the API. A phone number is optional.
export function validPhone(input) {
  const phone = input.trim()
  if (!phone) return true
  const number = phone.replace(/ *(?:ext\.?|x) *[0-9]{1,6}$/i, '')
  return /^\+?[0-9 ().-]+$/.test(number) &&
    /^[0-9]{7,15}$/.test(number.replace(/[+ ().-]/g, ''))
}
