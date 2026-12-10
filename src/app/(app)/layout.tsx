import { OnboardingGuard } from './onboarding-guard'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <OnboardingGuard>{children}</OnboardingGuard>
}
