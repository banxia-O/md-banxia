import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import BanxiaLayout from './components/BanxiaLayout.vue'
import HomeCatalog from './components/HomeCatalog.vue'
import { tokenizeMedicalZh } from '../shared/tokenize'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout: BanxiaLayout,
  enhanceApp({ app, siteData }) {
    app.component('HomeCatalog', HomeCatalog)

    // 将与构建期完全一致的中文+医学符号分词器注入客户端本地搜索，解决 JSON 序列化丢函数的问题
    const search = (siteData.value.themeConfig as Record<string, any>)?.search
    if (search?.provider === 'local') {
      search.options = search.options || {}
      search.options.miniSearch = search.options.miniSearch || {}
      search.options.miniSearch.options = {
        ...(search.options.miniSearch.options || {}),
        tokenize: tokenizeMedicalZh
      }
    }
  }
} satisfies Theme
