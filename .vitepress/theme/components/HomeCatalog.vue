<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'

interface CatalogItem {
  text: string
  link: string
  file: string
  heading?: string
}

interface CatalogSection {
  dir: string
  text: string
  description: string
  items: CatalogItem[]
}

interface LastReadRecord {
  path: string
  title: string
  category: string
  pct: number
  y: number
  updatedAt: number
}

const { theme } = useData()

const catalog = computed<CatalogSection[]>(() => {
  return ((theme.value as Record<string, any>).catalog || []) as CatalogSection[]
})

const totalNotes = computed(() => {
  return catalog.value.reduce((acc, s) => acc + s.items.length, 0)
})

const lastRead = ref<LastReadRecord | null>(null)

function openSearchModal() {
  if (typeof document === 'undefined') return
  const btn = document.querySelector<HTMLButtonElement>(
    '.VPNavBarSearch button, button.DocSearch-Button, .VPLocalSearchBox button'
  )
  if (btn) {
    btn.click()
    return
  }
  window.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
  )
}

function formatLink(link: string): string {
  const withExt = link.endsWith('.html') ? link : `${link}.html`
  return withBase(withExt)
}

onMounted(() => {
  try {
    const raw = localStorage.getItem('banxia:last-read')
    if (raw) {
      const parsed = JSON.parse(raw) as LastReadRecord
      if (parsed?.path && parsed?.title) {
        lastRead.value = parsed
      }
    }
  } catch {
    // 忽略本地读取异常
  }
})
</script>

<template>
  <div class="bx-home">
    <!-- 顶部简洁标题与直达搜索 -->
    <section class="bx-hero">
      <div class="bx-hero-badge">放射肿瘤科 · 学习笔记</div>
      <h1 class="bx-hero-title">半夏笔记</h1>
      <p class="bx-hero-desc">
        放射肿瘤科临床思考与住培结业复习笔记，全站收录 {{ totalNotes }} 篇专题手册，手机与电脑自适应查阅。
      </p>

      <button type="button" class="bx-search-bar" @click="openSearchModal">
        <span class="bx-search-icon" aria-hidden="true">⌕</span>
        <span class="bx-search-placeholder">搜知识点：半影、Co-60、脊髓、V20、α/β…</span>
        <span class="bx-search-kbd">搜索</span>
      </button>
    </section>

    <!-- 本机继续阅读卡片（有阅读历史时展示） -->
    <section v-if="lastRead" class="bx-continue">
      <a :href="lastRead.path" class="bx-continue-card">
        <div class="bx-continue-top">
          <span class="bx-continue-tag">继续阅读 · {{ lastRead.category }}</span>
          <span class="bx-continue-pct">已读 {{ lastRead.pct }}%</span>
        </div>
        <div class="bx-continue-title">{{ lastRead.title }}</div>
        <div class="bx-continue-track">
          <div class="bx-continue-fill" :style="{ width: `${Math.max(4, lastRead.pct)}%` }" />
        </div>
      </a>
    </section>

    <!-- 自动生成的专题目录 -->
    <section class="bx-sections">
      <div v-for="section in catalog" :key="section.dir" class="bx-section-card">
        <div class="bx-section-head">
          <div>
            <h2 class="bx-section-title">{{ section.text }}</h2>
            <p class="bx-section-desc">{{ section.description }}</p>
          </div>
          <span class="bx-section-count">{{ section.items.length }} 篇</span>
        </div>

        <ul class="bx-note-list">
          <li v-for="item in section.items" :key="item.link" class="bx-note-item">
            <a :href="formatLink(item.link)" class="bx-note-link">
              <span class="bx-note-name">{{ item.text }}</span>
              <span class="bx-note-arrow" aria-hidden="true">→</span>
            </a>
          </li>
        </ul>
      </div>
    </section>

    <footer class="bx-home-footer">
      <p>线上按专题免费查阅 · 笔记持续更新中 · <a :href="withBase('/about.html')">关于本站</a></p>
    </footer>
  </div>
</template>
