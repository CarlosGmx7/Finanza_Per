import { OnboardingGuard } from './onboarding-guard'
import { QuickAddProvider } from './quick-add-context'
import { DistributeProvider } from './distribute-context'
import { AppNav } from '@/ui/components/AppNav'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingGuard>
      <QuickAddProvider>
        <DistributeProvider>
          <AppNav />
          <div className="min-h-screen pb-28 md:pb-8 md:pl-60">{children}</div>
        </DistributeProvider>
      </QuickAddProvider>
    </OnboardingGuard>
  )
}
