<!--
  AdaptiveCursor — 自适应光标（Vue 3 单文件组件）

  圆环 → 按钮贴合 → 文本 I 形 / 尺寸调整双向箭头，全流程同一个元素形变；
  吸附按矩形四边收敛；鼠标静止时主循环休眠，不做命中测试、不读布局、不写样式。

  用法：
    <AdaptiveCursor />
    <AdaptiveCursor :enabled="cursorOn" color="#fff" :pad="6" />

  依赖：Vue 3.3+（script setup / defineProps / defineEmits），无第三方依赖。
  说明：同一个页面建议只挂一个实例；组件会把四个光标元素 Teleport 到 body。
-->
<template>
  <Teleport to="body">
    <div class="ac-layer" :style="layerStyle" aria-hidden="true">
      <div ref="ringEl" class="ac-ring"></div>
      <div ref="crossHEl" class="ac-cross-h"></div>
      <div ref="crossVEl" class="ac-cross-v"></div>
      <div ref="crossDotEl" class="ac-cross-dot"></div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

type ResizeType = 'ew-resize' | 'ns-resize' | 'nwse-resize' | 'nesw-resize'
type CursorType = 'button' | 'link' | 'text' | 'drag' | 'crosshair' | ResizeType | ''
interface CornerStrings { tl: string; tr: string; br: string; bl: string }

const props = withDefaults(defineProps<{
  /** 总开关。false 时恢复系统光标并停止一切监听 */
  enabled?: boolean
  /** 默认 / 按钮 / 文本描边色，任意 CSS 颜色；默认 currentColor，跟随宿主文字色 */
  color?: string
  /** 链接态描边色，默认同 color */
  accentColor?: string
  /** 吸附时相对元素边界的外扩距离（px） */
  pad?: number
  /** 吸附态朝鼠标方向的最大偏移（px），设 0 则严格居中 */
  maxOffset?: number
  /** 指针进入按钮到开始吸附的延迟（ms），用于过滤快速划过 */
  absorbDelay?: number
  /** 高速移动时是否沿运动方向拉伸（仅限圆环 / 链接 / 拖拽这些近方形目标） */
  stretch?: boolean
  /**
   * 吸附 → 自由：跟手过渡速率。
   * follow 从 0 混到 1 的每帧基础速率，越大越快回到零延迟跟手。
   * 对应原 FOLLOW_TO_FREE 常量。默认 0.25。
   */
  followToFree?: number
  /**
   * 自由 → 吸附：交给缓动锚点驱动的过渡速率。
   * follow 从 1 混到 0 的每帧基础速率，越大越快收起跟手、切换到吸附缓动。
   * 对应原 FOLLOW_TO_ABSORB 常量。默认 0.30。
   */
  followToAbsorb?: number
  /** 强制十字准星模式 */
  crosshair?: boolean
  /** 是否隐藏系统光标 */
  hideNativeCursor?: boolean
  /** 光标层级 */
  zIndex?: number
  /** 触摸设备自动禁用 */
  disableOnTouch?: boolean
  /** 追加可吸附的选择器，例如 '.my-btn, [data-absorb]' */
  selector?: string
}>(), {
  enabled: true,
  color: 'currentColor',
  accentColor: 'currentColor',
  pad: 5,
  maxOffset: 1.5,
  absorbDelay: 35,
  stretch: true,
  followToFree: 0.25,
  followToAbsorb: 0.30,
  crosshair: false,
  hideNativeCursor: true,
  zIndex: 99999,
  disableOnTouch: true,
  selector: ''
})

const emit = defineEmits<{
  (e: 'absorb', el: Element): void
  (e: 'release'): void
  (e: 'type-change', type: Exclude<CursorType, ''>, el: Element): void
}>()

const ringEl = ref<HTMLDivElement | null>(null)
const crossHEl = ref<HTMLDivElement | null>(null)
const crossVEl = ref<HTMLDivElement | null>(null)
const crossDotEl = ref<HTMLDivElement | null>(null)

const layerStyle = computed(() => ({
  zIndex: String(props.zIndex),
  '--ac-color': props.color,
  '--ac-accent': props.accentColor
}))

/* ==========================================================
   常量
   ========================================================== */
const STICKY       = 0.05
const PAD_FALLBACK = 5
const DEFAULT_SIZE = 28
const LINK_SIZE    = 44
const DRAG_SIZE    = 52
const IBEAM_W      = 2
const IBEAM_H      = 18

const RECT_EASE_ABSORB = 0.35
const RECT_EASE_SWITCH = 0.36
const RECT_EASE_IDLE   = 0.42
const GOAL_EASE_IDLE   = 0.55
const GOAL_EASE_ABSORB = 0.50

const MAX_STRETCH    = 0.34
const STRETCH_DIV    = 95
const SPEED_DEADZONE = 2
const STRETCH_MIN    = 0.02

const CROSS_LEN   = 28
const CROSS_THICK = 1.5
const CROSS_DOT   = 3

