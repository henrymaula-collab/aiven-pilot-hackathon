const AIVEN_API = 'https://api.aiven.io/v1'

function parseSourceUrl(url: string, serviceType: string): Record<string, unknown> | null {
  try {
    const normalized = url
      .replace(/^postgresql:\/\//, 'postgres://')
      .replace(/^rediss:\/\//, 'redis://')
      .trim()

    const parsed = new URL(normalized)

    if (serviceType === 'pg') {
      return {
        host: parsed.hostname,
        port: parseInt(parsed.port) || 5432,
        username: decodeURIComponent(parsed.username) || 'postgres',
        password: decodeURIComponent(parsed.password),
        dbname: parsed.pathname.replace(/^\//, '') || 'postgres',
        ssl: true,
        method: 'dump',
        ignore_dbs: 'template0,template1',
      }
    }

    if (serviceType === 'valkey') {
      const params: Record<string, unknown> = {
        host: parsed.hostname,
        port: parseInt(parsed.port) || 6379,
      }
      if (parsed.password) params.password = decodeURIComponent(parsed.password)
      return params
    }

    if (serviceType === 'mysql') {
      return {
        host: parsed.hostname,
        port: parseInt(parsed.port) || 3306,
        username: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
        dbname: parsed.pathname.replace(/^\//, ''),
        ssl: true,
        method: 'dump',
      }
    }

    return null
  } catch {
    return null
  }
}

export async function POST(req: Request) {
  const { serviceName, serviceType, sourceUrl } = await req.json()

  const TOKEN = process.env.AIVEN_TOKEN
  const PROJECT = process.env.AIVEN_PROJECT

  if (!TOKEN || !PROJECT) {
    return Response.json({ success: false, error: 'Server configuration missing' }, { status: 500 })
  }

  const migrationConfig = parseSourceUrl(sourceUrl, serviceType)
  if (!migrationConfig) {
    return Response.json({ success: false, error: 'Could not parse connection string — check the format' }, { status: 400 })
  }

  // External DB migration: update the service user_config with migration settings
  const res = await fetch(`${AIVEN_API}/project/${PROJECT}/service/${serviceName}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_config: {
        migration: migrationConfig,
      },
    }),
  })

  const data = await res.json()

  if (res.ok) {
    return Response.json({ success: true })
  }

  const errMsg = data?.message || data?.errors?.[0]?.message || 'Migration could not be started'
  return Response.json({ success: false, error: errMsg })
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const serviceName = searchParams.get('service')

  const TOKEN = process.env.AIVEN_TOKEN
  const PROJECT = process.env.AIVEN_PROJECT

  if (!serviceName) return Response.json({ error: 'Missing service param' }, { status: 400 })

  const res = await fetch(`${AIVEN_API}/project/${PROJECT}/service/${serviceName}`, {
    headers: { 'Authorization': `Bearer ${TOKEN}` },
  })

  const data = await res.json()
  // Return migration status from service state
  return Response.json({
    status: data?.service?.state,
    migration: data?.service?.user_config?.migration ?? null,
  })
}
