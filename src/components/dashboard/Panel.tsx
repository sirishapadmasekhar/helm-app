import type { ReactNode } from 'react'
/** `connected` is false until the section reads live Supabase data; placeholders are labelled as such. */
export function Panel({ title, children, connected = false, className = '' }: { title: string; children?: ReactNode; connected?: boolean; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {!connected && <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11px] text-muted">Not connected yet</span>}
      </div>
      {children}
    </section>
  )
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted">{children}</p>