const RESIZE_LEN  = 22
const RESIZE_THICK = 2
const RESIZE_EASE = 0.26
/* 系统光标被隐藏时，需临时读取元素声明的 cursor；缓存避免每帧触发全量重算 */
const CURSOR_CACHE_TTL = 500

/* 原生 resize 类 cursor 归一到四种朝向 */
const RESIZE_CURSORS: Record<string, ResizeType> = {
  'ew-resize': 'ew-resize', 'col-resize': 'ew-resize', 'e-resize': 'ew-resize', 'w-resize': 'ew-resize',
  'ns-resize': 'ns-resize', 'row-resize': 'ns-resize', 'n-resize': 'ns-resize', 's-resize': 'ns-resize',
  'nwse-resize': 'nwse-resize', 'nw-resize': 'nwse-resize', 'se-resize': 'nwse-resize',
  'nesw-resize': 'nesw-resize', 'ne-resize': 'nesw-resize', 'sw-resize': 'nesw-resize'
}

/* ==========================================================
   状态
   ========================================================== */
let rafId = 0
let running = false
let bound = false
let reduceMotion = false

let mouseX = -100, mouseY = -100
let prevX = -100, prevY = -100, prevT = 0, lastMoveT = 0
let visible = false, firstMove = true, pressed = false, targetPress = 1, press = 1

let hoverEl: Element | null = null
let hoverType: CursorType = ''
let hoverRect: DOMRect | null = null
let hoverCornerStr: CornerStrings | null = null
let lastRectW = 0, lastRectH = 0, hoverEnterTime = 0

let absorbing = false
let absorbProgress = 0

let goalX = -100, goalY = -100
/**
 * 跟手混合系数：
 *   0 = 完全由缓动锚点 goal 驱动（吸附态，飞入/飞出柔和）
 *   1 = 完全锚定鼠标位置（自由态，零延迟跟手）
 */
let follow = 1

let rx = -100, ry = -100, rw = 0, rh = 0
const radii = [0, 0, 0, 0, 0, 0, 0, 0]
let borderW = 1.5

let vx = 0, vy = 0
let stretch = 0
let displayAngle = 0
let wasStretching = false
let crossOpacity = 0
/* 准星从中心展开/收回的进度，避免只靠淡入显得突兀 */
let crossGrow = 0

/* 斜向尺寸调整的整体旋转角，与拉伸旋转互斥 */
let orientAngle = 0
let orientTarget = 0

let prevAbsorbing = false
let prevHoverEl: Element | null = null
let prevType: CursorType = ''

/* 帧调度：静止即休眠 */
let dirty = true
let hitDirty = true
let settled = false

/* 样式写入缓存 */
const cache = { w: -1, h: -1, bw: '', br: '', tf: '', op: '', cls: null as boolean | null }
const crossCache = { h: '', v: '', d: '', o: -1 }

/* 识别规则（selector 变化时重建） */
let rules: Array<{ selector: string; type: CursorType }> = []
let cursorCache = new WeakMap<Element, { value: string; at: number }>()

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function timeLerp(current: number, target: number, base: number, dt: number) {
  if (base >= 1) return target
  const factor = 1 - Math.pow(1 - base, dt / 16.67)
  return current + (target - current) * factor
}

function isResizeType(type: CursorType) {
  return RESIZE_CURSORS[type] !== undefined
}

function readCursorValue(el: Element): string {
  const now = performance.now()
  const cached = cursorCache.get(el)
  if (cached && now - cached.at < CURSOR_CACHE_TTL) return cached.value

  let value = ''
  if (props.hideNativeCursor) {
    // 光标覆盖类会把所有元素的 cursor 强制为 none，摘掉后才能读到真实声明
    const root = document.documentElement
    root.classList.remove('ac-cursor-none')
    try {
      value = getComputedStyle(el).cursor
    } finally {
      root.classList.add('ac-cursor-none')
    }
  } else {
    value = getComputedStyle(el).cursor
  }
  cursorCache.set(el, { value, at: now })
  return value
}

function resolveResizeType(el: Element): ResizeType | '' {
  return RESIZE_CURSORS[readCursorValue(el)] || ''
}

/* ==========================================================
   识别
   ========================================================== */
function buildRules() {
  const extra = props.selector ? ', ' + props.selector : ''
  rules = [
    { selector: 'a[href], area[href], [role="link"]', type: 'link' },
    {
      selector:
        'button, [role="button"], input[type="button"], input[type="submit"], ' +
        'input[type="reset"], input[type="image"], input[type="checkbox"], ' +
        'input[type="radio"], input[type="range"], input[type="color"], ' +
        'input[type="file"], select, summary, .v-btn, .switch' + extra,
      type: 'button'
    },
    { selector: 'canvas, img, video, iframe, [data-cursor="crosshair"], .crosshair-zone', type: 'crosshair' },
    {
      selector:
        'textarea, [contenteditable="true"], [contenteditable=""], ' +
        'input[type="text"], input[type="search"], input[type="email"], ' +
        'input[type="url"], input[type="password"], input[type="tel"], input[type="number"]',
      type: 'text'
    },
    { selector: '[draggable="true"], .drag-zone', type: 'drag' },
    { selector: 'p, h1, h2, h3, h4, h5, h6, li, blockquote, dt, dd', type: 'text' }
  ]
}

