interface PageTabOption<T extends string> {
  value: T
  label: string
}

interface PageTabsProps<T extends string> {
  tabs: ReadonlyArray<PageTabOption<T>>
  value: T
  onChange: (value: T) => void
  ariaLabel: string
}

export function PageTabs<T extends string,>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: PageTabsProps<T>) {
  return (
    <div className="page-tabs" role="group" aria-label={ariaLabel}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          className={tab.value === value ? 'page-tab is-active' : 'page-tab'}
          aria-pressed={tab.value === value}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
