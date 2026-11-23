// App stays portrait-locked, but the portrait screen is declared OPTIONAL so
// Google Play doesn't block tablets, Chromebooks and Android XR devices.
const { withAndroidManifest } = require('expo/config-plugins')
module.exports = function withOptionalPortrait(config) {
  return withAndroidManifest(config, (cfg) => {
    const m = cfg.modResults.manifest
    m['uses-feature'] = m['uses-feature'] || []
    const name = 'android.hardware.screen.portrait'
    const f = m['uses-feature'].find((x) => x.$ && x.$['android:name'] === name)
    if (f) f.$['android:required'] = 'false'
    else m['uses-feature'].push({ $: { 'android:name': name, 'android:required': 'false' } })
    return cfg
  })
}
