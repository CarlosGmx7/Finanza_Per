import { OnboardingGuard } from './onboarding-guard'
import { QuickAddProvider } from './quick-add-context'
import { AppShell } from './app-shell'
import { DistributeProvider } from './distribute-context'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingGuard>
      <DistributeProvider>
        <QuickAddProvider>
          <AppShell>{children}</AppShell>
        </QuickAddProvider>
      </DistributeProvider>
    </OnboardingGuard>
  )
}