function normalizeCursorType(raw: string): CursorType {
  return (RESIZE_CURSORS[raw] || raw) as CursorType
}

function detect(el: Element | null): { el: Element; type: CursorType } | null {
  if (!el || !el.closest) return null
  const explicit = el.closest('[data-cursor]') as HTMLElement | null
  if (explicit) return { el: explicit, type: normalizeCursorType(explicit.dataset.cursor || '') }

  const resizeType = resolveResizeType(el)
  if (resizeType) return { el, type: resizeType }

  for (let i = 0; i < rules.length; i++) {
    const found = el.closest(rules[i].selector)
    if (found) return { el: found, type: rules[i].type }
  }
  return null
}

/* ==========================================================
   圆角
   ========================================================== */
function readCornerStrings(el: Element): CornerStrings {
  const cs = getComputedStyle(el)
  return {
    tl: cs.borderTopLeftRadius,
    tr: cs.borderTopRightRadius,
    br: cs.borderBottomRightRadius,
    bl: cs.borderBottomLeftRadius
  }
}

function parseRadius(val: string, base: number) {
  if (!val) return 0
  if (val.endsWith('%')) return (parseFloat(val) / 100) * base
  const n = parseFloat(val)
  return isNaN(n) ? 0 : n
}

function computeActualRadii(cornerStr: CornerStrings, rect: DOMRect) {
  const w = rect.width || 1
  const h = rect.height || 1

  const pair = (val: string) => {
    const parts = String(val || '0').trim().split(/\s+/)
    const hv = parseRadius(parts[0], w)
    const vv = parts.length > 1 ? parseRadius(parts[1], h) : hv
    return { h: hv, v: vv }
  }

  const c = {
    tl: pair(cornerStr.tl), tr: pair(cornerStr.tr),
    br: pair(cornerStr.br), bl: pair(cornerStr.bl)
  }

  let f = 1
  if (c.tl.h + c.tr.h > 0) f = Math.min(f, w / (c.tl.h + c.tr.h))
  if (c.bl.h + c.br.h > 0) f = Math.min(f, w / (c.bl.h + c.br.h))
  if (c.tl.v + c.bl.v > 0) f = Math.min(f, h / (c.tl.v + c.bl.v))
  if (c.tr.v + c.br.v > 0) f = Math.min(f, h / (c.tr.v + c.br.v))

  if (f < 1) {
    c.tl.h *= f; c.tl.v *= f
    c.tr.h *= f; c.tr.v *= f
    c.br.h *= f; c.br.v *= f
    c.bl.h *= f; c.bl.v *= f
  }
  return c
}

function fillRadii(arr: number[], r: ReturnType<typeof computeActualRadii>, pad: number, w: number, h: number) {
  const maxH = w / 2
  const maxV = h / 2
  arr[0] = Math.min(r.tl.h + pad, maxH)
  arr[1] = Math.min(r.tl.v + pad, maxV)
  arr[2] = Math.min(r.tr.h + pad, maxH)
  arr[3] = Math.min(r.tr.v + pad, maxV)
  arr[4] = Math.min(r.br.h + pad, maxH)
  arr[5] = Math.min(r.br.v + pad, maxV)
  arr[6] = Math.min(r.bl.h + pad, maxH)
  arr[7] = Math.min(r.bl.v + pad, maxV)
}

/* ==========================================================
   悬停
   ========================================================== */
function updateHover(now: number) {
  if (hoverEl && !hoverEl.isConnected) resetHover()

  if (!visible) {
    if (hoverEl || absorbing) resetHover()
    return
  }

  const hit = document.elementFromPoint(mouseX, mouseY)
  const detected = hit ? detect(hit) : null

  if (detected && detected.el === hoverEl && hoverEl) {
    if (hitDirty) {
      hoverRect = hoverEl.getBoundingClientRect()
      if (hoverRect.width !== lastRectW || hoverRect.height !== lastRectH) {
        hoverCornerStr = readCornerStrings(hoverEl)
        lastRectW = hoverRect.width
        lastRectH = hoverRect.height
      }
    }
    if (detected.type === 'button' && !absorbing) tryAbsorb(now)
    return
  }

  // 元素边缘 3px 迟滞，避免贴边抖动
  if (!detected && hoverEl) {
    const rect = hoverEl.getBoundingClientRect()
    const margin = 3
    if (mouseX >= rect.left - margin && mouseX <= rect.right + margin &&
        mouseY >= rect.top - margin && mouseY <= rect.bottom + margin) {
      hoverRect = rect
      return
    }
  }

  if (detected) {
    hoverEl = detected.el
    hoverType = detected.type
    hoverRect = hoverEl.getBoundingClientRect()
    hoverCornerStr = readCornerStrings(hoverEl)
    lastRectW = hoverRect.width
    lastRectH = hoverRect.height

    if (detected.type === 'button') {
      if (!absorbing) tryAbsorb(now)
      setRingType('button')
    } else {
      absorbing = false
      hoverEnterTime = 0
      setRingType(hoverType)
    }
  } else {
    absorbing = false
    hoverEnterTime = 0
    hoverEl = null; hoverType = ''; hoverRect = null; hoverCornerStr = null
    lastRectW = 0; lastRectH = 0
    setRingType('')
  }
}

