<script setup lang="ts">
import { ref } from 'vue'
import AdaptiveCursor from './components/AdaptiveCursor.vue'

const isCursorEnabled = ref(true)
const isCrosshairEnabled = ref(false)
const isStretchEnabled = ref(true)
const cursorColor = ref('#1867c0')
const accentColor = ref('#9c27b0')
const pad = ref(6)
const cursorType = ref('自由移动')
const targetName = ref('移动指针查看效果')
const message = ref('试试悬停不同类型的元素')

function handleAbsorb(element: Element) {
  targetName.value = element.getAttribute('aria-label') || element.textContent?.trim() || '按钮'
}

function handleRelease() {
  targetName.value = '未吸附'
}

function handleTypeChange(type: string) {
  const labels: Record<string, string> = {
    button: '按钮',
    link: '链接',
    text: '文本',
    drag: '拖拽',
    crosshair: '准星',
    'ew-resize': '横向调整',
    'ns-resize': '竖向调整',
    'nwse-resize': '斜向调整',
    'nesw-resize': '斜向调整'
  }
  cursorType.value = labels[type] || '自由移动'
}

function handleAction() {
  message.value = `按钮已点击 · ${new Date().toLocaleTimeString()}`
}
</script>

<template>
  <AdaptiveCursor :enabled="isCursorEnabled" :color="cursorColor" :accent-color="accentColor" :pad="pad"
    :stretch="isStretchEnabled" :crosshair="isCrosshairEnabled" selector="[data-absorb]" :disable-on-touch="false"
    @absorb="handleAbsorb" @release="handleRelease" @type-change="handleTypeChange" />

  <main class="page-shell">
    <header class="topbar">
      <a class="brand" href="#top" aria-label="回到页面顶部">
        <span class="brand-mark">A</span>
        <span>Adaptive Cursor</span>
      </a>
      <span class="version-tag">LIVE PLAYGROUND</span>
    </header>

    <section id="top" class="hero">
      <p class="eyebrow"><span class="status-dot"></span> VUE 3 COMPONENT PLAYGROUND</p>
      <h1>让指针，<span>自适应每一次交互。</span></h1>
      <p class="intro">
        移动指针，试试按钮吸附、链接高亮、文本光标和准星区域。
        右侧控制面板可以实时调整组件属性。
      </p>
    </section>

    <div class="workspace">
      <section id="playground" class="demo-panel" aria-label="光标交互演示">
        <div class="panel-heading">
          <div>
            <p class="section-label">INTERACTIVE ELEMENTS</p>
            <h2>试试不同的交互</h2>
          </div>
          <span class="live-badge"><span></span> LIVE</span>
        </div>

        <div class="demo-content">
          <div class="demo-group">
            <p class="group-label">按钮 · 吸附与形变</p>
            <div class="button-row">
              <button class="button button-primary" type="button" @click="handleAction">主要按钮</button>
              <button class="button button-light" type="button" @click="handleAction">次要按钮</button>
              <button class="icon-button" type="button" aria-label="收藏" @click="handleAction">♡</button>
            </div>
            <p class="feedback" aria-live="polite">{{ message }}</p>
          </div>

          <div class="demo-group">
            <p class="group-label">链接 · 强调色</p>
            <a class="demo-link" href="#controls">查看控制面板 <span aria-hidden="true">↗</span></a>
          </div>

          <div class="demo-group">
            <p class="group-label">文本 · I 形光标</p>
            <h3>自然地划过内容</h3>
            <p class="sample-copy">
              这是用于测试文本状态的段落。移动指针经过文字，光标会切换为纤细的 I 形；
              点击下面的输入框，也可以验证表单元素的行为。
            </p>
            <input class="text-input" type="text" placeholder="在这里输入文字…" aria-label="文本输入测试" />
          </div>

          <div class="demo-group">
            <p class="group-label">自定义选择器 · data-absorb</p>
            <button class="button button-custom" type="button" data-absorb @click="handleAction">
              自定义吸附目标
            </button>
          </div>

          <div class="demo-group">
            <p class="group-label">特殊区域</p>
            <div class="special-row">
              <div class="special-card crosshair-zone" data-cursor="crosshair">
                <span class="special-icon">⌖</span>
                <span>准星区域</span>
              </div>
              <div class="special-card drag-zone" draggable="true">
                <span class="special-icon">⠿</span>
                <span>可拖拽区域</span>
              </div>
            </div>
          </div>

          <div class="demo-group">
            <p class="group-label">尺寸调整 · 横向 / 竖向 / 斜向</p>
            <div class="resize-row">
              <div class="resize-handle resize-h" aria-label="横向调整">
                <span>↔ 横向</span>
              </div>
              <div class="resize-handle resize-v" aria-label="竖向调整">
                <span>↕ 竖向</span>
              </div>
              <div class="resize-handle resize-d" aria-label="斜向调整">
                <span>⤢ 斜向</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <aside id="controls" class="control-panel" aria-label="光标设置">
        <div class="panel-heading">
          <div>
            <p class="section-label">LIVE CONTROLS</p>
            <h2>调整设置</h2>
          </div>
          <span class="settings-icon" aria-hidden="true">⚙</span>
        </div>

        <div class="control-list">
          <label class="toggle-row">
            <span><strong>启用自适应光标</strong><small>关闭后恢复系统指针</small></span>
            <input v-model="isCursorEnabled" type="checkbox" />
          </label>
          <label class="toggle-row">
            <span><strong>强制准星模式</strong><small>始终显示十字准星</small></span>
            <input v-model="isCrosshairEnabled" type="checkbox" />
          </label>
          <label class="toggle-row">
            <span><strong>移动拉伸效果</strong><small>快速移动时沿方向拉伸</small></span>
            <input v-model="isStretchEnabled" type="checkbox" />
          </label>

          <div class="control-divider"></div>

          <label class="color-row">
            <span><strong>基础颜色</strong><small>默认、按钮与文本状态</small></span>
            <input v-model="cursorColor" type="color" aria-label="基础颜色" />
          </label>
          <label class="color-row">
            <span><strong>链接强调色</strong><small>链接悬停状态</small></span>
            <input v-model="accentColor" type="color" aria-label="链接强调色" />
          </label>
          <label class="range-control">
            <span class="range-heading"><strong>吸附边距</strong><output>{{ pad }} px</output></span>
            <input v-model.number="pad" type="range" min="0" max="24" />
            <span class="range-labels"><span>紧贴</span><span>宽松</span></span>
          </label>
        </div>

        <div class="state-card">
          <p class="section-label">CURRENT STATE</p>
          <div class="state-line"><span>光标状态</span><strong>{{ cursorType }}</strong></div>
          <div class="state-line"><span>吸附目标</span><strong class="target-name">{{ targetName }}</strong></div>
        </div>
      </aside>
    </div>

    <footer class="footer">
      <span>vuetify-adaptive-cursor</span>
      <span>移动指针开始体验 <span aria-hidden="true">↗</span></span>
    </footer>
  </main>
