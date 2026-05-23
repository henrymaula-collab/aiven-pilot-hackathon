export function locationToGeoBucket(location: string): string {
  const l = location.toLowerCase()
  if (l.includes('finland') || l.includes('helsinki') || l.includes('sweden') ||
      l.includes('norway') || l.includes('denmark') || l.includes('estonia')) {
    return 'eu-north'
  }
  if (l.includes('germany') || l.includes('france') || l.includes('uk') ||
      l.includes('netherlands') || l.includes('spain') || l.includes('europe')) {
    return 'eu-west'
  }
  if (l.includes('singapore') || l.includes('japan') || l.includes('australia') ||
      l.includes('asia') || l.includes('pacific')) {
    return 'apac'
  }
  if (l.includes('new york') || l.includes('virginia') || l.includes('us-east') ||
      l.includes('east coast')) {
    return 'us-east'
  }
  if (l.includes('california') || l.includes('oregon') || l.includes('us-west') ||
      l.includes('west coast')) {
    return 'us-west'
  }
  return 'eu-north'
}

export function appTypeToSkus(appType: string): string[] {
  const t = appType.toLowerCase()

  if (t.includes('fintech') || t.includes('finance') || t.includes('payment') || t.includes('bank')) {
    return ['compute-general', 'storage-block-ssd', 'network-lb', 'egress-intra-region']
  }
  if (t.includes('saas') || t.includes('dashboard') || t.includes('analytics')) {
    return ['compute-general', 'storage-block-ssd', 'network-lb']
  }
  if (t.includes('marketplace') || t.includes('ecommerce') || t.includes('shop')) {
    return ['compute-general', 'storage-block-ssd', 'network-lb', 'egress-internet']
  }
  if (t.includes('api') || t.includes('backend') || t.includes('service')) {
    return ['compute-cpu-optimized', 'storage-block-ssd', 'network-lb']
  }
  if (t.includes('ai') || t.includes('ml') || t.includes('model')) {
    return ['compute-cpu-optimized', 'compute-general', 'storage-block-ssd']
  }
  return ['compute-general', 'storage-block-ssd', 'network-lb']
}
