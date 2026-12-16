import type { CapacitorConfig } from '@capacitor/cli'

// La app Android sirve la exportación estática (`out/`) desde el propio .apk.
const config: CapacitorConfig = {
  appId: 'com.finanza.app',
  appName: 'Finanza',
  webDir: 'out',
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { backgroundColor: '#f3f6f4', launchShowDuration: 500, launchAutoHide: true, showSpinner: false },
  },
}

export default config
