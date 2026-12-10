import type { ComponentType } from 'react'
import { useStore, type Tab } from '../state/store'
import { AboutTab } from './tabs/AboutTab'
import { CheckTab } from './tabs/CheckTab'
import { ConnectionsTab } from './tabs/ConnectionsTab'
import { PartsTab } from './tabs/PartsTab'
import { StepTab } from './tabs/StepTab'

const TABS: { id: Tab; label: string; Content: ComponentType }[] = [
  { id: 'step', label: 'Step', Content: StepTab },
  { id: 'parts', label: 'Parts', Content: PartsTab },
  { id: 'connections', label: 'Connections', Content: ConnectionsTab },
  { id: 'check', label: 'Check', Content: CheckTab },
  { id: 'about', label: 'About', Content: AboutTab },
]

export function SidePanel() {
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const active = TABS.find((t) => t.id === tab) ?? TABS[0]!

  return (
    <aside className="flex min-h-0 flex-1 flex-col border-slate-200 bg-white lg:w-[400px] lg:flex-none lg:border-l">
      <div role="tablist" aria-label="Guide sections" className="flex shrink-0 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={active.id === t.id}
            aria-label={`${t.label} tab`}
            aria-controls="tab-panel"
            onClick={() => setTab(t.id)}
            className={`flex-1 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${
              active.id === t.id
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="tab-panel"
        aria-labelledby={`tab-${active.id}`}
        className="min-h-0 flex-1 overflow-y-auto p-4"
      >
        <active.Content />
      </div>
    </aside>
  )
}
