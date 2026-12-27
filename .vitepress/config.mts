import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import type { DefaultTheme } from 'vitepress'
import { tokenizeMedicalZh } from './shared/tokenize'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..')
const NOTES_DIR = path.join(REPO_ROOT, 'notes')
const ORDER_FILE = path.join(NOTES_DIR, '_order.json')

interface OrderItem {
  file: string
  title?: string
}

interface OrderSection {
  dir: string
  title?: string
  description?: string
  items?: OrderItem[]
}

interface OrderConfig {
  sections?: OrderSection[]
}

export interface CatalogItem {
  text: string
  link: string
  file: string
  heading?: string
}

export interface CatalogSection {
  dir: string
  text: string
  description: string
  items: CatalogItem[]
}

function readFirstHeading(filePath: string): string | undefined {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    const match = content.match(/^#\s+(.+)$/m)
    if (!match) return undefined
    return match[1].replace(/[*_`]/g, '').trim()
  } catch {
    return undefined
  }
}

function loadOrderConfig(): OrderConfig {
  try {
    if (fs.existsSync(ORDER_FILE)) {
      return JSON.parse(fs.readFileSync(ORDER_FILE, 'utf8')) as OrderConfig
    }
  } catch (err) {
    console.warn('[banxia] 读取 notes/_order.json 失败，改用默认目录排序:', err)
  }
  return {}
}

/**
 * 自动扫描 notes/ 下的所有子目录与 Markdown 文件：
 * - 优先遵循 notes/_order.json 的分类顺序和文章顺序
 * - 新增文件夹或新 .md 文件无需修改配置，会自动扫描并挂进导航、侧边栏和首页目录
 */
function buildCatalog(): CatalogSection[] {
  if (!fs.existsSync(NOTES_DIR)) return []

  const orderConfig = loadOrderConfig()
  const orderedSections = orderConfig.sections ?? []
  const orderSectionMap = new Map(orderedSections.map((s) => [s.dir, s]))

  const actualDirs = fs
    .readdirSync(NOTES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_'))
    .map((d) => d.name)

  const sortedDirs = [
    ...orderedSections.map((s) => s.dir).filter((d) => actualDirs.includes(d)),
    ...actualDirs.filter((d) => !orderSectionMap.has(d)).sort((a, b) => a.localeCompare(b, 'zh-CN'))
  ]

  const sections: CatalogSection[] = []

  for (const dir of sortedDirs) {
    const dirPath = path.join(NOTES_DIR, dir)
    const sectionMeta = orderSectionMap.get(dir)
    const configuredItems = sectionMeta?.items ?? []
    const configuredItemMap = new Map(configuredItems.map((it) => [it.file, it]))

    const actualFiles = fs
      .readdirSync(dirPath, { withFileTypes: true })
      .filter((f) => f.isFile() && f.name.endsWith('.md') && !f.name.startsWith('_'))
      .map((f) => f.name)

    const sortedFiles = [
      ...configuredItems.map((it) => it.file).filter((f) => actualFiles.includes(f)),
      ...actualFiles.filter((f) => !configuredItemMap.has(f)).sort((a, b) => a.localeCompare(b, 'zh-CN'))
    ]

    if (sortedFiles.length === 0) continue

    const items: CatalogItem[] = sortedFiles.map((file) => {
      const configured = configuredItemMap.get(file)
      const baseName = file.replace(/\.md$/i, '')
      const heading = readFirstHeading(path.join(dirPath, file))
      return {
        text: configured?.title || baseName,
        link: `/notes/${dir}/${baseName}`,
        file,
        heading
      }
    })

    sections.push({
      dir,
      text: sectionMeta?.title || dir,
      description: sectionMeta?.description || `${items.length} 篇专题笔记`,
      items
    })
  }

  return sections
}

const catalog = buildCatalog()

const nav: DefaultTheme.NavItem[] = [
  { text: '首页', link: '/' },
  ...catalog.map((section) => ({
    text: section.text,
    link: section.items[0]?.link || '/'
  })),
  { text: '关于', link: '/about' }
]

const sidebar: DefaultTheme.SidebarItem[] = catalog.map((section) => ({
  text: section.text,
  collapsed: false,
  items: section.items.map((item) => ({
    text: item.text,
    link: item.link
  }))
}))

// 保护医学笔记中类似 <T3、<N1、<Dmax 的小于号，避免被 Vue 模板误当成未闭合 HTML 标签
const ALLOWED_HTML_TAGS = new Set([
  'a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'code', 'col', 'colgroup',
  'del', 'details', 'div', 'em', 'font', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'hr', 'i', 'img', 'ins', 'kbd', 'li', 'mark', 'ol', 'p', 'pre', 'small',
  'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot',
  'th', 'thead', 'tr', 'u', 'ul'
])

function escapeMedicalAngleBrackets(src: string): string {
  const lines = src.split('\n')
  let inFence = false
  return lines
    .map((line) => {
      if (/^\s*```/.test(line)) {
        inFence = !inFence
        return line
      }
      if (inFence) return line
      return line.replace(/<(\/?)([A-Za-z][A-Za-z0-9-]*)(?=[\s>\/]|$)/g, (full, slash, tag) => {
        if (ALLOWED_HTML_TAGS.has(String(tag).toLowerCase())) {
          return full
        }
        return `&lt;${slash}${tag}`
      })
    })
    .join('\n')
}