function tryAbsorb(now: number) {
  if (absorbProgress > 0.15) {
    absorbing = true
    hoverEnterTime = 0
    return
  }
  if (!hoverEnterTime) hoverEnterTime = now
  if (now - hoverEnterTime > props.absorbDelay) absorbing = true
}

function setRingType(t: string) {
  const el = ringEl.value
  if (el) el.dataset.type = t
}

function resetHover() {
  hoverEl = null; hoverType = ''; hoverRect = null; hoverCornerStr = null
  lastRectW = 0; lastRectH = 0; hoverEnterTime = 0
  absorbing = false
  setRingType('')
}

/* ==========================================================
   主循环
   ========================================================== */
function wake() {
  if (!rafId && running && visible) rafId = requestAnimationFrame(frame)
}

function hideRing() {
  const r = ringEl.value
  if (r && cache.op !== '0') { r.style.opacity = '0'; cache.op = '0' }
  crossOpacity = 0
  crossGrow = 0
  if (crossCache.o !== 0) {
    if (crossHEl.value) crossHEl.value.style.opacity = '0'
    if (crossVEl.value) crossVEl.value.style.opacity = '0'
    if (crossDotEl.value) crossDotEl.value.style.opacity = '0'
    crossCache.o = 0
  }
}

function frame() {
  rafId = 0
  const ring = ringEl.value
  if (!ring) return

  // 不可见、或完全静止：停止循环，不命中测试、不读布局、不写样式
  if (!visible || (settled && !dirty && !hitDirty)) return

  rafId = requestAnimationFrame(frame)

  const now = performance.now()
  const dt = Math.max(8, Math.min(50, now - (prevT || now)))
  prevT = now

  updateHover(now)

  const crossMode = props.crosshair || hoverType === 'crosshair'
  const isAbsorbed = absorbing && hoverType === 'button' && !!hoverRect && !crossMode

  /* 吸附进度（仅用于缓动混合） */
  const targetProgress = isAbsorbed ? 1 : 0
  if (reduceMotion) {
    absorbProgress = targetProgress
  } else {
    absorbProgress = timeLerp(absorbProgress, targetProgress,
      targetProgress > absorbProgress ? 0.24 : 0.34, dt)
    if (Math.abs(absorbProgress - targetProgress) < 0.002) absorbProgress = targetProgress
  }

  /* 速度 */
  const rawVx = (mouseX - prevX) / dt * 16
  const rawVy = (mouseY - prevY) / dt * 16
  prevX = mouseX
  prevY = mouseY

  vx = lerp(vx, rawVx, 0.45)
  vy = lerp(vy, rawVy, 0.45)
  if (Math.abs(vx) < 0.3) vx = 0
  if (Math.abs(vy) < 0.3) vy = 0

  const speed = Math.sqrt(vx * vx + vy * vy)

  /* 拉伸：只在接近方形的自由态 */
  const stretchAllowed = props.stretch && !reduceMotion && !crossMode && !isAbsorbed &&
    hoverType !== 'text' && !isResizeType(hoverType) && Math.abs(rw - rh) < 10

  let targetStretch = 0
  if (stretchAllowed && speed > SPEED_DEADZONE) {
    targetStretch = Math.min((speed - SPEED_DEADZONE) / STRETCH_DIV, MAX_STRETCH)
  }

  let stretchEase = 0.30
  if (targetStretch < 0.001 && stretch > 0.005) stretchEase = 0.55
  stretch = timeLerp(stretch, targetStretch, stretchEase, dt)
  if (stretch < 0.005) stretch = 0

  const isStretching = stretch > STRETCH_MIN && speed > SPEED_DEADZONE
  if (isStretching) {
    const targetAngle = Math.atan2(vy, vx)
    if (!wasStretching) {
      displayAngle = targetAngle
    } else {
      let diff = targetAngle - displayAngle
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      displayAngle += diff * 0.4
    }
    while (displayAngle > Math.PI) displayAngle -= Math.PI * 2
    while (displayAngle < -Math.PI) displayAngle += Math.PI * 2
  } else if (displayAngle !== 0) {
    displayAngle = timeLerp(displayAngle, 0, 0.4, dt)
    if (Math.abs(displayAngle) < 0.01) displayAngle = 0
  }
  wasStretching = isStretching

  /* 目标锚点：
     吸附时锚点 = 元素中心 + 朝鼠标方向的微偏移；
     自由时锚点 = 鼠标位置，完全跟手。 */
  let idealX: number, idealY: number
  if (isAbsorbed && hoverRect) {
    const elCx = hoverRect.left + hoverRect.width / 2
    const elCy = hoverRect.top + hoverRect.height / 2

    let leanX = (mouseX - elCx) * STICKY
    let leanY = (mouseY - elCy) * STICKY
    const leanDist = Math.sqrt(leanX * leanX + leanY * leanY)
    const maxOffset = props.maxOffset
    if (leanDist > maxOffset) {
      if (maxOffset <= 0) { leanX = 0; leanY = 0 }
      else { leanX *= maxOffset / leanDist; leanY *= maxOffset / leanDist }
    }
    idealX = elCx + leanX
    idealY = elCy + leanY
  } else {
    idealX = mouseX
    idealY = mouseY
  }

  /* 平滑锚点：吸附进出时提供柔和过渡（自由态不参与最终输出） */
  if (Math.abs(goalX - idealX) > 400 || Math.abs(goalY - idealY) > 400) {
    goalX = idealX
    goalY = idealY
  } else {
    const goalEase = isAbsorbed ? GOAL_EASE_ABSORB : GOAL_EASE_IDLE
    goalX = timeLerp(goalX, idealX, goalEase, dt)
    goalY = timeLerp(goalY, idealY, goalEase, dt)
  }
  if (Math.abs(goalX - idealX) < 0.3) goalX = idealX
  if (Math.abs(goalY - idealY) < 0.3) goalY = idealY

  /* 跟手混合：自由态 follow=1，位置直接锚定鼠标，零延迟 */
  const targetFollow = isAbsorbed ? 0 : 1
  if (reduceMotion) {
    follow = targetFollow
  } else {
    follow = timeLerp(follow, targetFollow,
      targetFollow > follow ? props.followToFree : props.followToAbsorb, dt)
    if (Math.abs(follow - targetFollow) < 0.004) follow = targetFollow
  }

  const anchorX = lerp(goalX, idealX, follow)
  const anchorY = lerp(goalY, idealY, follow)

  /* 目标尺寸 */
  let tw = 0, th = 0, tBorder = 1.5
  const tRadii = [0, 0, 0, 0, 0, 0, 0, 0]
  let isSwitch = false

  if (crossMode) {
    tw = 0; th = 0
    tBorder = 0
  } else if (isAbsorbed && hoverRect) {
    const pad = props.pad ?? PAD_FALLBACK
    tw = hoverRect.width + pad * 2
    th = hoverRect.height + pad * 2
    if (hoverCornerStr) {
      fillRadii(tRadii, computeActualRadii(hoverCornerStr, hoverRect), pad, tw, th)
    }
    tBorder = pressed ? 2.5 : 2
    isSwitch = prevAbsorbing && hoverEl !== prevHoverEl
  } else if (hoverType === 'link') {
    tw = LINK_SIZE; th = LINK_SIZE
    for (let i = 0; i < 8; i++) tRadii[i] = LINK_SIZE / 2
  } else if (hoverType === 'drag') {
    tw = DRAG_SIZE; th = DRAG_SIZE
    for (let i = 0; i < 8; i++) tRadii[i] = DRAG_SIZE / 2
  } else if (isResizeType(hoverType)) {
    const isVertical = hoverType === 'ns-resize'
    tw = isVertical ? RESIZE_THICK : RESIZE_LEN
    th = isVertical ? RESIZE_LEN : RESIZE_THICK
    for (let i = 0; i < 8; i++) tRadii[i] = RESIZE_THICK / 2
    tBorder = 1
  } else if (hoverType === 'text') {
    tw = IBEAM_W; th = IBEAM_H
    for (let i = 0; i < 8; i++) tRadii[i] = 1
    tBorder = 1
  } else {
    tw = DEFAULT_SIZE; th = DEFAULT_SIZE
    for (let i = 0; i < 8; i++) tRadii[i] = DEFAULT_SIZE / 2
  }

  /* 斜向调整时整体旋转，圆环阶段旋转不可见，收拢成线后才显出角度 */
  orientTarget = hoverType === 'nwse-resize' ? Math.PI / 4
    : hoverType === 'nesw-resize' ? -Math.PI / 4 : 0
  orientAngle = timeLerp(orientAngle, orientTarget, reduceMotion ? 1 : RESIZE_EASE, dt)
  if (Math.abs(orientAngle - orientTarget) < 0.001) orientAngle = orientTarget

  /* 尺寸插值；位置由锚点直接推出，不再二次缓动 */
  let rectEase = reduceMotion ? 1 : RECT_EASE_IDLE
  if (isAbsorbed) rectEase = isSwitch ? RECT_EASE_SWITCH : RECT_EASE_ABSORB

  rw = timeLerp(rw, tw, rectEase, dt)
  rh = timeLerp(rh, th, rectEase, dt)
  if (Math.abs(rw - tw) < 0.5) rw = tw
  if (Math.abs(rh - th) < 0.5) rh = th

  rx = anchorX - rw / 2
  ry = anchorY - rh / 2

  let radiiSettled = true
  let radiiDirty = false
  for (let i = 0; i < 8; i++) {
    const next = timeLerp(radii[i], tRadii[i], rectEase, dt)
    const val = Math.abs(next - tRadii[i]) < 0.02 ? tRadii[i] : next
    if (val !== radii[i]) { radii[i] = val; radiiDirty = true }
    if (radii[i] !== tRadii[i]) radiiSettled = false
  }

  borderW = timeLerp(borderW, tBorder, rectEase, dt)
  if (Math.abs(borderW - tBorder) < 0.02) borderW = tBorder

  press = timeLerp(press, targetPress, 0.30, dt)
  if (Math.abs(press - targetPress) < 0.002) press = targetPress

  /* 渲染：值没变就不写 DOM */
  const wStr = Math.max(rw, 0)
  const hStr = Math.max(rh, 0)
  if (wStr !== cache.w) { ring.style.width = wStr.toFixed(2) + 'px'; cache.w = wStr }
  if (hStr !== cache.h) { ring.style.height = hStr.toFixed(2) + 'px'; cache.h = hStr }

  const bwPx = (Math.round(Math.max(borderW, 0) * 2) / 2).toFixed(1)
  if (bwPx !== cache.bw) { ring.style.borderWidth = bwPx + 'px'; cache.bw = bwPx }

  if (radiiDirty) {
    const brStr = radii[0].toFixed(1) + 'px ' + radii[2].toFixed(1) + 'px ' +
                  radii[4].toFixed(1) + 'px ' + radii[6].toFixed(1) + 'px / ' +
                  radii[1].toFixed(1) + 'px ' + radii[3].toFixed(1) + 'px ' +
                  radii[5].toFixed(1) + 'px ' + radii[7].toFixed(1) + 'px'
    if (brStr !== cache.br) { ring.style.borderRadius = brStr; cache.br = brStr }
  }

  let transform = 'translate3d(' + rx.toFixed(2) + 'px, ' + ry.toFixed(2) + 'px, 0)'
  if (orientAngle !== 0) transform += ' rotate(' + orientAngle.toFixed(4) + 'rad)'
  if (stretch > STRETCH_MIN && stretchAllowed) {
    transform += ' rotate(' + displayAngle.toFixed(4) + 'rad) scale(' +
      (1 + stretch).toFixed(4) + ', ' + (1 - stretch * 0.45).toFixed(4) + ')'
  }
  const sc = isAbsorbed ? 1 : press
  if (sc !== 1) transform += ' scale(' + sc.toFixed(4) + ')'
  if (transform !== cache.tf) { ring.style.transform = transform; cache.tf = transform }

  const op = (visible && Math.max(wStr, hStr) > 2) ? '1' : '0'
  if (op !== cache.op) { ring.style.opacity = op; cache.op = op }

  const pressedCls = pressed && isAbsorbed
  if (pressedCls !== cache.cls) {
    ring.classList.toggle('ac-pressed', pressedCls)
    cache.cls = pressedCls
  }

  /* 十字：圆环收拢的同时从中心展开，退出时按原路收回 */
  const targetCross = (crossMode && visible) ? 1 : 0
  crossOpacity = timeLerp(crossOpacity, targetCross, 0.32, dt)
  if (Math.abs(crossOpacity - targetCross) < 0.01) crossOpacity = targetCross
  crossGrow = timeLerp(crossGrow, targetCross, 0.36, dt)
  if (Math.abs(crossGrow - targetCross) < 0.01) crossGrow = targetCross

  if (crossOpacity > 0) {
    const grow = (0.15 + 0.85 * crossGrow).toFixed(3)
    const th = 'translate3d(' + (mouseX - CROSS_LEN / 2) + 'px, ' + (mouseY - CROSS_THICK / 2) + 'px, 0) scale(' + grow + ', 1)'
    const tv = 'translate3d(' + (mouseX - CROSS_THICK / 2) + 'px, ' + (mouseY - CROSS_LEN / 2) + 'px, 0) scale(1, ' + grow + ')'
    const td = 'translate3d(' + (mouseX - CROSS_DOT / 2) + 'px, ' + (mouseY - CROSS_DOT / 2) + 'px, 0) scale(' + grow + ')'
    if (crossHEl.value && th !== crossCache.h) { crossHEl.value.style.transform = th; crossCache.h = th }
    if (crossVEl.value && tv !== crossCache.v) { crossVEl.value.style.transform = tv; crossCache.v = tv }
    if (crossDotEl.value && td !== crossCache.d) { crossDotEl.value.style.transform = td; crossCache.d = td }
    if (crossOpacity !== crossCache.o) {
      if (crossHEl.value) crossHEl.value.style.opacity = String(crossOpacity)
      if (crossVEl.value) crossVEl.value.style.opacity = String(crossOpacity)
      if (crossDotEl.value) crossDotEl.value.style.opacity = String(crossOpacity)
      crossCache.o = crossOpacity
    }
  } else if (crossCache.o !== 0) {
    if (crossHEl.value) crossHEl.value.style.opacity = '0'
    if (crossVEl.value) crossVEl.value.style.opacity = '0'
    if (crossDotEl.value) crossDotEl.value.style.opacity = '0'
    crossCache.o = 0
  }

  /* 事件 */
  if (isAbsorbed !== prevAbsorbing) {
    if (isAbsorbed && hoverEl) emit('absorb', hoverEl)
    else emit('release')
  }
  if (hoverType && hoverType !== prevType && hoverEl) {
    emit('type-change', hoverType as Exclude<CursorType, ''>, hoverEl)
  }

  prevAbsorbing = isAbsorbed
  prevHoverEl = hoverEl
  prevType = hoverType

  const pendingAbsorb = hoverType === 'button' && !isAbsorbed && hoverEnterTime > 0

  settled = !dirty && !hitDirty && !pendingAbsorb &&
    stretch === 0 &&
    orientAngle === orientTarget &&
    absorbProgress === targetProgress &&
    follow === targetFollow &&
    goalX === idealX && goalY === idealY &&
    rw === tw && rh === th &&
    radiiSettled && borderW === tBorder && press === targetPress &&
    crossOpacity === targetCross &&
    crossGrow === targetCross

  dirty = false
  hitDirty = false
}

