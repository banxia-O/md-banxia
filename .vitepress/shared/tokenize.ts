/**
 * 共享中英文 + 医学符号分词器（构建期索引与浏览器查询共用同一逻辑）
 * - 支持中文任意 2 字及以上子串（如"半影"、"脊髓"、"放射性肺炎"）与单字前缀检索
 * - 支持医学术语与符号（如 Co-60、α/β、V20、Dmax、D0.03、69.96Gy、p16）
 * - 全角/半角、大小写自动归一，无外部依赖，兼容所有微信 WebView 版本
 */
export function tokenizeMedicalZh(text: string): string[] {
  if (!text) return []

  const normalized = text.normalize('NFKC').toLowerCase()
  const tokens: string[] = []

  // 1. 提取连续中文（CJK）片段，生成二元组（单字片段直接保留）
  const cjkRuns = normalized.match(/[\u4e00-\u9fff]+/g)
  if (cjkRuns) {
    for (const run of cjkRuns) {
      if (run.length === 1) {
        tokens.push(run)
      } else {
        for (let i = 0; i < run.length - 1; i++) {
          tokens.push(run.slice(i, i + 2))
        }
      }
    }
  }

  // 2. 提取英文、数字及常见医学符号组合（含希腊字母、连字符、斜杠、小数点）
  const latinRuns = normalized.match(/[a-z0-9α-ωμ±≤≥]+(?:[-/.][a-z0-9α-ωμ]+)*/g)
  if (latinRuns) {
    for (const run of latinRuns) {
      tokens.push(run)
      // 拆分复合词（如 co-60 -> co, 60；α/β -> α, β）便于灵活匹配
      if (/[-/.]/.test(run)) {
        const parts = run.split(/[-/.]+/).filter(Boolean)
        for (const p of parts) {
          tokens.push(p)
        }
      }
    }
  }

  return tokens
}
