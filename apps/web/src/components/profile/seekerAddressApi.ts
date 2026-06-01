import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/apiClient'
import type { SeekerAddress } from './addressTypes'

export async function fetchSeekerAddresses(): Promise<SeekerAddress[]> {
  return apiGet<SeekerAddress[]>('/api/v1/seeker/addresses')
}

export async function createSeekerAddress(payload: Record<string, unknown>): Promise<SeekerAddress> {
  return apiPost<SeekerAddress>('/api/v1/seeker/addresses', payload)
}

export async function updateSeekerAddress(id: string, payload: Record<string, unknown>): Promise<SeekerAddress> {
  return apiPut<SeekerAddress>(`/api/v1/seeker/addresses/${id}`, payload)
}

export async function deleteSeekerAddress(id: string): Promise<void> {
  await apiDelete(`/api/v1/seeker/addresses/${id}`)
}

export async function setPrimarySeekerAddress(id: string): Promise<SeekerAddress> {
  return apiPost<SeekerAddress>(`/api/v1/seeker/addresses/${id}/set-primary`)
}
