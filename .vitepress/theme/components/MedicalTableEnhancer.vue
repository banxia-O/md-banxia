<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vitepress'

const route = useRoute()

const modalOpen = ref(false)
const modalHtml = ref('')
const modalTitle = ref('表格全屏查看')
const modalFontSize = ref(14)
const modalSticky = ref(false)
const modalCanSticky = ref(true)

let resizeObserver: ResizeObserver | null = null
const cleanups: Array<() => void> = []

function hasFirstColumnRowspan(table: HTMLTableElement): boolean {
  const rows = table.querySelectorAll('tr')
  for (const row of rows) {
    const firstCell = row.children[0] as HTMLTableCellElement | undefined
    if (firstCell && firstCell.rowSpan > 1) return true
  }
  return false
}

function getTableColumnCount(table: HTMLTableElement): number {
  const firstRow = table.querySelector('thead tr') || table.querySelector('tr')
  if (!firstRow) return 0
  let count = 0
  for (const cell of Array.from(firstRow.children)) {
    const colSpan = (cell as HTMLTableCellElement).colSpan || 1
    count += colSpan
  }
  return count
}

function findNearestHeading(el: HTMLElement): string {
  let prev: Element | null = el.previousElementSibling
  while (prev) {
    if (/^H[1-6]$/.test(prev.tagName)) {
      const text = prev.textContent?.replace(/\s*#\s*$/, '').trim()
      if (text) return text
    }
    prev = prev.previousElementSibling
  }
  return '表格全屏查看'
}

function openModal(table: HTMLTableElement, stickyActive: boolean, canSticky: boolean) {
  const clone = table.cloneNode(true) as HTMLTableElement
  clone.removeAttribute('style')
  modalHtml.value = clone.outerHTML
  modalTitle.value = findNearestHeading(table.closest('.bx-table-shell') as HTMLElement || table)
  modalCanSticky.value = canSticky
  modalSticky.value = canSticky && stickyActive
  modalFontSize.value = window.innerWidth <= 640 ? 13.5 : 14.5
  modalOpen.value = true
  document.documentElement.classList.add('bx-modal-lock')
}

function closeModal() {
  modalOpen.value = false
  document.documentElement.classList.remove('bx-modal-lock')
}

function adjustModalFont(delta: number) {
  modalFontSize.value = Math.min(20, Math.max(11, Number((modalFontSize.value + delta).toFixed(1))))
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && modalOpen.value) {
    closeModal()
  }
}

function cleanupListeners() {
  while (cleanups.length) {
    const fn = cleanups.pop()
    fn?.()
  }
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
}

