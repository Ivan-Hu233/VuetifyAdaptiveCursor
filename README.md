# vuetify-adaptive-cursor

一个面向 Vue 3 的自适应光标组件，可在普通指针、按钮吸附、链接强调、文本 I 形光标、拖拽提示、尺寸调整和十字准星之间平滑切换。组件不依赖 Vuetify，可直接用于 Vue 3 项目；识别 Vuetify 3 的 `.v-btn` 按钮。

## 功能

- 使用单个光标元素完成圆环、按钮边界贴合、链接强调、文本光标和尺寸调整等状态切换。
- 按钮悬停后延迟吸附，可配置边距和吸附偏移。
- 悬停可调整尺寸的元素时，圆环收拢成沿轴的细线并淡入双向箭头，支持横向、竖向和斜向。
- 支持移动拉伸、十字准星（圆环收拢后从中心展开）、减少动态效果偏好和触屏设备禁用。
- 通过 `selector` 添加项目自定义的可吸附元素。
- 光标元素通过 Teleport 挂载到 `body`，鼠标静止时暂停动画循环。

## 环境要求

- Vue `^3.3.0`。
- 使用项目源码运行测试页：Bun 1.4.5 或更新版本。
- GitHub 发布工作流使用 Node.js 22 和 Bun 1.4.5。

## 安装

```bash
npm install vuetify-adaptive-cursor
```

组件将 Vue 声明为 peer dependency，使用项目需要先安装 Vue。

## 使用

### 全局注册

```ts
import { createApp } from 'vue'
import AdaptiveCursor from 'vuetify-adaptive-cursor'
import 'vuetify-adaptive-cursor/style.css'
import App from './App.vue'

createApp(App).use(AdaptiveCursor).mount('#app')
```

全局注册后，在应用模板中使用：

```vue
<template>
  <AdaptiveCursor />
</template>
```

### 局部引入

```vue
<script setup lang="ts">
import AdaptiveCursor from 'vuetify-adaptive-cursor'
import 'vuetify-adaptive-cursor/style.css'
</script>

<template>
  <AdaptiveCursor color="#1867c0" accent-color="#9c27b0" />
</template>
```

组件样式需要单独导入一次。一个页面建议只创建一个实例，避免重复注册指针事件和重复渲染光标。

## 参数

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `true` | 总开关。关闭时移除监听并恢复系统光标。 |
| `color` | `string` | `currentColor` | 默认、按钮和文本状态的描边颜色，支持 CSS 颜色。 |
| `accentColor` | `string` | `currentColor` | 链接状态的描边颜色。 |
| `pad` | `number` | `5` | 吸附状态超出目标边界的距离，单位为 px。 |
| `maxOffset` | `number` | `1.5` | 吸附后朝鼠标方向偏移的最大距离，单位为 px；设为 `0` 时对齐中心。 |
| `absorbDelay` | `number` | `35` | 指针进入按钮后开始吸附前的等待时间，单位为 ms。 |
| `stretch` | `boolean` | `true` | 快速移动时沿指针运动方向拉伸近圆形光标。 |
| `followToFree` | `number` | `0.25` | 从吸附状态返回自由跟随状态的过渡速率。 |
| `followToAbsorb` | `number` | `0.3` | 从自由跟随切换到按钮吸附状态的过渡速率。 |
| `crosshair` | `boolean` | `false` | 强制整页显示十字准星。 |
| `hideNativeCursor` | `boolean` | `true` | 是否隐藏系统指针。 |
| `zIndex` | `number` | `99999` | 光标覆盖层的层级。 |
| `disableOnTouch` | `boolean` | `true` | 检测到触屏设备时禁用组件。 |
| `selector` | `string` | `''` | 额外的按钮吸附选择器，可使用逗号分隔多个 CSS 选择器。 |

例如，按页面状态控制启用与颜色：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const isCursorEnabled = ref(true)
</script>

<template>
  <AdaptiveCursor
    :enabled="isCursorEnabled"
    color="#1867c0"
    accent-color="#9c27b0"
    :pad="8"
    selector=".custom-action, [data-absorb]"
  />
