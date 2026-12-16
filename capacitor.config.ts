import type { CapacitorConfig } from '@capacitor/cli'

// La app Android sirve la exportación estática (`out/`) desde el propio .apk.
const config: CapacitorConfig = {
  appId: 'com.finanza.app',
  appName: 'Finanza',
  webDir: 'out',
  // Android 15+ (targetSdk 35) fuerza edge-to-edge: 'auto' deja la vista web fuera de las barras del sistema.
  android: { allowMixedContent: false, adjustMarginsForEdgeToEdge: 'auto' },
  plugins: {
    SplashScreen: { backgroundColor: '#f3f6f4', launchShowDuration: 500, launchAutoHide: true, showSpinner: false },
    // Pantalla completa (edge-to-edge): pide a Android que achique la vista web cuando sale el teclado.
    Keyboard: { resizeOnFullScreen: true },
  },
}

export default config
