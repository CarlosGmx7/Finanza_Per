import { useTranslations } from 'next-intl'

export default function Home() {
  const t = useTranslations('app')
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-2 p-6">
      <h1 className="text-2xl font-semibold">{t('name')}</h1>
      <p className="text-muted">{t('tagline')}</p>
    </main>
  )
}
