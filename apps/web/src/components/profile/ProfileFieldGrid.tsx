type Field = { label: string; value: string }

type ProfileFieldGridProps = {
  fields: Field[]
  variant?: 'grid' | 'stack'
}

export function ProfileFieldGrid({ fields, variant = 'stack' }: ProfileFieldGridProps) {
  if (variant === 'grid') {
    return (
      <dl className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.label}>
            <dt className="text-xs font-medium text-gray-500">{f.label}</dt>
            <dd className="mt-1 text-sm text-gray-900">{f.value || '—'}</dd>
          </div>
        ))}
      </dl>
    )
  }

  return (
    <dl className="space-y-3">
      {fields.map((f) => (
        <div key={f.label} className="flex flex-col sm:flex-row sm:gap-6 sm:items-baseline">
          <dt className="text-xs font-medium text-gray-500 sm:w-36 shrink-0">{f.label}</dt>
          <dd className="text-sm text-gray-900 sm:flex-1">{f.value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