/* ==========================================================
   事件
   ========================================================== */
function handleMove(e: PointerEvent | MouseEvent) {
  const pe = e as PointerEvent
  if (pe.pointerType === 'touch') return
  if (e.clientX === mouseX && e.clientY === mouseY) return

  const now = performance.now()
  if (now - lastMoveT > 300) {
    prevX = e.clientX
    prevY = e.clientY
    vx = 0
    vy = 0
  }
  lastMoveT = now

  mouseX = e.clientX
  mouseY = e.clientY

  if (firstMove) {
    firstMove = false
    rw = DEFAULT_SIZE
    rh = DEFAULT_SIZE
    rx = mouseX - rw / 2
    ry = mouseY - rh / 2
    goalX = mouseX
    goalY = mouseY
    follow = 1
    prevX = mouseX
    prevY = mouseY
  }

  visible = true
  dirty = true
  wake()
}

function onPointerDown() { pressed = true; targetPress = 0.9; dirty = true; wake() }
function onPointerUp() { pressed = false; targetPress = 1; dirty = true; wake() }
function onWindowBlur() { visible = false; pressed = false; targetPress = 1; vx = 0; vy = 0; prevT = 0; resetHover(); hideRing() }
function onDocLeave() { visible = false; vx = 0; vy = 0; resetHover(); hideRing() }
function onDocEnter() { visible = true; dirty = true; wake() }
function onScroll() { hitDirty = true; wake() }
function onResize() { hitDirty = true; wake() }
function onVisibilityChange() {
  if (document.hidden) {
    visible = false; pressed = false; targetPress = 1
    vx = 0; vy = 0; prevT = 0
    resetHover(); hideRing()
  } else {
    hitDirty = true; dirty = true; wake()
  }
}

