import type { App, Plugin } from 'vue'
import AdaptiveCursor from './components/AdaptiveCursor.vue'

type AdaptiveCursorPlugin = typeof AdaptiveCursor & Plugin

const plugin = AdaptiveCursor as AdaptiveCursorPlugin
plugin.install = (app: App) => {
  app.component(plugin.name || 'AdaptiveCursor', plugin)
}

export default plugin