import { fakerEN_GB as faker } from '@faker-js/faker'
import { randomUUID } from 'crypto'
import { Express } from 'express'
import { SessionData } from 'express-session'
import request from 'supertest'
import { ReferralDetails } from '@manage-and-deliver-api'
import AccreditedProgrammesManageAndDeliverService from '../../services/accreditedProgrammesManageAndDeliverService'
import TestUtils from '../../testutils/testUtils'
import referralDetailsFactory from '../../testutils/factories/referralDetailsFactory'
import statusHistoryFactory from '../../testutils/factories/statusHistoryFactory'

import sendAuditEvent from '../../services/auditService'

jest.mock('../../services/accreditedProgrammesManageAndDeliverService')
jest.mock('../../data/hmppsAuthClient')
jest.mock('../../services/auditService')

const hmppsAuthClientBuilder = jest.fn()
const accreditedProgrammesManageAndDeliverService = new AccreditedProgrammesManageAndDeliverService(
  hmppsAuthClientBuilder,
) as jest.Mocked<AccreditedProgrammesManageAndDeliverService>

let app: Express

const referralDetails: ReferralDetails = referralDetailsFactory.build()

afterEach(() => {
  jest.resetAllMocks()
})
beforeEach(() => {
  const sessionData: Partial<SessionData> = {
    groupManagementData: {
      groupCode: 'ABC123',
    },
    originPage: '/group/123/waitlist?nameOrCRN=&cohort=General+Offence&sex=&pdu=Liverpool',
  }
  app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
  accreditedProgrammesManageAndDeliverService.addToGroup.mockResolvedValue({ message: 'Successfully added to group' })
  accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)
  accreditedProgrammesManageAndDeliverService.getStatusHistoryByCrn.mockResolvedValue([
    {
      id: referralDetails.id,
      personName: 'Alex River',
      crn: referralDetails.crn,
      createdAt: new Date().toISOString(),
      statusHistory: [statusHistoryFactory.awaitingAllocation().build()],
    },
  ])
})

