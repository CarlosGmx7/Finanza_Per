/** El trigger de invitación llega a veces como mensaje genérico de Supabase. */
export function isClosedSignupError(message: string | undefined | null): boolean {
  if (!message) return false
  return message.includes('registro_cerrado') || message.includes('Database error saving new user')
}
