<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRoute, useRouter } from 'vitepress'
import MedicalTableEnhancer from './MedicalTableEnhancer.vue'

const { Layout } = DefaultTheme
const route = useRoute()
const router = useRouter()
const { page, frontmatter, theme } = useData()

const FONT_STORAGE_KEY = 'banxia:font-size'
const LAST_READ_KEY = 'banxia:last-read'
const SCROLL_PREFIX = 'banxia:scroll:'

type FontSizeKey = 'sm' | 'md' | 'lg' | 'xl'
const fontOptions: Array<{ key: FontSizeKey; label: string; px: string }> = [
  { key: 'sm', label: '紧凑', px: '15px' },
  { key: 'md', label: '标准', px: '16.5px' },
  { key: 'lg', label: '大号', px: '18.5px' },
  { key: 'xl', label: '特大', px: '20.5px' }
]

const currentFont = ref<FontSizeKey>('md')
const fontMenuOpen = ref(false)
const scrollProgress = ref(0)
const showBackTop = ref(false)
const resumeTargetY = ref<number | null>(null)
const resumePercent = ref(0)

let resumeTimer: ReturnType<typeof setTimeout> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

const isNotePage = computed(() => {
  return frontmatter.value.layout !== 'page' && frontmatter.value.layout !== 'home' && route.path.startsWith('/notes/')
})

function applyFont(key: FontSizeKey) {
  currentFont.value = key
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.bxFont = key
  }
  try {
    localStorage.setItem(FONT_STORAGE_KEY, key)
  } catch {
    // 忽略隐私模式存储限制
  }
}

function getCategoryFromPath(path: string): string {
  const decoded = decodeURIComponent(path)
  const m = decoded.match(/^\/notes\/([^/]+)\//)
  return m ? m[1] : '笔记'
}

function getDisplayTitle(): string {
  const catalog = ((theme.value as Record<string, any>).catalog || []) as Array<{
    text: string
    items: Array<{ text: string; link: string }>
  }>
  const cleanCurrent = decodeURIComponent(route.path).replace(/\.html$/, '')
  for (const sec of catalog) {
    for (const item of sec.items) {
      if (item.link === cleanCurrent) return item.text
    }
  }
  return page.value.title || '半夏笔记'
}

function handleLegacyDocsifyHash() {
  if (typeof window === 'undefined') return
  const rawHash = window.location.hash || ''
  if (!rawHash.startsWith('#/')) return

  let target = ''
  try {
    target = decodeURIComponent(rawHash.slice(1))
  } catch {
    target = rawHash.slice(1)
  }

  // 分离 Docsify 内部查询参数（如 ?id=xxx）
  const [pathPart] = target.split('?')
  const normalized = pathPart.replace(/\.md$/i, '').replace(/\/+$/, '')

  if (!normalized || normalized === '/') return
  if (normalized.toLowerCase() === '/readme') {
    router.go('/about.html')
    return
  }
  if (normalized.startsWith('/notes/')) {
    const dest = normalized.endsWith('.html') ? normalized : `${normalized}.html`
    router.go(encodeURI(dest))
  }
}

function updateScrollState() {
  if (typeof window === 'undefined') return
  const docEl = document.documentElement
  const scrollTop = window.scrollY || docEl.scrollTop || 0
  const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight)
  const pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)))

  scrollProgress.value = isNotePage.value ? pct : 0
  showBackTop.value = scrollTop > 360

  if (scrollTop > 220 && resumeTargetY.value !== null) {
    dismissResume()
  }

  if (!isNotePage.value) return

  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      const normalizedPath = decodeURIComponent(route.path)
      localStorage.setItem(
        SCROLL_PREFIX + normalizedPath,
        JSON.stringify({ y: Math.round(scrollTop), pct, updatedAt: Date.now() })
      )
      localStorage.setItem(
        LAST_READ_KEY,
        JSON.stringify({
          path: route.path,
          title: getDisplayTitle(),
          category: getCategoryFromPath(route.path),
          pct,
          y: Math.round(scrollTop),
          updatedAt: Date.now()
        })
      )
    } catch {
      // 忽略存储限制
    }
  }, 320)
}

