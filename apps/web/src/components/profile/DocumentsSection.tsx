type DocumentRow = {
  id: string
  label: string
  hint: string
  status: string
}

const DOCUMENT_ROWS: DocumentRow[] = [
  {
    id: 'resume',
    label: 'Resume',
    hint: 'PDF or Word, up to 5 MB when upload is enabled',
    status: 'Coming soon',
  },
]

export function DocumentsSection() {
  return (
    <div className="space-y-0">
      {DOCUMENT_ROWS.map((doc) => (
        <div
          key={doc.id}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2.5 border-b border-gray-100"
        >
          <div className="min-w-0">
            <p className="text-sm text-gray-900">{doc.label}</p>
            <p className="text-xs text-gray-500 mt-0.5">{doc.hint}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-gray-400">{doc.status}</span>
            <button
              type="button"
              disabled
              className="text-xs font-medium text-gray-400 cursor-not-allowed"
              title="Resume upload will be available in a future update"
            >
              Upload
            </button>
          </div>
        </div>
      ))}
      <p className="pt-3 text-xs text-gray-500 leading-relaxed">
        Profile and KYC are used for matching today. Document upload is not enabled yet.
      </p>
    </div>
  )
}