</template>
```

## 元素识别

组件根据指针下方元素自动选择光标状态：

| 状态 | 默认识别元素 |
| --- | --- |
| 链接 | `a[href]`、`area[href]`、`[role="link"]` |
| 按钮吸附 | `button`、按钮类 input、`select`、`summary`、`[role="button"]`、Vuetify `.v-btn`、`selector` 匹配项 |
| 文本 | 文本输入框、`textarea`、`contenteditable`、标题、段落、列表项和引用 |
| 拖拽 | `[draggable="true"]`、`.drag-zone` |
| 尺寸调整 | 元素的 CSS `cursor` 为 `ew-resize`、`ns-resize`、`nwse-resize`、`nesw-resize` 及其别名（如 `col-resize`、`row-resize`） |
| 十字准星 | `canvas`、图片、视频、iframe、`.crosshair-zone` |

也可以通过 `data-cursor` 指定状态：`button`、`link`、`text`、`drag`、`crosshair`，以及下方尺寸调整表格中的任意 cursor 值。

```html
<div data-cursor="crosshair">十字准星区域</div>
<button data-absorb>自定义吸附按钮</button>
<div data-cursor="nwse-resize">显式指定斜向调整</div>
```

`data-cursor` 会优先于自动识别规则。`data-cursor="button"` 会启用按钮吸附；其他值只切换对应光标状态。

### 尺寸调整状态

指针移入声明了 resize 类 `cursor` 的元素时自动匹配朝向，也可用 `data-cursor` 指定：

| cursor 值 | 朝向 |
| --- | --- |
| `ew-resize`、`col-resize`、`e-resize`、`w-resize` | 横向 ↔ |
| `ns-resize`、`row-resize`、`n-resize`、`s-resize` | 竖向 ↕ |
| `nwse-resize`、`nw-resize`、`se-resize` | 斜向 ↖↘ |
| `nesw-resize`、`ne-resize`、`sw-resize` | 斜向 ↗↙ |

```html
<div style="cursor: ew-resize">横向调整</div>
<div data-cursor="nwse-resize">斜向调整</div>
```

圆环先收拢成沿轴细线再淡入箭头，斜向额外旋转 45°，切换无跳变；该状态不吸附、不拉伸。隐藏系统光标时组件会临时读取元素 cursor，结果缓存约 0.5 秒。

## 自定义 selector

`selector` 是标准 CSS 选择器字符串。组件会把它追加到按钮识别规则中，因此匹配的元素会按“按钮”处理：指针停留超过 `absorbDelay` 后，光标会吸附到元素边界，并应用 `pad`、`maxOffset` 等按钮参数。它只改变光标识别，不会让元素自动获得点击、键盘操作或按钮语义。

### 给指定元素添加吸附效果

```vue
<script setup lang="ts">
import AdaptiveCursor from 'vuetify-adaptive-cursor'
</script>

<template>
  <AdaptiveCursor selector=".magnetic-card, [data-cursor-target]" />

  <div class="magnetic-card">
    卡片内部任意位置都会匹配这个吸附目标
  </div>

  <div data-cursor-target>
    通过 data 属性标记的吸附目标
  </div>
</template>
```

选择器支持常见 CSS 写法：

| 写法 | 示例 | 匹配内容 |
| --- | --- | --- |
| 类 | `.magnetic-card` | 带有 `magnetic-card` 类的元素 |
| ID | `#submit-area` | ID 为 `submit-area` 的元素 |
| 属性 | `[data-cursor-target]` | 带有该属性的元素 |
| 属性值 | `[data-kind="action"]` | 属性值为 `action` 的元素 |
| 后代 | `.toolbar .action` | `.toolbar` 内部匹配 `.action` 的元素 |
| 多个目标 | `.magnetic-card, [data-cursor-target]` | 任一选择器匹配的元素 |

建议用专用类名或 `data-*` 属性标记目标，避免把页面中过多的普通元素设置为吸附目标。属性值中有空格、逗号等字符时，遵循 CSS 选择器的转义规则。

### Vue 动态设置