export default defineConfig({
  lang: 'zh-CN',
  title: '半夏笔记',
  description: '放射肿瘤科临床思考、住培复习与医学学习笔记',
  srcDir: '.',
  srcExclude: [
    'README.md',
    '_sidebar.md',
    'CLAUDE-FABLE-5.md',
    'MAINTAIN.md',
    'node_modules/**',
    'pdf/**',
    '.github/**'
  ],
  cleanUrls: false,
  lastUpdated: false,
  ignoreDeadLinks: true,

  head: [
    ['meta', { name: 'theme-color', content: '#7c3aed' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }],
    [
      'link',
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%237c3aed'/%3E%3Cstop offset='100%25' stop-color='%2306b6d4'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Ctext x='32' y='43' font-size='32' font-weight='700' text-anchor='middle' fill='%23ffffff' font-family='sans-serif'%3E%E5%A4%8F%3C/text%3E%3C/svg%3E"
      }
    ]
  ],

  markdown: {
    headers: {
      level: [2, 3]
    },
    config(md) {
      md.core.ruler.before('block', 'escape_medical_angle_brackets', (state) => {
        const relPath = String(state.env?.relativePath || '').replace(/\\/g, '/')
        if (state.src && relPath.startsWith('notes/')) {
          state.src = escapeMedicalAngleBrackets(state.src)
        }
      })
    }
  },

  themeConfig: {
    siteTitle: '半夏笔记',
    nav,
    sidebar,
    outline: {
      level: [2, 3],
      label: '本页目录'
    },
    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },
    darkModeSwitchLabel: '外观切换',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '返回顶部',
    search: {
      provider: 'local',
      options: {
        miniSearch: {
          options: {
            tokenize: tokenizeMedicalZh
          },
          searchOptions: {
            fuzzy: 0.15,
            prefix: true,
            combineWith: 'AND',
            boost: { title: 4, titles: 2, text: 1 }
          }
        },
        translations: {
          button: {
            buttonText: '搜索笔记',
            buttonAriaLabel: '搜索笔记'
          },
          modal: {
            displayDetails: '显示上下文摘要',
            resetButtonTitle: '清空关键词',
            backButtonTitle: '关闭搜索',
            noResultsText: '没有找到相关内容，换个关键词试试',
            footer: {
              selectText: '打开',
              selectKeyAriaLabel: '回车打开',
              navigateText: '切换',
              navigateUpKeyAriaLabel: '上一条',
              navigateDownKeyAriaLabel: '下一条',
              closeText: '关闭',
              closeKeyAriaLabel: 'Esc 关闭'
            }
          }
        }
      }
    },
    // 提供给首页组件动态渲染全站目录（自定义字段）
    ...({ catalog } as Record<string, unknown>)
  },

  buildEnd(siteConfig) {
    // 保留根目录 CNAME 和 .nojekyll 到构建产物，确保自定义域名 md-banxia.cn 与静态资源正常生效
    for (const filename of ['CNAME', '.nojekyll']) {
      const src = path.join(REPO_ROOT, filename)
      const dest = path.join(siteConfig.outDir, filename)
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest)
      }
    }
  }
})