function enhanceTables() {
  cleanupListeners()
  if (typeof window === 'undefined') return

  const doc = document.querySelector('.vp-doc')
  if (!doc) return

  const tables = Array.from(doc.querySelectorAll('table')).filter(
    (t) => !t.closest('.bx-table-shell') && !t.closest('.bx-modal-body')
  ) as HTMLTableElement[]

  if (!tables.length) return

  const isMobile = window.innerWidth <= 768

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const scrollEl = entry.target as HTMLElement
        const shell = scrollEl.closest('.bx-table-shell') as HTMLElement | null
        if (!shell) continue
        updateOverflowState(shell, scrollEl)
      }
    })
  }

  for (const table of tables) {
    const colCount = getTableColumnCount(table)
    const canSticky = colCount >= 3 && !hasFirstColumnRowspan(table)

    const shell = document.createElement('div')
    shell.className = 'bx-table-shell'
    shell.dataset.cols = String(colCount)

    const toolbar = document.createElement('div')
    toolbar.className = 'bx-table-toolbar'

    const meta = document.createElement('span')
    meta.className = 'bx-table-meta'
    meta.textContent = `${colCount} 列`

    const actions = document.createElement('div')
    actions.className = 'bx-table-actions'

    let stickyBtn: HTMLButtonElement | null = null
    if (canSticky) {
      stickyBtn = document.createElement('button')
      stickyBtn.type = 'button'
      stickyBtn.className = 'bx-table-btn bx-btn-sticky'
      stickyBtn.textContent = '冻结首列'
      stickyBtn.setAttribute('aria-pressed', 'false')
      actions.appendChild(stickyBtn)
    }

    const expandBtn = document.createElement('button')
    expandBtn.type = 'button'
    expandBtn.className = 'bx-table-btn bx-btn-expand'
    expandBtn.textContent = '全屏看表'
    actions.appendChild(expandBtn)

    toolbar.appendChild(meta)
    toolbar.appendChild(actions)

    const scrollBox = document.createElement('div')
    scrollBox.className = 'bx-table-scroll'

    const parent = table.parentNode
    if (!parent) continue
    parent.insertBefore(shell, table)
    scrollBox.appendChild(table)
    shell.appendChild(toolbar)
    shell.appendChild(scrollBox)

    const setSticky = (on: boolean) => {
      if (!canSticky) return
      shell.dataset.stickyFirst = on ? 'true' : 'false'
      if (stickyBtn) {
        stickyBtn.classList.toggle('is-active', on)
        stickyBtn.setAttribute('aria-pressed', String(on))
        stickyBtn.textContent = on ? '已冻结首列' : '冻结首列'
      }
    }

    if (stickyBtn) {
      const onStickyClick = () => {
        const next = shell.dataset.stickyFirst !== 'true'
        setSticky(next)
      }
      stickyBtn.addEventListener('click', onStickyClick)
      cleanups.push(() => stickyBtn?.removeEventListener('click', onStickyClick))
    }

    const onExpandClick = () => {
      openModal(table, shell.dataset.stickyFirst === 'true', canSticky)
    }
    expandBtn.addEventListener('click', onExpandClick)
    cleanups.push(() => expandBtn.removeEventListener('click', onExpandClick))

    const onScroll = () => updateOverflowState(shell, scrollBox)
    scrollBox.addEventListener('scroll', onScroll, { passive: true })
    cleanups.push(() => scrollBox.removeEventListener('scroll', onScroll))

    resizeObserver?.observe(scrollBox)

    // 移动端 4 列及以上且无首列合并单元格的宽表，默认开启首列冻结，横滑对照更直观
    const overflows = updateOverflowState(shell, scrollBox)
    if (isMobile && canSticky && colCount >= 4 && overflows) {
      setSticky(true)
    }
  }
}

function updateOverflowState(shell: HTMLElement, scrollBox: HTMLElement): boolean {
  const maxScroll = Math.max(0, scrollBox.scrollWidth - scrollBox.clientWidth)
  const overflows = maxScroll > 6
  const atStart = scrollBox.scrollLeft <= 4
  const atEnd = scrollBox.scrollLeft >= maxScroll - 4

  shell.dataset.overflow = overflows ? 'true' : 'false'
  shell.dataset.atStart = atStart ? 'true' : 'false'
  shell.dataset.atEnd = atEnd ? 'true' : 'false'

  const meta = shell.querySelector('.bx-table-meta')
  const cols = shell.dataset.cols || ''
  if (meta) {
    if (overflows) {
      meta.textContent = atEnd ? `${cols} 列 · 已滑到底` : `${cols} 列 · 可左右滑动 →`
    } else {
      meta.textContent = `${cols} 列`
    }
  }
  return overflows
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  nextTick(() => {
    setTimeout(enhanceTables, 60)
  })
})

watch(
  () => route.path,
  () => {
    closeModal()
    nextTick(() => {
      setTimeout(enhanceTables, 80)
    })
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  closeModal()
  cleanupListeners()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modalOpen"
      class="bx-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="modalTitle"
      @click.self="closeModal"
    >
      <div class="bx-modal-dialog">
        <div class="bx-modal-header">
          <div class="bx-modal-title" :title="modalTitle">{{ modalTitle }}</div>
          <div class="bx-modal-controls">
            <button type="button" class="bx-table-btn" title="缩小字号" @click="adjustModalFont(-1)">
              A-
            </button>
            <button type="button" class="bx-table-btn" title="放大字号" @click="adjustModalFont(1)">
              A+
            </button>
            <button
              v-if="modalCanSticky"
              type="button"
              class="bx-table-btn"
              :class="{ 'is-active': modalSticky }"
              @click="modalSticky = !modalSticky"
            >
              {{ modalSticky ? '已冻结首列' : '冻结首列' }}
            </button>
            <button type="button" class="bx-table-btn bx-btn-close" @click="closeModal">
              关闭
            </button>
          </div>
        </div>
        <div
          class="bx-modal-body vp-doc"
          :data-sticky-first="modalSticky ? 'true' : 'false'"
          :style="{ '--bx-modal-table-font': `${modalFontSize}px` }"
          v-html="modalHtml"
        />
      </div>
    </div>
  </Teleport>
</template>
