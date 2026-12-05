import { readFileSync, writeFileSync } from 'node:fs'

const ctsPath = new URL('../dist/index.d.cts', import.meta.url)
const ttsPath = new URL('../dist/index.d.ts', import.meta.url)

const bundled = readFileSync(ctsPath, 'utf8')

// 插件按 package.types 输出 .d.cts，这里补出 ESM 声明
writeFileSync(ttsPath, bundled)

// UMD 走 module.exports，CJS 声明必须用 export = 而不是 export default，且不能带 export {}
const cjs = bundled
  .replace('export default plugin;', 'export = plugin;')
  .replace(/export \{ \}\r?\n?/g, '')

writeFileSync(ctsPath, cjs)
