import type { FastifyInstance } from 'fastify'
import type { LeaderboardResponse } from '../../shared/api-types'
import type { AppContext } from '../context'
import { parseLeaderboardQuery } from '../validation'

export async function registerLeaderboardRoutes(
  app: FastifyInstance,
  context: AppContext,
): Promise<void> {
  const { repos } = context

  app.get('/api/leaderboard', async (request, reply) => {
    const query = parseLeaderboardQuery(request.query)
    const items = repos.listLeaderboard(query.difficulty, 20)
    reply.header('Cache-Control', 'no-store')

    const response: LeaderboardResponse = {
      difficulty: query.difficulty,
      items,
    }
    return response
  })
}
