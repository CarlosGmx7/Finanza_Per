import { OnboardingGuard } from './onboarding-guard'
import { QuickAddProvider } from './quick-add-context'
import { AppShell } from './app-shell'
import { DistributeProvider } from './distribute-context'
import { ThemeSync } from './theme-sync'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingGuard>
      <ThemeSync />
      <DistributeProvider>
        <QuickAddProvider>
          <AppShell>{children}</AppShell>
        </QuickAddProvider>
      </DistributeProvider>
    </OnboardingGuard>
  )
}
