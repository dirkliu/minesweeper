import type { FastifyInstance } from 'fastify'
import type { HistoryResponse, RecordResponse } from '../../shared/api-types'
import type { AppContext } from '../context'
import { requireUser } from '../session'
import { parseHistoryQuery, parseRecordBody } from '../validation'

export async function registerRecordRoutes(
  app: FastifyInstance,
  context: AppContext,
): Promise<void> {
  const { repos, now } = context

  app.post('/api/records', async (request, reply) => {
    const user = requireUser(request, context)
    const input = parseRecordBody(request.body)

    const result = repos.insertRecord({
      userId: user.id,
      clientGameId: input.clientGameId,
      difficulty: input.difficulty,
      seconds: input.seconds,
      config: input.config,
      completedAt: now().toISOString(),
    })

    const response: RecordResponse = {
      record: result.record,
      created: result.created,
    }
    return reply.code(result.created ? 201 : 200).send(response)
  })

  app.get('/api/me/history', async (request, reply) => {
    const user = requireUser(request, context)
    const query = parseHistoryQuery(request.query)
    const { items, total } = repos.listHistory(
      user.id,
      query.difficulty,
      query.limit,
      query.offset,
    )

    reply.header('Cache-Control', 'no-store')
    const response: HistoryResponse = {
      items,
      total,
      limit: query.limit,
      offset: query.offset,
    }
    return response
  })
}