</template>

<style>
:root {
  font-family: Roboto, Inter, ui-sans-serif, system-ui, sans-serif;
  color: #24233a;
  background: #f5f5f5;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-optical-sizing: auto;
  font-weight: 400;
}

* {
  box-sizing: border-box;
}

body {
  min-width: 320px;
  min-height: 100vh;
  margin: 0;
}

button,
input {
  font: inherit;
}

button,
a,
input[type='checkbox'],
input[type='color'],
input[type='range'] {
  cursor: pointer;
}

.page-shell {
  width: min(1120px, calc(100% - 48px));
  margin: 0 auto;
}

.topbar {
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #e8e7f0;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #28263d;
  font-weight: 700;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border-radius: 6px;
  color: white;
  background: #1867c0;
  font-size: 15px;
}

.version-tag,
.eyebrow,
.section-label,
.group-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .12em;
}

.version-tag {
  padding: 7px 10px;
  border: 1px solid #e4e3ef;
  border-radius: 20px;
  color: #77758d;
}

.hero {
  padding: 54px 0 35px;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 18px;
  color: #77758d;
}

.status-dot,
.live-badge span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #37c98b;
}

h1,
h2,
h3,
p {
  margin-top: 0;
}

h1 {
  margin-bottom: 14px;
  font: 700 clamp(30px, 5vw, 46px)/1.2 Roboto, Inter, ui-sans-serif, system-ui, sans-serif;
  letter-spacing: -.04em;
}

h1 span {
  color: #1867c0;
}

.intro {
  max-width: 620px;
  margin-bottom: 0;
  color: #77758d;
  font-size: 14px;
  line-height: 1.8;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  align-items: start;
  gap: 20px;
}

.demo-panel,
.control-panel {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 2px 5px #0000001a;
}

.panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 24px;
  border-bottom: 1px solid #eeeeee;
}

.section-label {
  margin-bottom: 7px;
  color: #9391a7;
}

h2 {
  margin-bottom: 0;
  font: 600 17px Roboto, Inter, ui-sans-serif, system-ui, sans-serif;
  letter-spacing: 0;
}

.live-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #74728a;
  font-size: 10px;
  font-weight: 700;
}

.live-badge span {
  width: 6px;
  height: 6px;
}

.demo-content {
  display: grid;
  gap: 25px;
  padding: 24px;
}

.demo-group {
  min-width: 0;
}

.group-label {
  margin-bottom: 12px;
  color: #9896a9;
  letter-spacing: .08em;
}

.button-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
}

.button {
  min-height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: .04em;
  text-transform: uppercase;
  transition: background-color .18s, box-shadow .18s;
}

.button-primary {
  color: #fff;
  background: #1867c0;
  box-shadow: 0 2px 4px #00000033;
}

.button-primary:hover {
  background: #1559a7;
}

.button-light {
  border: 1px solid #bdbdbd;
  color: #424242;
  background: #fff;
}

.button-light:hover {
  background: #f5f5f5;
}

.button-custom {
  color: #1867c0;
  background: #e8f0fa;
}