function applyCursorStyle() {
  const root = document.documentElement
  if (props.hideNativeCursor) root.classList.add('ac-cursor-none')
  else root.classList.remove('ac-cursor-none')
}

function bind() {
  if (bound) return
  if (window.PointerEvent) {
    const hasRawUpdate = 'onpointerrawupdate' in (window as unknown as Record<string, unknown>)
    const win: EventTarget = window
    if (hasRawUpdate) { win.addEventListener('pointerrawupdate', handleMove as EventListener, { passive: true }) }
    else { win.addEventListener('pointermove', handleMove as EventListener, { passive: true }) }
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    window.addEventListener('pointercancel', onPointerUp, { passive: true })
  } else {
    window.addEventListener('mousemove', handleMove as EventListener, { passive: true })
    window.addEventListener('mousedown', onPointerDown, { passive: true })
    window.addEventListener('mouseup', onPointerUp, { passive: true })
  }
  window.addEventListener('blur', onWindowBlur)
  window.addEventListener('scroll', onScroll, { passive: true, capture: true })
  window.addEventListener('resize', onResize, { passive: true })
  document.documentElement.addEventListener('mouseleave', onDocLeave)
  document.documentElement.addEventListener('mouseenter', onDocEnter)
  document.addEventListener('visibilitychange', onVisibilityChange)
  bound = true
}