function checkResumePrompt() {
  dismissResume()
  if (typeof window === 'undefined' || !isNotePage.value) return
  if (window.location.hash && window.location.hash.length > 1) return

  try {
    const raw = localStorage.getItem(SCROLL_PREFIX + decodeURIComponent(route.path))
    if (!raw) return
    const saved = JSON.parse(raw) as { y: number; pct: number }
    if (saved && saved.y > 420 && saved.pct >= 8 && saved.pct <= 96) {
      resumeTargetY.value = saved.y
      resumePercent.value = saved.pct
      resumeTimer = setTimeout(() => {
        resumeTargetY.value = null
      }, 9000)
    }
  } catch {
    // 忽略解析异常
  }
}

function restoreScroll() {
  if (resumeTargetY.value === null) return
  const target = resumeTargetY.value
  dismissResume()
  window.scrollTo({ top: target, behavior: 'smooth' })
}

function dismissResume() {
  resumeTargetY.value = null
  if (resumeTimer) {
    clearTimeout(resumeTimer)
    resumeTimer = null
  }
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function closeFontMenuOnOutsideClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  if (fontMenuOpen.value && target && !target.closest('.bx-fab-font-wrap')) {
    fontMenuOpen.value = false
  }
}

onMounted(() => {
  try {
    const savedFont = localStorage.getItem(FONT_STORAGE_KEY) as FontSizeKey | null
    if (savedFont && fontOptions.some((o) => o.key === savedFont)) {
      applyFont(savedFont)
    } else {
      applyFont('md')
    }
  } catch {
    applyFont('md')
  }

  handleLegacyDocsifyHash()
  window.addEventListener('hashchange', handleLegacyDocsifyHash)
  window.addEventListener('scroll', updateScrollState, { passive: true })
  document.addEventListener('click', closeFontMenuOnOutsideClick)

  nextTick(() => {
    updateScrollState()
    setTimeout(checkResumePrompt, 150)
  })
})

watch(
  () => route.path,
  () => {
    fontMenuOpen.value = false
    nextTick(() => {
      updateScrollState()
      setTimeout(checkResumePrompt, 160)
    })
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', handleLegacyDocsifyHash)
  window.removeEventListener('scroll', updateScrollState)
  document.removeEventListener('click', closeFontMenuOnOutsideClick)
  dismissResume()
  if (saveTimer) clearTimeout(saveTimer)
})
</script>

<template>
  <Layout>
    <template #layout-top>
      <div
        v-if="isNotePage"
        class="bx-progress-bar"
        :style="{ transform: `scaleX(${scrollProgress / 100})` }"
        aria-hidden="true"
      />
    </template>

    <template #layout-bottom>
      <MedicalTableEnhancer />

      <!-- 恢复上次阅读进度轻提示 -->
      <Transition name="bx-fade">
        <div v-if="resumeTargetY !== null" class="bx-resume-toast" role="status">
          <span class="bx-resume-text">上次读到 {{ resumePercent }}%</span>
          <button type="button" class="bx-resume-go" @click="restoreScroll">继续阅读</button>
          <button type="button" class="bx-resume-close" aria-label="关闭提示" @click="dismissResume">×</button>
        </div>
      </Transition>

      <!-- 阅读页右下角轻量工具条（字号调节 + 返回顶部） -->
      <div v-if="isNotePage" class="bx-reading-fab">
        <div class="bx-fab-font-wrap">
          <Transition name="bx-fade">
            <div v-if="fontMenuOpen" class="bx-font-popover" role="menu" aria-label="调整正文字号">
              <div class="bx-font-popover-title">正文字号</div>
              <div class="bx-font-popover-grid">
                <button
                  v-for="opt in fontOptions"
                  :key="opt.key"
                  type="button"
                  class="bx-font-opt"
                  :class="{ 'is-active': currentFont === opt.key }"
                  @click="applyFont(opt.key)"
                >
                  <span>{{ opt.label }}</span>
                  <small>{{ opt.px }}</small>
                </button>
              </div>
            </div>
          </Transition>
          <button
            type="button"
            class="bx-fab-btn"
            :class="{ 'is-active': fontMenuOpen }"
            title="调整字号"
            aria-label="调整正文字号"
            @click="fontMenuOpen = !fontMenuOpen"
          >
            Aa
          </button>
        </div>

        <Transition name="bx-fade">
          <button
            v-if="showBackTop"
            type="button"
            class="bx-fab-btn"
            title="返回顶部"
            aria-label="返回顶部"
            @click="scrollToTop"
          >
            ↑
          </button>
        </Transition>
      </div>
    </template>
  </Layout>
</template>
