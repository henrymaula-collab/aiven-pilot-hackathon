import { provisionServices, ServiceConfig } from '@/lib/aivenApi'

export async function POST(req: Request) {
  const { services, cloud, plan } = await req.json()

  const results = await provisionServices({
    services: services as ServiceConfig[],
    cloud: cloud ?? 'google-europe-north1',
    plan: plan ?? 'hobbyist'
  })

  return Response.json({ services: results })
}