.button-custom:hover {
  background: #d7e5f6;
}

.icon-button {
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  color: #1867c0;
  background: transparent;
  font-size: 20px;
  transition: background-color .18s;
}

.icon-button:hover {
  background: #e8f0fa;
}

.feedback {
  margin: 10px 0 0;
  color: #8c8a9e;
  font-size: 11px;
}

.demo-link {
  color: #1867c0;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
}

.demo-link span {
  padding-left: 3px;
}

h3 {
  margin-bottom: 7px;
  font: 600 15px Inter, ui-sans-serif, system-ui, sans-serif;
}

.sample-copy {
  max-width: 570px;
  margin-bottom: 12px;
  color: #77758d;
  font-size: 12px;
  line-height: 1.8;
}

.text-input {
  width: min(100%, 350px);
  height: 39px;
  padding: 0 12px;
  border: 1px solid #9e9e9e;
  border-radius: 4px;
  outline: none;
  color: #212121;
  font-size: 12px;
}

.text-input:focus {
  border-color: #1867c0;
  box-shadow: 0 0 0 1px #1867c0;
}

.special-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.special-card {
  display: flex;
  min-height: 74px;
  align-items: center;
  gap: 10px;
  padding: 14px;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  color: #616161;
  background: #fafafa;
  font-size: 12px;
}

.crosshair-zone {
  background-image: radial-gradient(#e0e0e0 1px, transparent 1px);
  background-size: 12px 12px;
}

.special-icon {
  color: #1867c0;
  font-size: 20px;
}

.resize-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.resize-handle {
  display: flex;
  height: 74px;
  align-items: center;
  justify-content: center;
  border: 1px dashed #e0e0e0;
  border-radius: 6px;
  color: #9e9e9e;
  background: #fafafa;
  font-size: 12px;
  user-select: none;
}

.resize-h { cursor: ew-resize; }
.resize-v { cursor: ns-resize; }
.resize-d { cursor: nwse-resize; }

.control-panel {
  padding-bottom: 18px;
}

.control-panel .panel-heading {
  padding: 22px 20px;
}

.settings-icon {
  color: #8b89a0;
  font-size: 18px;
}

.control-list {
  display: grid;
  gap: 17px;
  padding: 20px;
}

.toggle-row,
.color-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.toggle-row strong,
.color-row strong,
.range-heading strong {
  display: block;
  color: #45435a;
  font-size: 11px;
  font-weight: 600;
}

.toggle-row small,
.color-row small {
  display: block;
  margin-top: 4px;
  color: #9a98aa;
  font-size: 10px;
}

.toggle-row input {
  position: relative;
  width: 34px;
  height: 19px;
  flex: 0 0 auto;
  appearance: none;
  border: 0;
  border-radius: 20px;
  background: #dedde8;
  transition: background .2s;
}

.toggle-row input::after {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: white;
  content: '';
  transition: transform .2s;
}

.toggle-row input:checked {
  background: #1867c0;
}

.toggle-row input:checked::after {
  transform: translateX(15px);
}

.color-row input {
  width: 27px;
  height: 27px;
  padding: 2px;
  border: 1px solid #e6e5ed;
  border-radius: 7px;
  background: white;
}

.control-divider {
  height: 1px;
  background: #efeff5;
}

.range-control {
  display: grid;
  gap: 9px;
}

.range-heading,
.range-labels {
  display: flex;
  justify-content: space-between;
}

.range-heading output {
  color: #1867c0;
  font-size: 11px;
  font-weight: 700;
}

.range-control input {
  width: 100%;
  accent-color: #1867c0;
}

.range-labels {
  color: #aaa8b8;
  font-size: 9px;
}

.state-card {
  margin: 0 20px;
  padding: 15px;
  border: 1px solid #eeedf5;
  border-radius: 10px;
  background: #faf9fd;
}

.state-card .section-label {
  margin-bottom: 12px;
}

.state-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 9px;
  color: #858397;
  font-size: 10px;
}

.state-line strong {
  color: #57556d;
  font-weight: 600;
  text-align: right;
}

.state-line .target-name {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.footer {
  display: flex;
  justify-content: space-between;
  padding: 24px 0 32px;
  color: #aaa8b8;
  font-size: 10px;
}

.footer span:last-child span {
  color: #1867c0;
}

@media (max-width: 760px) {
  .page-shell {
    width: min(100% - 32px, 560px);
  }

  .hero {
    padding-top: 40px;
  }

  .workspace {
    grid-template-columns: 1fr;
  }

  .control-panel {
    order: -1;
  }
}

@media (max-width: 420px) {
  .page-shell {
    width: calc(100% - 24px);
  }

  .panel-heading,
  .demo-content {
    padding-right: 17px;
    padding-left: 17px;
  }

  .control-panel .panel-heading {
    padding-right: 17px;
    padding-left: 17px;
  }

  .special-row {
    grid-template-columns: 1fr;
  }

  .resize-row {
    grid-template-columns: 1fr;
  }

  .footer {
    gap: 12px;
    font-size: 9px;
  }
}
</style>