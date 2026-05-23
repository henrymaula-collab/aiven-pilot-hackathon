import { unzipSync } from 'fflate'

interface DetectedStack {
  framework: string | null
  language: string | null
  databases: string[]
  services: string[]
  schemaCount: number
  fileCount: number
}

interface ServiceRec {
  type: string
  label: string
  migration?: string
}

const DEMO_DETECTED: DetectedStack = {
  framework: 'Next.js 14',
  language: 'TypeScript',
  databases: ['Supabase (PostgreSQL)'],
  services: ['Redis'],
  schemaCount: 3,
  fileCount: 142,
}

const DEMO_RECS: ServiceRec[] = [
  { type: 'pg', label: 'PostgreSQL', migration: 'Migrating from Supabase' },
  { type: 'valkey', label: 'Valkey (Redis)', migration: 'Migrating from Redis' },
]

export async function POST(req: Request) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null

  if (!file) {
    return Response.json({ detected: DEMO_DETECTED, recommendations: DEMO_RECS })
  }

  const buffer = await file.arrayBuffer()
  const uint8 = new Uint8Array(buffer)

  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(uint8)
  } catch {
    return Response.json({ detected: DEMO_DETECTED, recommendations: DEMO_RECS })
  }

  const detected = detectStack(files)
  const recommendations = getRecommendations(detected)

  return Response.json({ detected, recommendations })
}

function detectStack(files: Record<string, Uint8Array>): DetectedStack {
  const fileNames = Object.keys(files)
  const decoder = new TextDecoder()
  const detected: DetectedStack = {
    framework: null,
    language: null,
    databases: [],
    services: [],
    schemaCount: 0,
    fileCount: fileNames.length,
  }

  const pkgKey = fileNames.find(
    f => (f.endsWith('/package.json') || f === 'package.json') && !f.includes('node_modules')
  )
  if (pkgKey) {
    try {
      const pkg = JSON.parse(decoder.decode(files[pkgKey]))
      const deps: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies }
      detected.language = 'TypeScript/JavaScript'

      if (deps.next) detected.framework = `Next.js ${deps.next.replace(/[\^~>=<]/, '').split('.')[0]}`
      else if (deps.nuxt) detected.framework = 'Nuxt.js'
      else if (deps.vue) detected.framework = 'Vue.js'
      else if (deps['@angular/core']) detected.framework = 'Angular'
      else if (deps.react) detected.framework = 'React'
      else if (deps.express) detected.framework = 'Express'
      else if (deps.fastify) detected.framework = 'Fastify'
      else if (deps.hono) detected.framework = 'Hono'

      if (deps['@supabase/supabase-js'] || deps['@supabase/auth-helpers-nextjs'] || deps['@supabase/ssr']) {
        detected.databases.push('Supabase (PostgreSQL)')
      }
      if (
        (deps.pg || deps.postgres || deps['@prisma/client'] || deps.prisma || deps['drizzle-orm']) &&
        !detected.databases.some(d => d.includes('Supabase'))
      ) {
        detected.databases.push('PostgreSQL')
      }
      if (deps.mongoose || deps.mongodb) detected.databases.push('MongoDB')
      if (deps.mysql2 || deps.mysql || deps['@planetscale/database']) detected.databases.push('MySQL')
      if (deps.redis || deps.ioredis || deps['@upstash/redis']) detected.services.push('Redis')
      if (deps['@elastic/elasticsearch'] || deps.elasticsearch) detected.services.push('Elasticsearch')
      if (deps['kafkajs'] || deps['kafka-node']) detected.services.push('Kafka')
    } catch {}
  }

  const reqKey = fileNames.find(f => f.endsWith('requirements.txt'))
  if (reqKey) {
    const content = decoder.decode(files[reqKey]).toLowerCase()
    detected.language = 'Python'
    if (!detected.framework) {
      if (content.includes('django')) detected.framework = 'Django'
      else if (content.includes('fastapi')) detected.framework = 'FastAPI'
      else if (content.includes('flask')) detected.framework = 'Flask'
    }
    if (content.includes('sqlalchemy') || content.includes('psycopg') || content.includes('django')) {
      if (!detected.databases.some(d => d.includes('PostgreSQL'))) detected.databases.push('PostgreSQL')
    }
    if (content.includes('pymongo')) detected.databases.push('MongoDB')
    if (content.includes('mysql')) detected.databases.push('MySQL')
    if (content.includes('redis')) detected.services.push('Redis')
    if (content.includes('elasticsearch')) detected.services.push('Elasticsearch')
  }

  const goModKey = fileNames.find(f => f.endsWith('go.mod'))
  if (goModKey) {
    const content = decoder.decode(files[goModKey])
    detected.language = 'Go'
    if (content.includes('gin-gonic') || content.includes('gin')) detected.framework = 'Gin'
    else if (content.includes('fiber')) detected.framework = 'Fiber'
    else if (content.includes('echo')) detected.framework = 'Echo'
    if (content.includes('postgres') || content.includes('pgx')) detected.databases.push('PostgreSQL')
    if (content.includes('mongo')) detected.databases.push('MongoDB')
    if (content.includes('redis')) detected.services.push('Redis')
  }

  const envKey = fileNames.find(f =>
    f.endsWith('.env.example') ||
    f.endsWith('.env.local.example') ||
    f === '.env' ||
    f.endsWith('/.env')
  )
  if (envKey) {
    const content = decoder.decode(files[envKey])
    if (/DATABASE_URL[^=]*=.*postgres/i.test(content) && !detected.databases.some(d => d.includes('PostgreSQL') || d.includes('Supabase'))) {
      detected.databases.push('PostgreSQL')
    }
    if (/SUPABASE/i.test(content) && !detected.databases.some(d => d.includes('Supabase'))) {
      detected.databases.push('Supabase (PostgreSQL)')
    }
    if (/REDIS_URL|REDIS_HOST|UPSTASH_REDIS/i.test(content) && !detected.services.includes('Redis')) {
      detected.services.push('Redis')
    }
    if (/MONGODB_URI|MONGO_URL/i.test(content) && !detected.databases.includes('MongoDB')) {
      detected.databases.push('MongoDB')
    }
  }

  const schemaFiles = fileNames.filter(f => f.endsWith('.sql') || f.endsWith('schema.prisma'))
  detected.schemaCount = schemaFiles.length
  if (schemaFiles.some(f => f.endsWith('schema.prisma')) && !detected.databases.some(d => d.includes('PostgreSQL') || d.includes('Supabase'))) {
    detected.databases.push('PostgreSQL')
  }

  if (detected.databases.length === 0) detected.databases.push('PostgreSQL')

  return detected
}

