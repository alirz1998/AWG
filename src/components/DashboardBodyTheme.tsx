'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

export default function DashboardBodyTheme() {
  const pathname = usePathname()

  useEffect(() => {
    const editorial = pathname === '/dashboard'
    document.body.classList.toggle('theme-editorial', editorial)
    return () => document.body.classList.remove('theme-editorial')
  }, [pathname])

  return null
}
