'use client'

import { useLanguage } from '@/context/LanguageContext'
import { adminT, toAdminLang, type AdminLang, type AdminStrings } from '@/lib/admin-i18n'

/** Admin strings in the language chosen with the site's EN / 繁中 switch. */
export function useAdminT(): { lang: AdminLang; t: AdminStrings } {
  const { language } = useLanguage()
  const lang = toAdminLang(language)
  return { lang, t: adminT(lang) }
}
