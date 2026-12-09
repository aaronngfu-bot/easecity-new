/**
 * Line-item description convention, shared by the PDF, the client quote page
 * and the admin form: the first line is the item title; any further lines are
 * detail, and a detail line starting with "-", "*" or "•" is a bullet.
 */
export interface DescriptionParts {
  title: string
  details: { text: string; bullet: boolean }[]
}

export function splitDescription(description: string): DescriptionParts {
  const [title = '', ...rest] = description
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  return {
    title,
    details: rest.map((line) => {
      const marker = /^[-*•]\s*/.exec(line)
      return marker ? { text: line.slice(marker[0].length), bullet: true } : { text: line, bullet: false }
    }),
  }
}

/** Title only — for single-line contexts (receipts, Stripe line items, emails). */
export function descriptionTitle(description: string): string {
  return splitDescription(description).title
}
