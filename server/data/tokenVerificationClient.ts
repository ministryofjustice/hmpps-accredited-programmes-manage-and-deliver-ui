import { AuthenticatedRequest, VerificationClient } from '@ministryofjustice/hmpps-auth-clients'

export default class TokenVerificationClient extends VerificationClient {
  async verifyToken(request: AuthenticatedRequest): Promise<boolean> {
    if (!this.config.enabled || request.verified) return true

    try {
      const response = await this.makeRestClientCall(request.user.token, async ({ superagent, token, agent }) => {
        if (!token) throw new Error('No user token provided for verification')

        return superagent
          .post(`${this.config.url}/token/verify`)
          .redirects(0)
          .agent(agent)
          .auth(token, { type: 'bearer' })
          .timeout(this.config.timeout)
      })

      if (response.body.active) {
        request.verified = true
        return true
      }
      return false
    } catch (error) {
      this.logger.error(`Token verification failed: ${error instanceof Error ? error.message : 'unknown error'}`)
      return false
    }
  }
}
