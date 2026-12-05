# vuetify-adaptive-cursor

一个独立的 Vue 3 组件，在 Vuetify 3 项目中实现自适应光标效果：圆环 → 按钮贴合 → 文本 I 形，全流程同一个元素形变。

## 安装

```bash
npm i vuetify-adaptive-cursor
```

## 使用

全局注册：

```ts
import { createApp } from 'vue'
import AdaptiveCursor from 'vuetify-adaptive-cursor'
import 'vuetify-adaptive-cursor/style.css'

createApp(App).use(AdaptiveCursor).mount('#app')
```

按需引入：

```vue
<script setup lang="ts">
import AdaptiveCursor from 'vuetify-adaptive-cursor'
import 'vuetify-adaptive-cursor/style.css'
</script>

<template>
  <AdaptiveCursor />
</template>
```

## 配置

| Prop | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | 总开关，关闭后恢复系统光标 |
| `color` | `string` | `currentColor` | 默认 / 按钮 / 文本描边色 |
| `accentColor` | `string` | `currentColor` | 链接态描边色 |
| `pad` | `number` | `5` | 吸附时相对元素边界的外扩距离（px） |
| `maxOffset` | `number` | - | 吸附态朝鼠标方向的最大偏移（px） |
| `absorbDelay` | `number` | - | 进入按钮到开始吸附的延迟（ms） |
| `stretch` | `boolean` | - | 高速移动时沿运动方向拉伸 |
| `crosshair` | `boolean` | - | 强制十字准星模式 |
| `hideNativeCursor` | `boolean` | - | 隐藏系统光标 |
| `zIndex` | `number` | - | 光标层级 |
| `disableOnTouch` | `boolean` | - | 触摸设备自动禁用 |
| `selector` | `string` | - | 追加可吸附的选择器，如 `.my-btn, [data-absorb]` |

组件会把光标元素 Teleport 到 `body`，同一页面建议只挂一个实例。

## License

MIT
