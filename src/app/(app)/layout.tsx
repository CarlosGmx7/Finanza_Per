import { SessionGuard } from '@/ui/session-guard'
import { OnboardingGuard } from './onboarding-guard'
import { QuickAddProvider } from './quick-add-context'
import { AppShell } from './app-shell'
import { DistributeProvider } from './distribute-context'
import { ThemeSync } from './theme-sync'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionGuard>
      <OnboardingGuard>
        <ThemeSync />
        <DistributeProvider>
          <QuickAddProvider>
            <AppShell>{children}</AppShell>
          </QuickAddProvider>
        </DistributeProvider>
      </OnboardingGuard>
    </SessionGuard>
  )
}
