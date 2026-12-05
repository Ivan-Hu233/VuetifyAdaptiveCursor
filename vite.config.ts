import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'
import dts from 'vite-plugin-dts'

export default defineConfig({
  plugins: [
    vue(),
    // 项目根 tsconfig 只有 project references，不指定会让 dts 产出空声明
    dts({
      tsconfigPath: './tsconfig.app.json',
      insertTypesEntry: true,
      // 打平成单文件声明，避免产物里残留 .vue 导入导致消费方解析失败
      bundleTypes: true,
      include: ['src/index.ts', 'src/components/AdaptiveCursor.vue']
    })
  ],
  // 库产物不应带上 public 里的站点资源
  publicDir: false,
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      name: 'AdaptiveCursor',
      // package.json 声明了 type: module，UMD 必须用 .cjs 才能被 require
      fileName: (format) => `vuetify-adaptive-cursor.${format === 'umd' ? 'umd.cjs' : 'es.js'}`,
      formats: ['es', 'umd']
    },
    rollupOptions: {
      external: ['vue'],
      output: {
        globals: {
          vue: 'Vue'
        }
      }
    }
  }
})