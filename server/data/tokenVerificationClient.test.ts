import { AuthenticatedRequest } from '@ministryofjustice/hmpps-auth-clients'
import nock from 'nock'
import { AgentConfig } from '../config'
import TokenVerificationClient from './tokenVerificationClient'

describe('TokenVerificationClient', () => {
  const config = {
    url: 'http://token-verification.example',
    enabled: true,
    timeout: { response: 1000, deadline: 1000 },
    agent: new AgentConfig(1000),
  }
  const request = () =>
    ({
      user: { username: 'test-user', token: 'test-token', authSource: 'delius' },
    }) as AuthenticatedRequest
  let client: TokenVerificationClient

  beforeAll(() => {
    if (!nock.isActive()) nock.activate()
    nock.disableNetConnect()
  })

  beforeEach(() => {
    client = new TokenVerificationClient(config, console)
  })

  afterEach(() => {
    nock.cleanAll()
    jest.restoreAllMocks()
  })

  afterAll(() => {
    nock.enableNetConnect()
    nock.restore()
  })

  it('verifies a token and marks the request as verified', async () => {
    const verification = nock(config.url, { reqheaders: { authorization: 'Bearer test-token' } })
      .post('/token/verify')
      .reply(200, { active: true })
    const req = request()

    await expect(client.verifyToken(req)).resolves.toBe(true)
    expect(req.verified).toBe(true)
    expect(verification.isDone()).toBe(true)
  })

  it('rejects inactive tokens', async () => {
    nock(config.url).post('/token/verify').reply(200, { active: false })
    const req = request()

    await expect(client.verifyToken(req)).resolves.toBe(false)
    expect(req.verified).toBeUndefined()
  })

  it('fails closed and logs when verification fails', async () => {
    const logError = jest.spyOn(console, 'error').mockImplementation()
    nock(config.url).post('/token/verify').reply(500)

    await expect(client.verifyToken(request())).resolves.toBe(false)
    expect(logError).toHaveBeenCalled()
  })

  it('does not make a request when verification is disabled or already complete', async () => {
    const verification = nock(config.url).post('/token/verify').reply(200, { active: true })
    const disabledClient = new TokenVerificationClient({ ...config, enabled: false }, console)
    const req = request()
    req.verified = true

    await expect(disabledClient.verifyToken(request())).resolves.toBe(true)
    await expect(client.verifyToken(req)).resolves.toBe(true)
    expect(verification.isDone()).toBe(false)
  })

  it.each([302, 305])('does not follow a %i redirect with the bearer token', async status => {
    jest.spyOn(console, 'error').mockImplementation()
    const getTarget = nock('http://other.example').get('/collect').reply(200, { active: true })
    const postTarget = nock('http://other.example').post('/collect').reply(200, { active: true })
    const verification = nock(config.url)
      .post('/token/verify')
      .reply(status, '', { location: 'http://other.example/collect' })
    const req = request()

    await expect(client.verifyToken(req)).resolves.toBe(false)
    expect(req.verified).toBeUndefined()
    expect(verification.isDone()).toBe(true)
    expect(getTarget.isDone()).toBe(false)
    expect(postTarget.isDone()).toBe(false)
  })
})