describe('add to group', () => {
  describe(`GET /add-to-group/:groupId/:referralId`, () => {
    it('loads the initial page to add someone to a group', async () => {
      return request(app)
        .get(`/add-to-group/${randomUUID()}/${randomUUID()}`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`Add Alex River to this group?`)
        })
    })
  })

  describe(`POST /add-to-group/:groupId/:referralId`, () => {
    it('posts to the add to group page and redirects successfully to the more details page if Yes is selected and there is no On programme status transitioned in the last 13 weeks', async () => {
      const groupId = '123'
      const referralId = '123'
      accreditedProgrammesManageAndDeliverService.getStatusHistoryByCrn.mockResolvedValue([
        {
          id: referralDetails.id,
          personName: 'Alex River',
          crn: referralDetails.crn,
          createdAt: new Date().toISOString(),
          statusHistory: [statusHistoryFactory.awaitingAllocation().build()],
        },
      ])
      return request(app)
        .post(`/add-to-group/${groupId}/${referralId}`)
        .type('form')
        .send({
          'add-to-group': 'Yes',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(`Redirecting to /${groupId}/${referralId}/scheduled-status-details`)
        })
    })

    it('redirects to the On programme status change confirmation page if Yes is selected and On programme was changed to another status in the last 13 weeks', async () => {
      const groupId = '123'
      const referralId = '123'
      const tenWeeksAgo = new Date(Date.now() - 10 * 7 * 24 * 60 * 60 * 1000).toISOString()
      const nineWeeksAgo = new Date(Date.now() - 9 * 7 * 24 * 60 * 60 * 1000).toISOString()
      accreditedProgrammesManageAndDeliverService.getStatusHistoryByCrn.mockResolvedValue([
        {
          id: referralDetails.id,
          personName: 'Alex River',
          crn: referralDetails.crn,
          createdAt: new Date().toISOString(),
          statusHistory: [
            statusHistoryFactory.build({ referralStatusDescriptionName: 'On programme', updatedAt: tenWeeksAgo }),
            statusHistoryFactory.awaitingAllocation().build({ updatedAt: nineWeeksAgo }),
          ],
        },
      ])
      return request(app)
        .post(`/add-to-group/${groupId}/${referralId}`)
        .type('form')
        .send({
          'add-to-group': 'Yes',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /referral/${referralId}/group/${groupId}/attendance/update-status-on-programme?previouslyOnProgramme=true`,
          )
        })
        .then(() => {
          expect(accreditedProgrammesManageAndDeliverService.getStatusHistoryByCrn).toHaveBeenCalledWith(
            'user1',
            referralDetails.crn,
          )
        })
    })

    it('redirects to scheduled status details if On programme was changed more than 13 weeks ago', async () => {
      const groupId = '123'
      const referralId = '123'
      const fourteenWeeksAgo = new Date(Date.now() - 14 * 7 * 24 * 60 * 60 * 1000).toISOString()
      const thirteenWeeksAndOneDayAgo = new Date(Date.now() - 92 * 24 * 60 * 60 * 1000).toISOString()
      accreditedProgrammesManageAndDeliverService.getStatusHistoryByCrn.mockResolvedValue([
        {
          id: referralDetails.id,
          personName: 'Alex River',
          crn: referralDetails.crn,
          createdAt: new Date().toISOString(),
          statusHistory: [
            statusHistoryFactory.build({ referralStatusDescriptionName: 'On programme', updatedAt: fourteenWeeksAgo }),
            statusHistoryFactory.awaitingAllocation().build({ updatedAt: thirteenWeeksAndOneDayAgo }),
          ],
        },
      ])

      return request(app)
        .post(`/add-to-group/${groupId}/${referralId}`)
        .type('form')
        .send({
          'add-to-group': 'Yes',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(`Redirecting to /${groupId}/${referralId}/scheduled-status-details`)
        })
    })

    it('posts to the add to group page and redirects successfully to the waitlist page with previous filters if No is selected', async () => {
      const groupId = '123'
      const referralId = '123'

      return request(app)
        .post(`/add-to-group/${groupId}/${referralId}`)
        .type('form')
        .send({
          'add-to-group': 'No',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /group/${groupId}/waitlist?nameOrCRN=&cohort=General+Offence&sex=&pdu=Liverpool`,
          )
        })
    })

    it('returns with errors if validation fails', async () => {
      const groupId = '123'
      const referralId = '123'

      return request(app)
        .post(`/add-to-group/${groupId}/${referralId}`)
        .type('form')
        .send({})
        .expect(400)
        .expect(res => {
          expect(res.text).toContain(`Select whether you want to add the person to the group or not`)
        })
    })
  })

  describe(`GET /:groupId/:referralId/scheduled-status-details`, () => {
    it('loads the initial page to add someone to a group', async () => {
      return request(app)
        .get(`/${randomUUID()}/${randomUUID()}/scheduled-status-details`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`referral status will change to Scheduled`)
        })
    })
  })

  describe(`POST /:groupId/:referralId/scheduled-status-details`, () => {
    it('redirects to the allocated page on successful submit with the API message', async () => {
      const groupId = '123'
      const referralId = '123'

      return request(app)
        .post(`/${groupId}/${referralId}/scheduled-status-details`)
        .type('form')
        .send({
          'additional-details': 'Some details',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /group/${groupId}/allocations?message=Successfully%20added%20to%20group`,
          )
        })
        .then(() => {
          expect(sendAuditEvent).toHaveBeenCalledWith(
            'EDIT_ASSIGN_REFERRAL_TO_GROUP',
            'user1',
            referralDetails.crn,
            'CRN',
            expect.objectContaining({ referralId, groupId, additionalDetails: 'Some details' }),
          )
        })
    })
    it('returns with errors if validation fails', async () => {
      const groupId = '123'
      const referralId = '123'

      return request(app)
        .post(`/${groupId}/${referralId}/scheduled-status-details`)
        .type('form')
        .send({
          'additional-details': faker.string.alpha({ length: 501 }),
        })
        .expect(400)
        .expect(res => {
          expect(res.text).toContain(`Details must be 500 characters or fewer`)
        })
    })
  })
})
