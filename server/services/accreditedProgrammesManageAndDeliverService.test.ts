import nock from 'nock'
import { AgentConfig } from '../config'
import RestClient from '../data/restClient'
import AccreditedProgrammesManageAndDeliverService from './accreditedProgrammesManageAndDeliverService'

describe('AccreditedProgrammesManageAndDeliverService', () => {
  beforeAll(() => {
    if (!nock.isActive()) nock.activate()
  })

  describe('group allocation pagination', () => {
    it.each([
      ['getGroupAllocatedMembers', 'ALLOCATED'],
      ['getGroupWaitlistMembers', 'WAITLIST'],
    ] as const)('sends each requested sort field to the %s API', async (method, tab) => {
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
      const sort = ['personSurname,asc', 'personForename,asc', 'referralId,asc']
      const api = nock('http://localhost:8080')
        .get(`/bff/group/group-123/${tab}`)
        .query({ page: '1', size: '20', sort })
        .reply(200, {})

      try {
        await service[method]('user1', 'group-123', { page: 1, size: 20, sort }, {})
        expect(api.isDone()).toBe(true)
      } finally {
        restClient.agent.destroy()
        nock.cleanAll()
      }
    })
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
