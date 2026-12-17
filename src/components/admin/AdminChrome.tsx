'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ClipboardList, FileSpreadsheet, FileText, Image as ImageIcon, Inbox, LayoutDashboard, MessagesSquare, PenSquare,
  LogOut, Receipt, ScrollText, Settings, ShoppingCart, UserCircle, Users, type LucideIcon,
} from 'lucide-react'
import { signOut, useSession } from 'next-auth/react'
import { BrandMark } from '@/components/brand/BrandMark'
import { useLanguage } from '@/context/LanguageContext'
import { adminT, toAdminLang, type AdminLang, type AdminStrings } from '@/lib/admin-i18n'
import { SkipLink } from '@/components/a11y/SkipLink'

type NavKey = 'dashboard' | 'users' | 'quotes' | 'purchaseOrders' | 'orders' | 'invoices' | 'receipts' | 'support' | 'contacts' | 'blog' | 'media' | 'settings' | 'logs'
type NavItem = { href: string; key: NavKey; icon: LucideIcon }

const NAV: { group: keyof AdminStrings['chrome']['groups'] | null; items: NavItem[] }[] = [
  { group: null, items: [{ href: '/admin', key: 'dashboard', icon: LayoutDashboard }] },
  {
    group: 'sales',
    items: [
      { href: '/admin/quotes', key: 'quotes', icon: FileText },
      { href: '/admin/purchase-orders', key: 'purchaseOrders', icon: ClipboardList },
      { href: '/admin/invoices', key: 'invoices', icon: FileSpreadsheet },
      { href: '/admin/receipts', key: 'receipts', icon: Receipt },
      { href: '/admin/orders', key: 'orders', icon: ShoppingCart },
    ],
  },
  {
    group: 'people',
    items: [
      { href: '/admin/users', key: 'users', icon: Users },
      { href: '/admin/support', key: 'support', icon: MessagesSquare },
      { href: '/admin/contacts', key: 'contacts', icon: Inbox },
    ],
  },
  {
    group: 'content',
    items: [
      { href: '/admin/blog', key: 'blog', icon: PenSquare },
      { href: '/admin/media', key: 'media', icon: ImageIcon },
    ],
  },
  {
    group: 'system',
    items: [
      { href: '/admin/settings', key: 'settings', icon: Settings },
      { href: '/admin/logs', key: 'logs', icon: ScrollText },
    ],
  },
]

const isActive = (pathname: string, href: string) =>
  href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`)

/** EN / 繁中 for the console. Server-rendered admin pages read the cookie, so
 *  it is written before the refresh rather than left to the provider's effect. */
function AdminLangSwitch({ label }: { label: string }) {
  const router = useRouter()
  const { language, setLanguage } = useLanguage()
  const current = toAdminLang(language)
  const choose = (next: AdminLang) => {
    if (next === current) return
    document.cookie = `easecity-lang=${next}; path=/; max-age=31536000; samesite=lax`
    setLanguage(next)
    router.refresh()
  }
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-border p-0.5 text-xs">
      {([['en', 'EN'], ['zh', '繁中']] as const).map(([l, text]) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          aria-pressed={current === l}
          className={`min-h-7 rounded px-2.5 transition-colors ${current === l ? 'bg-signal/15 text-signal' : 'text-text-muted hover:text-text-primary'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export function AdminChrome({ children }: { children: React.ReactNode }) {
  const { t, language } = useLanguage()
  const at = adminT(toAdminLang(language))
  const pathname = usePathname() ?? ''
  const me = useSession().data?.user

  return (
    <div className="flex h-screen overflow-hidden bg-bg-void text-text-primary">
      <SkipLink />
      <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-bg-void">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={30} />
            <span className="min-w-0 truncate font-display text-sm font-semibold tracking-[-0.03em] text-text-primary">
              EaseCity{' '}
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal">
                {t.admin.brand}
              </span>
            </span>
          </Link>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label={t.a11y.primaryNav}>
          {NAV.map(({ group, items }) => (
            <div key={group ?? 'top'} className="space-y-0.5">
              {group && (
                <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted/80">{at.chrome.groups[group]}</p>
              )}
              {items.map((item) => {
                const active = isActive(pathname, item.href)
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex min-h-10 items-center gap-3 rounded-md border px-3 text-sm transition-colors ${
                      active
                        ? 'border-signal/25 bg-signal/10 text-text-primary'
                        : 'border-transparent text-text-secondary hover:border-border hover:bg-bg-surface hover:text-text-primary'
                    }`}
                  >
                    {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-signal" aria-hidden="true" />}
                    <Icon size={15} className={active ? 'text-signal' : 'text-text-muted'} aria-hidden />
                    <span className="min-w-0 truncate">{t.admin[item.key]}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="space-y-1 border-t border-border p-3">
          {/* Contact block — same hotline/email across all headers */}
          <div className="flex flex-wrap gap-x-3 px-3 pb-1 font-mono text-[11px] text-text-muted">
            <a href="tel:+85239971396" className="transition-colors hover:text-signal">3997 1396</a>
            <a href="mailto:info@easecity.hk" className="transition-colors hover:text-signal">info@easecity.hk</a>
          </div>
          {me && (
            <Link
              href="/admin/account"
              aria-current={pathname === '/admin/account' ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-md border px-3 py-1.5 transition-colors ${
                pathname === '/admin/account' ? 'border-signal/25 bg-signal/10' : 'border-transparent hover:border-border hover:bg-bg-surface'
              }`}
            >
              <UserCircle size={18} className="shrink-0 text-text-muted" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-sm text-text-primary">{me.name || me.email}</span>
                <span className="block truncate text-[11px] text-text-muted">{at.users.myAccount}</span>
              </span>
            </Link>
          )}
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="flex min-h-9 items-center rounded-md px-3 text-xs text-text-muted transition-colors hover:bg-bg-surface hover:text-signal"
            >
              {t.admin.backToSite}
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="flex min-h-9 items-center gap-1.5 rounded-md px-3 text-xs text-text-muted transition-colors hover:bg-bg-surface hover:text-status-danger"
            >
              <LogOut size={13} aria-hidden />
              {at.users.signOut}
            </button>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b border-border bg-bg-void px-6">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-text-muted">
              {t.admin.eyebrow}
            </p>
            <p className="truncate font-display text-sm font-semibold tracking-[-0.02em] text-text-primary">
              {t.admin.title}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <AdminLangSwitch label={at.chrome.language} />
            <div className="flex items-center gap-2 rounded-sm border border-signal/25 bg-signal/10 px-2.5 py-1">
              <div className="h-1.5 w-1.5 rounded-full bg-signal animate-signal-pulse" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal">
                {t.admin.online}
              </span>
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="control-canvas flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
