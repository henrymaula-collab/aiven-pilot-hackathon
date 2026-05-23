import fs from 'fs'
import path from 'path'
import Papa from 'papaparse'

interface PriceRow {
  cloud: string
  geo_bucket: string
  sku_family: string
  unit: string
  p25_ratio: number
  p50_ratio: number
  p75_ratio: number
}

let priceData: PriceRow[] = []

export function loadPriceData() {
  if (priceData.length > 0) return
  const csv = fs.readFileSync(path.join(process.cwd(), 'data/cross_cloud_list_prices.csv'), 'utf8')
  const result = Papa.parse(csv, { header: true, dynamicTyping: true, skipEmptyLines: true })
  priceData = result.data as PriceRow[]
}

export function getCheapestCloud(geo_bucket: string, sku_family: string, unit: string): PriceRow | null {
  const matches = priceData.filter(
    r => r.geo_bucket === geo_bucket && r.sku_family === sku_family && r.unit === unit
  )
  if (!matches.length) return null
  return matches.reduce((a, b) => a.p50_ratio < b.p50_ratio ? a : b)
}

export function getStackRecommendation(geo_bucket: string, skus: string[]): {
  cloud: string
  geo: string
  skus: { family: string, cloud: string, ratio: number }[]
  estimatedMonthly: number
} {
  const results = skus.map(sku => {
    const unit = sku.includes('storage') ? 'month' : 'hour'
    const cheapest = getCheapestCloud(geo_bucket, sku, unit)
    return {
      family: sku,
      cloud: cheapest?.cloud ?? 'cloud_b',
      ratio: cheapest?.p50_ratio ?? 1.0
    }
  })

  const cloudCounts = results.reduce((acc, r) => {
    acc[r.cloud] = (acc[r.cloud] || 0) + 1
    return acc
  }, {} as Record<string, number>)
  const primaryCloud = Object.entries(cloudCounts).sort((a, b) => b[1] - a[1])[0][0]

  const baseMonthly = 45
  const avgRatio = results.reduce((sum, r) => sum + r.ratio, 0) / results.length
  const estimatedMonthly = Math.round(baseMonthly * avgRatio)

  return { cloud: primaryCloud, geo: geo_bucket, skus: results, estimatedMonthly }
}
