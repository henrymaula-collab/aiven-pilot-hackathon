const AIVEN_API = 'https://api.aiven.io/v1'

export interface ServiceConfig {
  type: string
  label: string
}

export interface ProvisionedService {
  type: string
  label: string
  serviceName: string
  serviceUri: string
  success: boolean
}

export async function provisionServices(params: {
  services: ServiceConfig[]
  cloud: string
  plan: string
}): Promise<ProvisionedService[]> {
  const TOKEN = process.env.AIVEN_TOKEN
  const PROJECT = process.env.AIVEN_PROJECT
  const results: ProvisionedService[] = []
  const timestamp = Date.now()

  for (let i = 0; i < params.services.length; i++) {
    const service = params.services[i]
    const serviceName = `aivibe-${service.type}-${timestamp}-${i}`.slice(0, 63)

    try {
      const response = await fetch(`${AIVEN_API}/project/${PROJECT}/service`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          service_name: serviceName,
          service_type: service.type,
          plan: params.plan
        })
      })

      if (response.ok) {
        const data = await response.json()
        const serviceUri = data.service?.service_uri ?? mockUri(service.type, serviceName)
        results.push({ type: service.type, label: service.label, serviceName, serviceUri, success: true })
      } else {
        const errText = await response.text()
        console.error(`Aiven API error ${response.status} for ${service.type}:`, errText)
        results.push({ type: service.type, label: service.label, serviceName, serviceUri: mockUri(service.type, serviceName), success: false })
      }
    } catch (err) {
      console.error(`Aiven API exception for ${service.type}:`, err)
      results.push({ type: service.type, label: service.label, serviceName, serviceUri: mockUri(service.type, serviceName), success: false })
    }
  }

  return results
}

function mockUri(type: string, name: string): string {
  const host = `${name}.aivencloud.com`
  switch (type) {
    case 'pg': return `postgresql://avnadmin:demo@${host}:5432/defaultdb?sslmode=require`
    case 'valkey': return `rediss://default:demo@${host}:6379`
    case 'kafka': return `kafka+ssl://${host}:9092`
    case 'opensearch': return `https://admin:demo@${host}:9243`
    default: return `${type}://${host}`
  }
}
