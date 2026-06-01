import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import type { SeekerAddress } from './addressTypes'
import { formatAddressCityLine, formatAddressStreetLine } from './addressUtils'
import { fadeUpVariants } from './profileMotion'

export type AddressCardProps = {
  address: SeekerAddress
  menuOpen: boolean
  onToggleMenu: () => void
  onCloseMenu: () => void
  onSetDefault: () => void
  onEdit: () => void
  onDelete: () => void
  index?: number
}

export function AddressCard({
  address,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onSetDefault,
  onEdit,
  onDelete,
  index = 0,
}: AddressCardProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const isDefault = address.isPrimary

  useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onCloseMenu()
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen, onCloseMenu])

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.25, delay: index * 0.04 }}
      className={`rounded-lg px-3 py-3 transition-colors ${
        isDefault
          ? 'bg-[rgba(55,53,47,0.04)] ring-1 ring-inset ring-[rgba(55,53,47,0.1)]'
          : 'hover:bg-[rgba(55,53,47,0.03)]'
      }`}
    >
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-semibold text-[#37352f]">{address.label}</span>
            {isDefault ? (
              <motion.span
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="rounded-md bg-[rgba(55,53,47,0.1)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[rgba(55,53,47,0.65)]"
              >
                Default
              </motion.span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[rgba(55,53,47,0.75)] leading-snug">{formatAddressStreetLine(address)}</p>
          <p className="mt-0.5 text-sm text-[rgba(55,53,47,0.55)]">{formatAddressCityLine(address)}</p>
        </div>

        <div className="hidden sm:flex shrink-0 items-start gap-0.5">
          {!isDefault ? (
            <motion.button
              type="button"
              onClick={onSetDefault}
              className={btnClass}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              Set as default
            </motion.button>
          ) : null}
          <motion.button type="button" onClick={onEdit} className={btnClass} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            Edit
          </motion.button>
          <motion.button
            type="button"
            onClick={onDelete}
            className={`${btnClass} text-red-600 hover:bg-red-50 hover:text-red-700`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            Delete
          </motion.button>
        </div>

        <div className="relative sm:hidden shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={onToggleMenu}
            className="rounded-md p-2 text-[rgba(55,53,47,0.55)] hover:bg-[rgba(55,53,47,0.06)]"
            aria-label="Address actions"
            aria-expanded={menuOpen}
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="5" r="1.5" />
              <circle cx="12" cy="12" r="1.5" />
              <circle cx="12" cy="19" r="1.5" />
            </svg>
          </button>
          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                initial="hidden"
                animate="visible"
                exit="hidden"
                variants={fadeUpVariants}
                className="absolute right-0 top-full z-20 mt-1 w-44 rounded-lg border border-[rgba(55,53,47,0.09)] bg-white py-1 shadow-lg"
              >
                {!isDefault ? (
                  <MenuItem onClick={() => { onCloseMenu(); onSetDefault() }}>Set as default</MenuItem>
                ) : null}
                <MenuItem onClick={() => { onCloseMenu(); onEdit() }}>Edit</MenuItem>
                <MenuItem onClick={() => { onCloseMenu(); onDelete() }} className="text-red-600 hover:bg-red-50">
                  Delete
                </MenuItem>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </motion.li>
  )
}

const btnClass =
  'rounded-md px-2.5 py-1.5 text-xs font-medium text-[rgba(55,53,47,0.65)] hover:bg-[rgba(55,53,47,0.06)] transition'

function MenuItem({
  children,
  onClick,
  className = '',
}: {
  children: import('react').ReactNode
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full px-3 py-2 text-left text-sm text-[#37352f] hover:bg-[rgba(55,53,47,0.04)] ${className}`}
    >
      {children}
    </button>
  )
}
