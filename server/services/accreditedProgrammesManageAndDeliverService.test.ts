import nock from 'nock'
import { AgentConfig } from '../config'
import RestClient from '../data/restClient'
import AccreditedProgrammesManageAndDeliverService from './accreditedProgrammesManageAndDeliverService'

describe('updateSessionFacilitators', () => {
  beforeAll(() => {
    if (!nock.isActive()) nock.activate()
  })

  afterAll(() => {
    nock.restore()
  })

  it('accepts a 204 response without a body', async () => {
    const restClient = new RestClient(
      'test API',
      {
        url: 'http://localhost:8080',
        timeout: { response: 1000, deadline: 1000 },
        agent: new AgentConfig(1000),
      },
      'token',
    )
    const service = new AccreditedProgrammesManageAndDeliverService(jest.fn())
    jest.spyOn(service, 'createRestClientFromUsername').mockResolvedValue(restClient)
    const facilitators = [
      {
        facilitatorName: { forename: 'Alex', surname: 'Smith' },
        facilitatorCode: 'F001',
        teamName: 'Team A',
        teamCode: 'TA01',
      },
    ]
    const api = nock('http://localhost:8080').put('/session/session-1/session-facilitators', facilitators).reply(204)

    try {
      await expect(service.updateSessionFacilitators('user1', 'session-1', facilitators)).resolves.toBeUndefined()
      expect(api.isDone()).toBe(true)
    } finally {
      restClient.agent.destroy()
      nock.cleanAll()
    }
  })
})