function getRecommendations(detected: DetectedStack): ServiceRec[] {
  const services: ServiceRec[] = []

  if (detected.databases.some(d => d.includes('Supabase'))) {
    services.push({ type: 'pg', label: 'PostgreSQL', migration: 'Migrating from Supabase' })
  } else if (detected.databases.some(d => d.includes('MySQL'))) {
    services.push({ type: 'pg', label: 'PostgreSQL', migration: 'Migrating from MySQL' })
  } else if (detected.databases.some(d => d.includes('MongoDB'))) {
    services.push({ type: 'pg', label: 'PostgreSQL', migration: 'Migrating from MongoDB' })
  } else {
    const migration = detected.databases.some(d => d.includes('PostgreSQL')) ? 'Migrating existing data' : undefined
    services.push({ type: 'pg', label: 'PostgreSQL', migration })
  }

  if (detected.services.some(s => s.includes('Redis'))) {
    services.push({ type: 'valkey', label: 'Valkey (Redis)', migration: 'Migrating from Redis' })
  }

  if (detected.services.some(s => s.includes('Elasticsearch'))) {
    services.push({ type: 'opensearch', label: 'OpenSearch', migration: 'Migrating from Elasticsearch' })
  }

  if (detected.services.some(s => s.includes('Kafka'))) {
    services.push({ type: 'kafka', label: 'Apache Kafka', migration: 'Migrating from Kafka' })
  }

  return services
}
