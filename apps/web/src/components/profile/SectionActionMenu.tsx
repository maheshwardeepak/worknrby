import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { fadeUpVariants } from './profileMotion'

type SectionActionMenuProps = {
  isEditing: boolean
  onEdit?: () => void
  onDone?: () => void
}

export function SectionActionMenu({ isEditing, onEdit, onDone }: SectionActionMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  if (!onEdit) return null

  const handleAction = () => {
    if (isEditing) onDone?.()
    else onEdit()
    setOpen(false)
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Section options"
        className={`flex h-8 w-8 items-center justify-center rounded-md text-[rgba(55,53,47,0.45)] hover:bg-[rgba(55,53,47,0.06)] hover:text-[#37352f] ${
          open ? 'opacity-100 bg-[rgba(55,53,47,0.06)] text-[#37352f]' : 'opacity-0 group-hover/section:opacity-100 group-focus-within/section:opacity-100'
        }`}
        whileTap={{ scale: 0.92 }}
      >
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden>
          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zm0 4a2 2 0 110-4 2 2 0 010 4zm0 4a2 2 0 110-4 2 2 0 010 4z" />
        </svg>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={fadeUpVariants}
            className="absolute right-0 z-30 mt-1 min-w-[9rem] rounded-lg border border-[rgba(55,53,47,0.09)] bg-white py-1 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleAction}
              className="flex w-full items-center px-3 py-2 text-left text-sm text-[#37352f] hover:bg-[rgba(55,53,47,0.04)]"
            >
              {isEditing ? 'Done editing' : 'Edit section'}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
