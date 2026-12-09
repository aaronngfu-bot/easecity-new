import { cookies } from 'next/headers'
import { adminT, toAdminLang, type AdminLang, type AdminStrings } from '@/lib/admin-i18n'

/** Admin language for server components, from the site's language cookie. */
export function getAdminLang(): AdminLang {
  return toAdminLang(cookies().get('easecity-lang')?.value)
}

export function getAdminT(): { lang: AdminLang; t: AdminStrings } {
  const lang = getAdminLang()
  return { lang, t: adminT(lang) }
}
