import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { MotionModal } from '../animations/MotionModal'
import { reverseGeocodeStructured } from '../../lib/geocoding'
import { toast } from '../../lib/toast'
import {
  ADDRESS_LABELS,
  emptyAddressForm,
  type AddressFormState,
  type SeekerAddress,
} from './addressTypes'
import { addressToForm, formToPayload, sortAddressesPrimaryFirst, validateAddressForm } from './addressUtils'
import {
  createSeekerAddress,
  deleteSeekerAddress,
  fetchSeekerAddresses,
  setPrimarySeekerAddress,
  updateSeekerAddress,
} from './seekerAddressApi'
import { AddressCard } from './AddressCard'
import { btnPrimary, btnSecondary, inputClass, labelClass } from './profileStyles'

type JobSearchLocationSectionProps = {
  initialAddresses?: SeekerAddress[]
  onAddressesChange?: (addresses: SeekerAddress[]) => void
}

function LocationPinIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )
}

export function JobSearchLocationSection({
  initialAddresses,
  onAddressesChange,
}: JobSearchLocationSectionProps) {
  const [addresses, setAddresses] = useState<SeekerAddress[]>(initialAddresses ?? [])
  const [loading, setLoading] = useState(!initialAddresses)
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [chooserOpen, setChooserOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AddressFormState>(emptyAddressForm())
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  const publish = useCallback(
    (next: SeekerAddress[]) => {
      setAddresses(next)
      onAddressesChange?.(next)
    },
    [onAddressesChange],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await fetchSeekerAddresses()
      publish(list)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not load addresses')
    }
    setLoading(false)
  }, [publish])

  // Load once on mount; avoid re-syncing from parent props (stale after delete)
  useEffect(() => {
    if (initialAddresses && initialAddresses.length > 0) {
      publish(initialAddresses)
      setLoading(false)
    } else {
      void load()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only
  }, [])

  const openFormModal = (addr?: SeekerAddress) => {
    setChooserOpen(false)
    if (addr) {
      setEditingId(addr.id)
      setForm(addressToForm(addr))
    } else {
      setEditingId(null)
      setForm(emptyAddressForm())
    }
    setFormOpen(true)
  }

  const closeFormModal = () => {
    setFormOpen(false)
    setEditingId(null)
    setForm(emptyAddressForm())
  }

  const runCurrentLocation = () => {
    setChooserOpen(false)
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const structured = await reverseGeocodeStructured(pos.coords.latitude, pos.coords.longitude)
          if (!structured) {
            toast.error('Could not detect address from your location.')
            setLocating(false)
            return
          }
          setForm({
            label: 'Home',
            addressLine1: structured.addressLine1,
            addressLine2: '',
            landmark: '',
            area: structured.area,
            city: structured.city,
            state: structured.state,
            country: structured.country,
            pincode: structured.pincode || '',
            latitude: structured.latitude,
            longitude: structured.longitude,
          })
          setEditingId(null)
          setFormOpen(true)
          if (structured.country.toLowerCase() === 'india' && !structured.pincode) {
            toast.error('Add your 6-digit pincode to complete this address.')
          }
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Failed to save location')
        }
        setLocating(false)
      },
      (err) => {
        setLocating(false)
        if (err.code === err.PERMISSION_DENIED) {
          toast.error('Location permission denied.')
        } else {
          toast.error('Could not get your location.')
        }
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    )
  }

  const handleSaveForm = async () => {
    const validationError = validateAddressForm(form)
    if (validationError) {
      toast.error(validationError)
      return
    }
    setSaving(true)
    try {
      const payload = formToPayload(form, addresses.length === 0 && !editingId)
      if (editingId) {
        await updateSeekerAddress(editingId, payload)
        toast.success('Address updated.')
      } else {
        await createSeekerAddress(payload)
        toast.success('Address added.')
      }
      closeFormModal()
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to save address')
    }
    setSaving(false)
  }

  const handleSetPrimary = async (id: string) => {
    const previous = addresses
    const optimistic = previous.map((a) => ({ ...a, isPrimary: a.id === id }))
    publish(sortAddressesPrimaryFirst(optimistic))
    setOpenMenuId(null)
    try {
      await setPrimarySeekerAddress(id)
      toast.success('Default location updated.')
      const list = await fetchSeekerAddresses()
      publish(list)
    } catch (e) {
      publish(previous)
      toast.error(e instanceof Error ? e.message : 'Failed to update default')
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this address?')) return
    const previous = addresses
    const optimistic = previous.filter((a) => a.id !== id)
    publish(optimistic)
    setOpenMenuId(null)
    try {
      await deleteSeekerAddress(id)
      toast.success('Address removed.')
      const list = await fetchSeekerAddresses()
      publish(list)
    } catch (e) {
      publish(previous)
      toast.error(e instanceof Error ? e.message : 'Failed to delete address')
    }
  }

  const sorted = sortAddressesPrimaryFirst(addresses)
  const hasAddresses = sorted.length > 0

  return (
    <div className="space-y-3">
      {loading ? (
        <p className="text-sm text-gray-400 py-6 text-center">Loading…</p>
      ) : !hasAddresses ? (
        <div className="rounded-md border border-dashed border-gray-200/80 px-4 py-10 text-center">
          <p className="text-sm text-gray-500">No job search location yet</p>
          <p className="mt-1 text-xs text-gray-400 max-w-sm mx-auto">
            Default location is used for jobs, alerts, recommendations, and distance.
          </p>
          <button
            type="button"
            onClick={() => setChooserOpen(true)}
            className={`${btnSecondary} mt-5 ring-1 ring-inset ring-gray-200/80`}
          >
            + Add Address
          </button>
        </div>
      ) : (
        <>
          <div className="flex justify-start sm:justify-end mb-1">
            <button type="button" onClick={() => setChooserOpen(true)} className={btnSecondary}>
              + Add Address
            </button>
          </div>
          <ul className="space-y-1 divide-y divide-[rgba(55,53,47,0.06)]">
            <AnimatePresence mode="popLayout">
            {sorted.map((addr, index) => (
              <AddressCard
                key={addr.id}
                address={addr}
                index={index}
                menuOpen={openMenuId === addr.id}
                onToggleMenu={() => setOpenMenuId((id) => (id === addr.id ? null : addr.id))}
                onCloseMenu={() => setOpenMenuId(null)}
                onSetDefault={() => void handleSetPrimary(addr.id)}
                onEdit={() => openFormModal(addr)}
                onDelete={() => void handleDelete(addr.id)}
              />
            ))}
            </AnimatePresence>
          </ul>
        </>
      )}

      <MotionModal
        open={chooserOpen}
        onClose={() => setChooserOpen(false)}
        panelClassName="relative z-10 w-full max-w-sm rounded-t-2xl sm:rounded-xl border border-[rgba(55,53,47,0.09)] bg-white p-5 shadow-2xl shadow-black/10"
      >
        <h3 className="text-base font-semibold text-[#37352f]">Add address</h3>
        <p className="mt-1 text-sm text-[rgba(55,53,47,0.55)]">Choose how you want to add it</p>
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={runCurrentLocation}
            disabled={locating}
            className="flex w-full items-center gap-3 rounded-lg border border-[rgba(55,53,47,0.09)] px-4 py-3.5 text-left hover:bg-[rgba(55,53,47,0.04)] transition"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[rgba(55,53,47,0.06)] text-[#37352f]">
              <LocationPinIcon className="w-5 h-5" />
            </span>
            <span>
              <span className="block text-sm font-medium text-[#37352f]">Use current location</span>
              <span className="block text-xs text-[rgba(55,53,47,0.55)] mt-0.5">
                {locating ? 'Detecting…' : 'GPS + auto-fill address'}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => openFormModal()}
            className="flex w-full items-center gap-3 rounded-lg border border-[rgba(55,53,47,0.09)] px-4 py-3.5 text-left hover:bg-[rgba(55,53,47,0.04)] transition"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[rgba(55,53,47,0.06)] text-[rgba(55,53,47,0.65)]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </span>
            <span>
              <span className="block text-sm font-medium text-[#37352f]">Enter manually</span>
              <span className="block text-xs text-[rgba(55,53,47,0.55)] mt-0.5">Type your full address</span>
            </span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => setChooserOpen(false)}
          className="mt-4 w-full rounded-lg py-2.5 text-sm font-medium text-[rgba(55,53,47,0.55)] hover:bg-[rgba(55,53,47,0.04)]"
        >
          Cancel
        </button>
      </MotionModal>

      <MotionModal
        open={formOpen}
        onClose={closeFormModal}
        panelClassName="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[rgba(55,53,47,0.09)] bg-white p-5 shadow-2xl shadow-black/10"
      >
        <h3 className="text-base font-semibold text-[#37352f]">{editingId ? 'Edit address' : 'Add address'}</h3>
        <div className="mt-4 space-y-3">
              <div>
                <label className={labelClass}>Label</label>
                <select
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  className={inputClass}
                >
                  {ADDRESS_LABELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Full address / landmark *</label>
                <input
                  value={form.addressLine1}
                  onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
                  className={inputClass}
                  placeholder="House no., street, landmark"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Area / locality *</label>
                  <input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>City *</label>
                  <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>State *</label>
                  <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Country *</label>
                  <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Pincode {form.country.toLowerCase() === 'india' ? '*' : ''}</label>
                  <input
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    className={inputClass}
                    inputMode="numeric"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={closeFormModal} className={btnSecondary}>
                Cancel
              </button>
              <button type="button" onClick={() => void handleSaveForm()} disabled={saving} className={btnPrimary}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
      </MotionModal>
    </div>
  )
}
