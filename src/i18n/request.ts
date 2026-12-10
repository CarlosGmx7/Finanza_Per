import { getRequestConfig } from 'next-intl/server'

export default getRequestConfig(async () => {
  const locale = 'es'
  return { locale, messages: (await import('../../messages/es.json')).default }
})
