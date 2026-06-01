import { lazy, type ComponentType } from 'react'
import { NotionSpinner } from '../components/layout/NotionSpinner'

export const JobsPage = lazy(() => import('../pages/JobsPage'))
export const JobDetailPage = lazy(() => import('../pages/JobDetailPage'))
export const SavedJobsPage = lazy(() => import('../pages/SavedJobsPage'))
export const ApplicationsPage = lazy(() => import('../pages/ApplicationsPage'))
export const PostJobPage = lazy(() => import('../pages/PostJobPage'))
export const MyJobsPage = lazy(() => import('../pages/MyJobsPage'))
export const JobApplicantsPage = lazy(() => import('../pages/JobApplicantsPage'))
export const ProfilePage = lazy(() => import('../pages/ProfilePage'))
export const EmployerProfilePage = lazy(() => import('../pages/EmployerProfilePage'))
export const NotificationsPage = lazy(() => import('../pages/NotificationsPage'))
export const EmployerDashboard = lazy(() => import('../pages/EmployerDashboard'))
export const EmployerOnboardingPage = lazy(() => import('../pages/EmployerOnboardingPage'))
export const SeekerOnboardingPage = lazy(() => import('../pages/SeekerOnboardingPage'))
export const SignInPage = lazy(() => import('../pages/SignInPage'))

export function PageLoader() {
  return <NotionSpinner fullScreen label="Loading page…" />
}

/** Wrap lazy page for React Router element prop */
export function lazyPage<P extends object>(Component: ComponentType<P>) {
  return Component
}
