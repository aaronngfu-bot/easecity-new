'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/context/LanguageContext'
import { toAdminLang, type AdminLang } from '@/lib/admin-i18n'
import { SkipLink } from '@/components/a11y/SkipLink'

const NAV = [
  { href: '/admin', key: 'dashboard' as const, icon: '◉' },
  { href: '/admin/users', key: 'users' as const, icon: '◎' },
  { href: '/admin/quotes', key: 'quotes' as const, icon: '◈' },
  { href: '/admin/orders', key: 'orders' as const, icon: '◈' },
  { href: '/admin/invoices', key: 'invoices' as const, icon: '◈' },
  { href: '/admin/receipts', key: 'receipts' as const, icon: '◈' },
  { href: '/admin/support', key: 'support' as const, icon: '☎' },
  { href: '/admin/contacts', key: 'contacts' as const, icon: '◇' },
  { href: '/admin/blog', key: 'blog' as const, icon: '▤' },
  { href: '/admin/media', key: 'media' as const, icon: '▣' },
  { href: '/admin/settings', key: 'settings' as const, icon: '⚙' },
  { href: '/admin/logs', key: 'logs' as const, icon: '◆' },
]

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

  return (
    <div className="flex h-screen overflow-hidden bg-bg-void text-text-primary">
      <SkipLink />
      <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-bg-void">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href="/admin" className="flex min-w-0 items-center gap-2">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-signal/30 bg-signal/10">
              <svg viewBox="0 0 36 36" className="h-5 w-5" aria-hidden="true">
                <circle cx="18" cy="6" r="1.2" fill="#52525b" />
                <circle cx="30" cy="18" r="1.2" fill="#52525b" />
                <circle cx="18" cy="30" r="1.2" fill="#52525b" />
                <circle cx="6" cy="18" r="1.2" fill="#52525b" />
                <circle cx="18" cy="18" r="3.5" fill="#00e5cc" opacity="0.3" />
                <circle cx="18" cy="18" r="2" fill="#00e5cc" />
              </svg>
            </div>
            <span className="min-w-0 truncate font-display text-sm font-semibold tracking-[-0.03em] text-text-primary">
              EaseCity{' '}
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal">
                {t.admin.brand}
              </span>
            </span>
          </Link>
        </div>
        <nav className="flex-1 space-y-1 p-3" aria-label={t.a11y.primaryNav}>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-11 items-center gap-3 rounded-md border border-transparent px-3 text-sm text-text-secondary transition-colors hover:border-border hover:bg-bg-surface hover:text-text-primary"
            >
              <span className="text-xs text-signal" aria-hidden="true">{item.icon}</span>
              <span className="min-w-0 truncate">{t.admin[item.key]}</span>
            </Link>
          ))}
        </nav>
        <div className="border-t border-border p-3">
          {/* Contact block — same hotline/email across all headers */}
          <div className="mb-2 space-y-1 px-3 py-2 font-mono text-[11px] text-text-muted">
            <a href="tel:+85239971396" className="block transition-colors hover:text-signal">
              3997 1396
            </a>
            <a href="mailto:info@easecity.hk" className="block transition-colors hover:text-signal">
              info@easecity.hk
            </a>
          </div>
          <Link
            href="/"
            className="flex min-h-10 items-center gap-2 rounded-md px-3 text-sm text-text-muted transition-colors hover:bg-bg-surface hover:text-signal"
          >
            {t.admin.backToSite}
          </Link>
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
            <AdminLangSwitch label={toAdminLang(language) === 'zh' ? '語言' : 'Language'} />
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