可以把选择器保存在响应式变量中；变量变化后组件会重新建立识别规则：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const cursorSelector = ref('.magnetic-card, [data-cursor-target]')
</script>

<template>
  <AdaptiveCursor :selector="cursorSelector" />
</template>
```

`selector` 是字符串类型，静态使用时直接写 `selector=".magnetic-card, [data-cursor-target]"`；动态使用时使用 `:selector="cursorSelector"`。不要写成 `:selector="[data-cursor-target]"`，这会被 Vue 当作 JavaScript 表达式，而不是 CSS 选择器。

### 匹配范围与优先级

- 组件会从指针下方的元素向上查找最近的匹配祖先，因此指针悬停在目标内部的图标或文字上也能触发吸附。
- `data-cursor` 显式指定状态的优先级最高。例如元素同时匹配 `selector` 且设置了 `data-cursor="crosshair"`，最终显示准星，不会吸附。
- 内置链接规则先于按钮规则判断。链接即使匹配了 `selector`，默认仍显示链接状态；若希望它成为按钮吸附目标，可明确设置 `data-cursor="button"`。
- 普通 `<button>`、Vuetify `.v-btn` 等内置按钮无需加入 `selector`。它主要用于自定义卡片、图标容器或其他非标准按钮元素。

`selector` 必须是有效的 CSS 选择器。无效选择器会在浏览器匹配元素时抛出错误；改动选择器后可在测试页悬停目标确认状态与边界吸附效果。

## 事件与方法

| 事件 / 方法 | 参数 | 说明 |
| --- | --- | --- |
| `@absorb` | `element: Element` | 光标吸附到按钮时触发。 |
| `@release` | 无 | 光标离开按钮吸附状态时触发。 |
| `@type-change` | `type, element` | 光标切换到链接、按钮、文本、拖拽、尺寸调整或准星状态时触发。 |
| `refresh()` | 无 | 手动重新计算指针下方目标，适用于列表渲染或布局变更后。 |

`refresh()` 可通过组件模板引用调用：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import AdaptiveCursor from 'vuetify-adaptive-cursor'

const cursor = ref<InstanceType<typeof AdaptiveCursor>>()

function refreshCursor() {
  cursor.value?.refresh()
}
</script>

<template>
  <AdaptiveCursor ref="cursor" />
  <button @click="refreshCursor">刷新目标检测</button>
</template>
```

## 本地测试页面

仓库首页是组件的交互测试页，包含按钮吸附、链接强调、文本光标、自定义选择器、拖拽区域、尺寸调整区域和准星区域，并可实时调整颜色、吸附边距、拉伸、准星及总开关。

```bash
bun install --frozen-lockfile
bun run dev
```

按终端提示打开本地地址并移动鼠标进行测试。关闭“启用自适应光标”后应恢复系统指针。测试页不需要安装 Vuetify；其中的按钮样式用于模拟 Material 风格，组件本身也会识别 Vuetify 的 `.v-btn`。

## 构建

```bash
bun run build
```

构建产物写入 `dist/`，包含 ESM、UMD、类型声明和 CSS，可用于 npm 发布。

## 手动发布

仓库包含 GitHub Actions 的 `Release` 工作流，通过仓库的 **Actions → Release → Run workflow** 手动触发：

1. 选择 `patch`、`minor` 或 `major` 版本递增类型。
2. 工作流使用当前 `package.json` 版本递增，并运行构建。
3. 提交新的 `package.json` 版本号，推送对应的 `v<版本号>` 标签。
4. 将包发布到 npm，并创建带自动生成说明的 GitHub Release。

首次使用前，在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 添加 `NPM_TOKEN` Secret。该值需为具有 `vuetify-adaptive-cursor` 发布权限的 npm Automation/Publish token。GitHub Actions 还需要允许工作流写入仓库内容，以提交版本、推送标签和创建 Release；工作流声明了 `contents: write` 与 `id-token: write` 权限用于此流程及 npm provenance。

发布前请确保触发分支已包含希望发布的代码，且新版本对应的 Git 标签尚不存在。发布提交会直接推送回手动触发的分支。

## License

MIT
