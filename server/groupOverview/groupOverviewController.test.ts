import { Express } from 'express'
import request from 'supertest'
import { appWithAllRoutes } from '../routes/testutils/appSetup'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import ProgrammeGroupOverviewFactory from '../testutils/factories/programmeGroupAllocationsFactory'
import sendAuditEvent from '../services/auditService'

jest.mock('../services/accreditedProgrammesManageAndDeliverService')
jest.mock('../data/hmppsAuthClient')
jest.mock('../services/auditService')

const hmppsAuthClientBuilder = jest.fn()
const accreditedProgrammesManageAndDeliverService = new AccreditedProgrammesManageAndDeliverService(
  hmppsAuthClientBuilder,
) as jest.Mocked<AccreditedProgrammesManageAndDeliverService>

let app: Express

afterEach(() => {
  jest.resetAllMocks()
})
beforeEach(() => {
  app = appWithAllRoutes({
    services: {
      accreditedProgrammesManageAndDeliverService,
    },
  })
})

describe('groupOverview', () => {
  it.each([
    ['allocations', 'getGroupAllocatedMembers'],
    ['waitlist', 'getGroupWaitlistMembers'],
  ] as const)('requests surname and forename ordering on later %s pages', async (tab, serviceMethod) => {
    accreditedProgrammesManageAndDeliverService[serviceMethod].mockResolvedValue(ProgrammeGroupOverviewFactory.build())

    await request(app).get(`/group/1234/${tab}?page=2`).expect(200)

    expect(accreditedProgrammesManageAndDeliverService[serviceMethod]).toHaveBeenCalledWith(
      'user1',
      '1234',
      { page: 1, size: 20, sort: ['personSurname,asc', 'personForename,asc', 'referralId,asc'] },
      {},
    )
  })

  describe(`GET /group/:groupId/waitlist`, () => {
    it('loads the initial page to view the waitlist', async () => {
      const programmeGroupOverview = ProgrammeGroupOverviewFactory.build()
      accreditedProgrammesManageAndDeliverService.getGroupWaitlistMembers.mockResolvedValue(programmeGroupOverview)
      return request(app)
        .get(`/group/1234/waitlist`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`Allocations and waitlist`)
        })
        .then(() => {
          expect(sendAuditEvent).toHaveBeenCalledWith('SEARCH_GROUP_WAITLIST', 'user1', undefined, 'NOT_APPLICABLE', {
            groupId: '1234',
            filter: {},
          })
        })
    })

    it('requests 20 records per page', async () => {
      const programmeGroupOverview = ProgrammeGroupOverviewFactory.build()
      accreditedProgrammesManageAndDeliverService.getGroupWaitlistMembers.mockResolvedValue(programmeGroupOverview)
      return request(app)
        .get(`/group/1234/waitlist`)
        .expect(200)
        .then(() => {
          expect(accreditedProgrammesManageAndDeliverService.getGroupWaitlistMembers).toHaveBeenCalledWith(
            'user1',
            '1234',
            { page: 0, size: 20, sort: ['personSurname,asc', 'personForename,asc', 'referralId,asc'] },
            {},
          )
        })
    })
  })

  describe(`GET /group/:groupId/allocations`, () => {
    it('loads the initial page to view the allocated list', async () => {
      const programmeGroupOverview = ProgrammeGroupOverviewFactory.build()
      accreditedProgrammesManageAndDeliverService.getGroupAllocatedMembers.mockResolvedValue(programmeGroupOverview)
      return request(app)
        .get(`/group/1234/allocations`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`Allocations and waitlist`)
        })
        .then(() => {
          expect(sendAuditEvent).toHaveBeenCalledWith('SEARCH_GROUP_ALLOCATED', 'user1', undefined, 'NOT_APPLICABLE', {
            groupId: '1234',
            filter: {},
          })
        })
    })

    it('requests 20 records per page', async () => {
      const programmeGroupOverview = ProgrammeGroupOverviewFactory.build()
      accreditedProgrammesManageAndDeliverService.getGroupAllocatedMembers.mockResolvedValue(programmeGroupOverview)
      return request(app)
        .get(`/group/1234/allocations`)
        .expect(200)
        .then(() => {
          expect(accreditedProgrammesManageAndDeliverService.getGroupAllocatedMembers).toHaveBeenCalledWith(
            'user1',
            '1234',
            { page: 0, size: 20, sort: ['personSurname,asc', 'personForename,asc', 'referralId,asc'] },
            {},
          )
        })
    })
  })

  describe('GET /group/:groupId/schedule-overview', () => {
    it('renders success message when message query param is provided', async () => {
      accreditedProgrammesManageAndDeliverService.getGroupScheduleOverview.mockResolvedValue({
        code: 'ABC123',
        preGroupOneToOneStartDate: 'Saturday 31 January 2026',
        gettingStartedModuleStartDate: 'Monday 23 February 2026',
        endDate: 'Monday 14 September 2026',
        sessions: [],
      })

      return request(app)
        .get('/group/1234/schedule-overview?message=Group%20created%20successfully')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Group created successfully')
        })
    })

    it('does not render success message when message query param is absent', async () => {
      accreditedProgrammesManageAndDeliverService.getGroupScheduleOverview.mockResolvedValue({
        code: 'ABC123',
        preGroupOneToOneStartDate: 'Saturday 31 January 2026',
        gettingStartedModuleStartDate: 'Monday 23 February 2026',
        endDate: 'Monday 14 September 2026',
        sessions: [],
      })

      return request(app)
        .get('/group/1234/schedule-overview')
        .expect(200)
        .expect(res => {
          expect(res.text).not.toContain('Group created successfully')
        })
    })
  })
})