function unbind() {
  if (!bound) return
  if (window.PointerEvent) {
    window.removeEventListener('pointerrawupdate', handleMove as EventListener)
    window.removeEventListener('pointermove', handleMove as EventListener)
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  } else {
    window.removeEventListener('mousemove', handleMove as EventListener)
    window.removeEventListener('mousedown', onPointerDown)
    window.removeEventListener('mouseup', onPointerUp)
  }
  window.removeEventListener('blur', onWindowBlur)
  window.removeEventListener('scroll', onScroll, { capture: true })
  window.removeEventListener('resize', onResize)
  document.documentElement.removeEventListener('mouseleave', onDocLeave)
  document.documentElement.removeEventListener('mouseenter', onDocEnter)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  bound = false
}

function start() {
  if (running) return
  running = true
  if (props.hideNativeCursor) applyCursorStyle()
  bind()
  dirty = true
  hitDirty = true
  settled = false
  wake()
}

function stop() {
  running = false
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0 }
  unbind()
  document.documentElement.classList.remove('ac-cursor-none')
  resetHover()
  hideRing()
}

/** 手动触发一次刷新（例如列表渲染完、布局变化后） */
function refresh() {
  cursorCache = new WeakMap()
  hitDirty = true
  dirty = true
  wake()
}

defineExpose({ refresh })

