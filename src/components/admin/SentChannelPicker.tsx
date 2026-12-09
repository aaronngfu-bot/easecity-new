'use client'

import { useEffect, useState } from 'react'
import { useAdminT } from '@/components/admin/useAdminT'
import { labelCls } from '@/components/admin/form-styles'
import { SENT_CHANNELS } from '@/lib/quote-acceptance'

/** "How did it reach the client?" radios for mark-as-sent confirmations. */
export function SentChannelPicker({ intro, onChange }: { intro: string; onChange: (channel: string) => void }) {
  const { t } = useAdminT()
  const ts = t.quoteStatus
  const [channel, setChannel] = useState<string>('message')
  // Each opening starts from the default, whatever was picked last time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onChange('message'), [])
  const pick = (c: string) => {
    setChannel(c)
    onChange(c)
  }
  return (
    <div className="space-y-3">
      <p>{intro}</p>
      <fieldset className="space-y-1.5">
        <legend className={`${labelCls} mb-1.5`}>{ts.channel}</legend>
        {SENT_CHANNELS.map((c) => (
          <label
            key={c}
            className="flex cursor-pointer items-start gap-2 rounded-md border border-border px-3 py-2 text-sm text-text-secondary transition-colors has-[:checked]:border-signal/50 has-[:checked]:bg-signal/5 has-[:checked]:text-text-primary"
          >
            <input type="radio" name="sent-channel" checked={channel === c} onChange={() => pick(c)} className="mt-0.5 accent-[var(--signal)]" />
            {ts.channels[c]}
          </label>
        ))}
      </fieldset>
    </div>
  )
}
