'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** La portada solo lleva a Inicio (en el navegador: la exportación estática no tiene redirecciones de servidor). */
export default function Home() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/inicio/')
  }, [router])
  return null
}