/* ==========================================================
   生命周期
   ========================================================== */
onMounted(() => {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (props.disableOnTouch) {
    const coarse = window.matchMedia('(hover: none), (pointer: coarse)').matches
    const iPadDesktop = navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)
    if (coarse || iPadDesktop) return
  }

  buildRules()
  if (props.enabled) start()
})

watch(() => props.enabled, (v) => { if (v) start(); else stop() })
watch(() => props.hideNativeCursor, () => { if (running) applyCursorStyle() })
watch(() => props.selector, () => { buildRules(); hitDirty = true; dirty = true; wake() })
watch(() => [
  props.crosshair, props.pad, props.maxOffset, props.absorbDelay,
  props.stretch, props.followToFree, props.followToAbsorb
], () => {
  hitDirty = true
  dirty = true
  wake()
})

onBeforeUnmount(stop)
</script>

<style>
/* 隐藏系统光标：只作用于根元素及其后代 */
html.ac-cursor-none,
html.ac-cursor-none * {
  cursor: none !important;
}
</style>

<style scoped>
.ac-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
}

.ac-ring {
  position: fixed;
  left: 0;
  top: 0;
  box-sizing: border-box;
  border: 1.5px solid;
  border-color: color-mix(in srgb, var(--ac-color, currentColor) 82%, transparent);
  background: transparent;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0;
  transform-origin: 50% 50%;
  transition: border-color 0.24s cubic-bezier(0.4, 0, 0.2, 1);
  will-change: transform;
  z-index: 1;
}

.ac-ring[data-type='button'] {
  border-color: color-mix(in srgb, var(--ac-color, currentColor) 88%, transparent);
}

.ac-ring[data-type='link'] {
  border-color: color-mix(in srgb, var(--ac-accent, currentColor) 95%, transparent);
}

.ac-ring[data-type='drag'] {
  border-style: dashed;
  border-color: color-mix(in srgb, var(--ac-color, currentColor) 58%, transparent);
}

.ac-ring[data-type='text'] {
  border-color: var(--ac-color, currentColor);
}

.ac-ring[data-type='ew-resize'],
.ac-ring[data-type='ns-resize'],
.ac-ring[data-type='nwse-resize'],
.ac-ring[data-type='nesw-resize'] {
  border-color: var(--ac-color, currentColor);
}

/* 双向箭头由伪元素绘制，透明度随 data-type 淡入淡出 */
.ac-ring::before,
.ac-ring::after {
  content: '';
  position: absolute;
  width: 0;
  height: 0;
  opacity: 0;
  transition: opacity 0.18s cubic-bezier(0.4, 0, 0.2, 1);
}

.ac-ring[data-type='ew-resize']::before,
.ac-ring[data-type='nwse-resize']::before,
.ac-ring[data-type='nesw-resize']::before {
  left: -6px;
  top: 50%;
  transform: translateY(-50%);
  border-top: 3.5px solid transparent;
  border-bottom: 3.5px solid transparent;
  border-right: 5px solid var(--ac-color, currentColor);
  opacity: 1;
}

.ac-ring[data-type='ew-resize']::after,
.ac-ring[data-type='nwse-resize']::after,
.ac-ring[data-type='nesw-resize']::after {
  right: -6px;
  top: 50%;
  transform: translateY(-50%);
  border-top: 3.5px solid transparent;
  border-bottom: 3.5px solid transparent;
  border-left: 5px solid var(--ac-color, currentColor);
  opacity: 1;
}

.ac-ring[data-type='ns-resize']::before {
  top: -6px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 3.5px solid transparent;
  border-right: 3.5px solid transparent;
  border-bottom: 5px solid var(--ac-color, currentColor);
  opacity: 1;
}

.ac-ring[data-type='ns-resize']::after {
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  border-left: 3.5px solid transparent;
  border-right: 3.5px solid transparent;
  border-top: 5px solid var(--ac-color, currentColor);
  opacity: 1;
}

.ac-cross-h,
.ac-cross-v,
.ac-cross-dot {
  position: fixed;
  left: 0;
  top: 0;
  pointer-events: none;
  opacity: 0;
  will-change: transform, opacity;
  z-index: 2;
}

.ac-cross-h {
  width: 28px;
  height: 1.5px;
  background: linear-gradient(
    to right,
    var(--ac-color, currentColor) 0 40%,
    transparent 40% 60%,
    var(--ac-color, currentColor) 60% 100%
  );
  border-radius: 1px;
}

.ac-cross-v {
  width: 1.5px;
  height: 28px;
  background: linear-gradient(
    to bottom,
    var(--ac-color, currentColor) 0 40%,
    transparent 40% 60%,
    var(--ac-color, currentColor) 60% 100%
  );
  border-radius: 1px;
}

.ac-cross-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--ac-color, currentColor);
}
</style>
