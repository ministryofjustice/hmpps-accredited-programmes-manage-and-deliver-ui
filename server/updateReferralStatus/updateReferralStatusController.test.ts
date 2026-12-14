import { fakerEN_GB as faker } from '@faker-js/faker'
import { ReferralDetails } from '@manage-and-deliver-api'
import { randomUUID } from 'crypto'
import { Express } from 'express'
import { SessionData } from 'express-session'
import request from 'supertest'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import sendAuditEvent from '../services/auditService'
import referralDetailsFactory from '../testutils/factories/referralDetailsFactory'
import referralStatusFormDataFactory from '../testutils/factories/referralStatusFormDataFactory'
import statusHistoryFactory from '../testutils/factories/statusHistoryFactory'
import TestUtils from '../testutils/testUtils'
import { formatPersonName } from '../utils/utils'

jest.mock('../services/accreditedProgrammesManageAndDeliverService')
jest.mock('../data/hmppsAuthClient')
jest.mock('../services/auditService')

const hmppsAuthClientBuilder = jest.fn()
const accreditedProgrammesManageAndDeliverService = new AccreditedProgrammesManageAndDeliverService(
  hmppsAuthClientBuilder,
) as jest.Mocked<AccreditedProgrammesManageAndDeliverService>

let app: Express

const referralDetails: ReferralDetails = referralDetailsFactory.build()
const statusDetails = referralStatusFormDataFactory.build()
const statusHistory = statusHistoryFactory.build()

afterEach(() => {
  jest.resetAllMocks()
})
beforeEach(() => {
  const sessionData: Partial<SessionData> = {
    originPage: '/referral-details/1/personal-details',
  }
  app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
  accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)
  accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue(statusDetails)
  accreditedProgrammesManageAndDeliverService.updateStatus.mockResolvedValue({
    referralStatusHistory: statusHistory,
    message: "Jennifer Wilson's referral status is now Awaiting allocation. They have been removed from group BCCDD1",
  })
})
describe('Update Referral Status Controller', () => {
  describe('update-status', () => {
    describe(`GET /referral/:referralDetails.id/update-status`, () => {
      it('loads the update status page', async () => {
        return request(app)
          .get(`/referral/${randomUUID()}/update-status`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(referralDetails.crn)
            expect(res.text).toContain(formatPersonName(referralDetails.personName))
            expect(res.text).toContain(statusDetails.currentStatus.title)
            expect(res.text).toContain(`Update ${formatPersonName(referralDetails.personName)}'s referral status`)
          })
      })

      it('calls the service with correct parameters', async () => {
        await request(app).get(`/referral/${referralDetails.id}/update-status`).expect(200)
        expect(accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails).toHaveBeenCalledWith(
          referralDetails.id,
          'user1',
        )
      })

      it('handles service errors gracefully', async () => {
        accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockRejectedValue(
          new Error('Service unavailable'),
        )
        return request(app).get(`/referral/${referralDetails.id}/update-status`).expect(500)
      })

      it('uses referral-specific origin page for back and cancel links when multiple referral tabs are open', async () => {
        const appWithReferralOriginMap = TestUtils.createTestAppWithSession(
          {
            originPage: '/referral-details/another-referral/personal-details',
            referralOriginPages: {
              [referralDetails.id]: `/referral/${referralDetails.id}/programme-needs-identifier`,
            },
          },
          { accreditedProgrammesManageAndDeliverService },
        )

        return request(appWithReferralOriginMap)
          .get(`/referral/${referralDetails.id}/update-status`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(`href="/referral/${referralDetails.id}/programme-needs-identifier"`)
          })
      })
    })

    describe(`POST /referral/:referralDetails.id/update-status`, () => {
      it('posts to the update status endpoint and redirects successfully to the correct page', async () => {
        const validId = statusDetails.availableStatuses[0].id
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status`)
          .type('form')
          .send({
            'updated-status': validId,
            'more-details': 'some details',
          })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(
              `Redirecting to /referral/1/status-history?message=Jennifer%20Wilson's%20referral%20status%20is%20now%20Awaiting%20allocation.%20They%20have%20been%20removed%20from%20group%20BCCDD1`,
            )
          })
          .then(() => {
            expect(sendAuditEvent).toHaveBeenCalledWith('EDIT_REFERRAL_STATUS', 'user1', referralDetails.crn, 'CRN', {
              referralId: referralDetails.id,
              updatedStatusId: validId,
            })
          })
      })
      it('handles form errors correctly and displays the appropriate error message', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status`)
          .type('form')
          .send({
            'updated-status': undefined,
            'more-details': 'some details',
          })
          .expect(400)
          .expect(res => {
            expect(res.text).toContain(`Select the referral status you want to move the person to`)
          })
      })

      it('does not alter tab B links when tab A status is submitted', async () => {
        const referralIdA = randomUUID()
        const referralIdB = randomUUID()
        const validId = statusDetails.availableStatuses[0].id
        const originPageA = `/referral/${referralIdA}/availability-and-motivation/availability`
        const originPageB = `/referral/${referralIdB}/availability-and-motivation/location`

        const appWithReferralOriginMap = TestUtils.createTestAppWithSession(
          {
            originPage: '/referral-details/unrelated-referral/personal-details',
            referralOriginPages: {
              [referralIdA]: originPageA,
              [referralIdB]: originPageB,
            },
          },
          { accreditedProgrammesManageAndDeliverService },
        )

        const agent = request.agent(appWithReferralOriginMap)

        await agent
          .post(`/referral/${referralIdA}/update-status`)
          .type('form')
          .send({
            'updated-status': validId,
            'more-details': 'some details',
          })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(`Redirecting to /referral/${referralIdA}/status-history?message=`)
          })

        await agent
          .get(`/referral/${referralIdB}/update-status`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(`href="${originPageB}"`)
          })

        expect(accreditedProgrammesManageAndDeliverService.updateStatus).toHaveBeenCalledTimes(1)
        expect(accreditedProgrammesManageAndDeliverService.updateStatus).toHaveBeenCalledWith('user1', referralIdA, {
          referralStatusDescriptionId: validId,
          additionalDetails: 'some details',
        })
      })
    })
  })
  describe('update-status-interim', () => {
    beforeEach(() => {
      accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
        ...statusDetails,
        suggestedStatus: {
          name: 'On programme',
          statusDescriptionId: randomUUID(),
        },
        currentGroupDetails: {
          currentlyAllocatedGroupCode: 'Building Choices 1',
          currentlyAllocatedGroupId: randomUUID(),
          attendanceHistories: [],
        },
      })
    })

    it('sends Scheduled referrals that have started to the pre-group attendance information page', async () => {
      accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
        ...statusDetails,
        currentStatus: { ...statusDetails.currentStatus, title: 'Scheduled' },
      })

      await request(app)
        .post(`/referral/${referralDetails.id}/update-status-scheduled`)
        .type('form')
        .send({ 'started-or-completed': 'true' })
        .expect(302)
        .expect('Location', `/referral/${referralDetails.id}/update-status-pre-group-attendance`)

      expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
    })

    it('shows the pre-group attendance requirement and links to the allocated group sessions and attendance page', async () => {
      const groupId = randomUUID()
      accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue({
        ...referralDetails,
        currentlyAllocatedGroupCode: 'Building Choices 1',
      })
      accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
        ...statusDetails,
        currentStatus: { ...statusDetails.currentStatus, title: 'Scheduled' },
        currentGroupDetails: {
          currentlyAllocatedGroupCode: 'Building Choices 1',
          currentlyAllocatedGroupId: groupId,
          attendanceHistories: [],
        },
      })

      await request(app)
        .get(`/referral/${referralDetails.id}/update-status-pre-group-attendance`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(
            `${formatPersonName(referralDetails.personName)} must attend their pre-group one-to-one to be On programme`,
          )
          expect(res.text).toContain(
            'Go to group Building Choices 1 to schedule a pre-group one-to-one or record attendance.',
          )
          expect(res.text).toContain(`href="/group/${groupId}/sessions-and-attendance"`)
          expect(res.text).toContain('Go to group')
        })

      expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
    })

    it('returns an error when the referral has no allocated group', async () => {
      accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
        ...statusDetails,
        currentStatus: { ...statusDetails.currentStatus, title: 'Scheduled' },
        currentGroupDetails: null,
      })

      await request(app).get(`/referral/${referralDetails.id}/update-status-pre-group-attendance`).expect(500)
      expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
    })

    it('cancels the journey to the status history page it was opened from without saving', async () => {
      const originPage = `/referral/${referralDetails.id}/status-history`
      accreditedProgrammesManageAndDeliverService.getStatusHistory.mockResolvedValue([statusHistory])
      accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
        ...statusDetails,
        currentStatus: { ...statusDetails.currentStatus, title: 'Scheduled' },
        currentGroupDetails: {
          currentlyAllocatedGroupCode: 'Building Choices 1',
          currentlyAllocatedGroupId: randomUUID(),
          attendanceHistories: [],
        },
      })

      const agent = request.agent(app)
      await agent.get(originPage).expect(200)
      await agent
        .post(`/referral/${referralDetails.id}/update-status-scheduled`)
        .type('form')
        .send({ 'started-or-completed': 'true' })
        .expect(302)

      await agent
        .get(`/referral/${referralDetails.id}/update-status-pre-group-attendance`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`href="${originPage}">Cancel</a>`)
          expect(res.text).toContain(
            `href="/referral/${referralDetails.id}/update-status-scheduled?startedOrCompleted=true"`,
          )
        })
      await agent.get(originPage).expect(200)
      expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
    })

    it('cancels to the referral-specific origin rather than another referral’s origin', async () => {
      const originPage = `/referral/${referralDetails.id}/programme-needs-identifier`
      const appWithReferralOriginMap = TestUtils.createTestAppWithSession(
        {
          originPage: '/referral/another-referral/status-history',
          referralOriginPages: { [referralDetails.id]: originPage },
        },
        { accreditedProgrammesManageAndDeliverService },
      )

      await request(appWithReferralOriginMap)
        .get(`/referral/${referralDetails.id}/update-status-pre-group-attendance`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`href="${originPage}">Cancel</a>`)
        })
      expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
    })

    it('cancels to personal details if no referral origin is recorded', async () => {
      await request(app)
        .get(`/referral/${referralDetails.id}/update-status-pre-group-attendance`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`href="/referral-details/${referralDetails.id}/personal-details">Cancel</a>`)
        })
      expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
    })

    describe(`GET /referral/:referralDetails.id/update-status-interim`, () => {
      it('loads the update status interim page', async () => {
        return request(app)
          .get(`/referral/${referralDetails.id}/update-status-scheduled`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(referralDetails.crn)
            expect(res.text).toContain(formatPersonName(referralDetails.personName))
          })
      })
    })
    describe(`POST /referral/:referralDetails.id/update-status-scheduled (or on-programme)`, () => {
      it('redirects to update-status-details if hasStartedOrCompleted is true', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-scheduled`)
          .type('form')
          .send({ 'started-or-completed': 'true' })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(`/referral/${referralDetails.id}/update-status-details`)
          })
      })
      it('redirects to update-status if hasStartedOrCompleted is false', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-on-programme`)
          .type('form')
          .send({ 'started-or-completed': 'false' })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(`/referral/${referralDetails.id}/update-status`)
          })
      })

      it('returns 400 and displays error if radio buttons are not selected', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-on-programme`)
          .type('form')
          .send({})
          .expect(400)
          .expect(res => {
            expect(res.text).toContain('Select whether the person has completed the programme or not')
          })
      })
    })
  })

  describe('update-status-fixed', () => {
    describe(`GET /referral/:referralDetails.id/update-status-details`, () => {
      beforeEach(() => {
        accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
          ...statusDetails,
          suggestedStatus: {
            name: 'On programme',
            statusDescriptionId: randomUUID(),
          },
          currentGroupDetails: {
            currentlyAllocatedGroupCode: 'Building Choices 1',
            currentlyAllocatedGroupId: randomUUID(),
            attendanceHistories: [],
          },
        })
      })
      it('loads the update status fixed page for Scheduled', async () => {
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue({
          ...referralDetails,
          currentStatusDescription: 'Scheduled',
        })
        return request(app)
          .get(`/referral/${referralDetails.id}/update-status-scheduled`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(referralDetails.crn)
            expect(res.text).toContain(formatPersonName(referralDetails.personName))
          })
      })

      it('loads the update status fixed page for On programme', async () => {
        accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
          ...statusDetails,
          suggestedStatus: {
            ...statusDetails.suggestedStatus,
            name: 'Programme complete',
          },
        })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue({
          ...referralDetails,
          currentStatusDescription: 'On programme',
        })
        return request(app)
          .get(`/referral/${referralDetails.id}/update-status-details`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(referralDetails.crn)
            expect(res.text).toContain(formatPersonName(referralDetails.personName))
          })
      })

      it('renders the suggested status id as a hidden form field', async () => {
        const suggestedId = randomUUID()
        accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
          ...statusDetails,
          suggestedStatus: { name: 'On programme', statusDescriptionId: suggestedId },
        })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue({
          ...referralDetails,
          currentStatusDescription: 'Scheduled',
        })
        return request(app)
          .get(`/referral/${referralDetails.id}/update-status-details`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(
              `<input type="hidden" name="referral-status-description-id" value="${suggestedId}">`,
            )
          })
      })
    })

    describe(`POST /referral/:referralDetails.id/update-status-details`, () => {
      const suggestedId = 'b3a4c1f0-1111-2222-3333-444455556666'

      beforeEach(() => {
        accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
          ...statusDetails,
          suggestedStatus: {
            name: 'On programme',
            statusDescriptionId: suggestedId,
          },
          currentGroupDetails: {
            currentlyAllocatedGroupCode: 'Building Choices 1',
            currentlyAllocatedGroupId: randomUUID(),
            attendanceHistories: [],
          },
        })
      })

      it('updates status using the submitted hidden status id and redirects', async () => {
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue({
          ...referralDetails,
          currentStatusDescription: 'On programme',
        })
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-details`)
          .type('form')
          .send({ 'referral-status-description-id': suggestedId, 'more-details': 'Some details' })
          .expect(302)
          .expect(() => {
            expect(accreditedProgrammesManageAndDeliverService.updateStatus).toHaveBeenCalledWith(
              'user1',
              referralDetails.id,
              { referralStatusDescriptionId: suggestedId, additionalDetails: 'Some details' },
            )
          })
      })

      it('rejects a submission whose hidden status id is no longer a valid transition (race-condition guard)', async () => {
        // Page was rendered when referral was Scheduled (suggested = On programme = staleId).
        // While the user was on the page, the referral moved on — current transitions now
        // suggest Programme complete and no longer include the stale id.
        const staleId = '00000000-aaaa-bbbb-cccc-deadbeef0001'
        accreditedProgrammesManageAndDeliverService.getStatusTransitionDetails.mockResolvedValue({
          ...statusDetails,
          suggestedStatus: { name: 'Programme complete', statusDescriptionId: randomUUID() },
          availableStatuses: [], // staleId is not present
        })
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-details`)
          .type('form')
          .send({ 'referral-status-description-id': staleId, 'more-details': '' })
          .expect(409)
          .expect(() => {
            expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
          })
      })

      it('renders a friendly inline error when the API returns 400 Invalid referral status transition', async () => {
        accreditedProgrammesManageAndDeliverService.updateStatus.mockRejectedValue({
          status: 400,
          data: {
            status: 400,
            userMessage: "Bad request: Invalid referral status transition: 'Scheduled' -> 'Programme complete'",
          },
        })
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-details`)
          .type('form')
          .send({ 'referral-status-description-id': suggestedId, 'more-details': '' })
          .expect(409)
          .expect(res => {
            expect(res.text).toContain('That referral status change is no longer allowed')
          })
      })

      it('returns 400 and displays error if more-details is too long', async () => {
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue({
          ...referralDetails,
          currentStatusDescription: 'Scheduled',
        })
        return request(app)
          .post(`/referral/${referralDetails.id}/update-status-details`)
          .type('form')
          .send({ 'referral-status-description-id': suggestedId, 'more-details': faker.string.alpha({ length: 501 }) })
          .expect(400)
          .expect(res => {
            expect(res.text).toContain('Details must be 500 characters or fewer')
          })
      })
    })
  })

  describe('pre-group-status-change', () => {
    const groupId = randomUUID()
    const sessionId = randomUUID()
    const attendee = { referralId: referralDetails.id, outcomeCode: 'ATTC' as const }

    describe(`POST /referral/:referralId/group/:groupId/attendance/update-status-on-programme`, () => {
      it.each([
        ['plain text', 'Some additional details', 'Some additional details'],
        [
          '500 characters with a paragraph break',
          `${'a'.repeat(249)}\r\n\r\n${'b'.repeat(249)}`,
          `${'a'.repeat(249)}\n\n${'b'.repeat(249)}`,
        ],
      ])('passes %s through to createSessionAttendance', async (_label, submittedDetails, expectedDetails) => {
        const sessionData: Partial<SessionData> = {
          editSessionAttendance: { sessionId, attendees: [attendee] },
        }
        app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)
        accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
          attendees: [attendee],
        })

        return request(app)
          .post(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .type('form')
          .send({ 'add-details': submittedDetails })
          .expect(302)
          .expect(() => {
            expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
              'user1',
              sessionId,
              { attendees: [{ ...attendee, additionalDetails: expectedDetails }] },
            )
          })
      })

      it.each([
        ['without line breaks', 'a'.repeat(501)],
        ['with a paragraph break', `${'a'.repeat(249)}\r\n\r\n${'b'.repeat(250)}`],
      ])('returns 400 and displays an error for 501 characters %s', async (_label, submittedDetails) => {
        const sessionData: Partial<SessionData> = {
          editSessionAttendance: { sessionId, attendees: [attendee] },
        }
        app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)

        return request(app)
          .post(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .type('form')
          .send({ 'add-details': submittedDetails })
          .expect(400)
          .expect(res => {
            expect(res.text).toContain('Details must be 500 characters or fewer')
            expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).not.toHaveBeenCalled()
          })
      })
    })

    describe('add to group journey (referral previously On programme)', () => {
      beforeEach(() => {
        const sessionData: Partial<SessionData> = {
          groupManagementData: { addToGroupOnProgramme: true },
        }
        app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)
      })

      it('GET displays the On programme confirmation with add-to-group copy and a Save button', async () => {
        return request(app)
          .get(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain('referral status will change to On programme')
            expect(res.text).toContain('has previously started the programme')
            expect(res.text).toContain('Save')
          })
      })

      it('POST adds the referral to the group and redirects to allocations with the API message', async () => {
        accreditedProgrammesManageAndDeliverService.addToGroup.mockResolvedValue({
          message: `${referralDetails.personName} was added to this group. Their referral status is now On programme.`,
        })

        return request(app)
          .post(
            `/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme?previouslyOnProgramme=true`,
          )
          .type('form')
          .send({ 'add-details': 'Returning to programme' })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(
              `Redirecting to /group/${groupId}/allocations?message=${encodeURIComponent(
                `${referralDetails.personName} was added to this group. Their referral status is now On programme.`,
              )}`,
            )
          })
          .then(() => {
            expect(accreditedProgrammesManageAndDeliverService.addToGroup).toHaveBeenCalledWith(
              'user1',
              referralDetails.id,
              groupId,
              'Returning to programme',
              true,
            )
            expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).not.toHaveBeenCalled()
            expect(sendAuditEvent).toHaveBeenCalledWith(
              'EDIT_ASSIGN_REFERRAL_TO_GROUP',
              'user1',
              referralDetails.crn,
              'CRN',
              expect.objectContaining({ referralId: referralDetails.id, groupId }),
            )
          })
      })

      it('returns 400 and does not add to group when add-details is too long', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .type('form')
          .send({ 'add-details': faker.string.alpha({ length: 501 }) })
          .expect(400)
          .expect(res => {
            expect(res.text).toContain('Details must be 500 characters or fewer')
            expect(accreditedProgrammesManageAndDeliverService.addToGroup).not.toHaveBeenCalled()
          })
      })
    })

    describe('AFTC (Attended - did not comply) attendance code', () => {
      beforeEach(() => {
        const groupTitle = 'pre-group-one-to-one'
        const editSessionAttendance = {
          sessionId,
          attendees: [{ referralId: referralDetails.id, outcomeCode: 'AFTC' }],
          referralIds: [referralDetails.id],
        } as Record<string, unknown>
        editSessionAttendance.groupTitle = groupTitle
        const sessionData: Partial<SessionData> = {
          editSessionAttendance: editSessionAttendance as unknown as typeof editSessionAttendance,
        }
        app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)
        accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
          attendees: [{ referralId: referralDetails.id, outcomeCode: 'AFTC' }],
        })
      })

      it('GET displays the Scheduled status confirmation with AFTC-specific inset text', async () => {
        return request(app)
          .get(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain('referral status will change to Scheduled')
            expect(res.text).toContain('attended their pre-group one-to-one but did not comply')
            expect(res.text).toContain('referral status will change back to')
            expect(res.text).not.toContain('Save')
            expect(res.text).toContain('Submit attendance and update status')
          })
      })

      it('page title reflects Scheduled status', async () => {
        return request(app)
          .get(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain('Scheduled referral status change')
          })
      })

      it('POST creates session attendance and redirects with Scheduled status message', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .type('form')
          .send({ 'add-details': 'Did not comply with group rules' })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(
              `Redirecting to /${groupId}/${sessionId}/edit-session?message=${encodeURIComponent(
                `Attendance recorded for ${formatPersonName(referralDetails.personName)}. Their referral status is now 'Scheduled'.`,
              )}`,
            )
          })
          .then(() => {
            expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
              'user1',
              sessionId,
              {
                attendees: [
                  {
                    referralId: referralDetails.id,
                    outcomeCode: 'AFTC',
                    additionalDetails: 'Did not comply with group rules',
                  },
                ],
              },
            )
          })
      })
    })

    describe('UAAB (Did not attend) attendance code', () => {
      beforeEach(() => {
        const groupTitle = 'pre-group-one-to-one'
        const editSessionAttendance = {
          sessionId,
          attendees: [{ referralId: referralDetails.id, outcomeCode: 'UAAB' }],
          referralIds: [referralDetails.id],
        } as Record<string, unknown>
        editSessionAttendance.groupTitle = groupTitle
        const sessionData: Partial<SessionData> = {
          editSessionAttendance: editSessionAttendance as unknown as typeof editSessionAttendance,
        }
        app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)
        accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
          attendees: [{ referralId: referralDetails.id, outcomeCode: 'UAAB' }],
        })
      })

      it('GET displays the Scheduled status confirmation with UAAB-specific inset text', async () => {
        return request(app)
          .get(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain('referral status will change to Scheduled')
            expect(res.text).toContain('did not attend their pre-group one-to-one')
            expect(res.text).toContain('referral status will change back to')
            expect(res.text).not.toContain('Save')
            expect(res.text).toContain('Submit attendance and update status')
          })
      })

      it('page title reflects Scheduled status', async () => {
        return request(app)
          .get(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain('Scheduled referral status change')
          })
      })

      it('POST creates session attendance and redirects with Scheduled status message', async () => {
        return request(app)
          .post(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .type('form')
          .send({ 'add-details': 'Person did not attend session' })
          .expect(302)
          .expect(res => {
            expect(res.text).toContain(
              `Redirecting to /${groupId}/${sessionId}/edit-session?message=${encodeURIComponent(
                `Attendance recorded for ${formatPersonName(referralDetails.personName)}. Their referral status is now 'Scheduled'.`,
              )}`,
            )
          })
          .then(() => {
            expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
              'user1',
              sessionId,
              {
                attendees: [
                  {
                    referralId: referralDetails.id,
                    outcomeCode: 'UAAB',
                    additionalDetails: 'Person did not attend session',
                  },
                ],
              },
            )
          })
      })
    })

    describe('back link navigation', () => {
      it('constructs correct back link URI from session data', async () => {
        const groupTitle = 'pre-group-one-to-one'
        const editSessionAttendance = {
          sessionId,
          attendees: [{ referralId: referralDetails.id, outcomeCode: 'AFTC' }],
          referralIds: [referralDetails.id],
        } as Record<string, unknown>
        editSessionAttendance.groupTitle = groupTitle
        const sessionData: Partial<SessionData> = {
          editSessionAttendance: editSessionAttendance as unknown as typeof editSessionAttendance,
        }
        app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
        accreditedProgrammesManageAndDeliverService.getReferralDetails.mockResolvedValue(referralDetails)

        return request(app)
          .get(`/referral/${referralDetails.id}/group/${groupId}/attendance/update-status-on-programme`)
          .expect(200)
          .expect(res => {
            expect(res.text).toContain(
              `href="/${groupId}/${sessionId}/referral/${referralDetails.id}/${groupTitle}-session-notes"`,
            )
          })
      })
    })
  })

  describe('Cache-Control no-store', () => {
    it('sets Cache-Control: no-store on GET /update-status', async () => {
      const res = await request(app).get(`/referral/${referralDetails.id}/update-status`)
      expect(res.headers['cache-control']).toBe('no-store')
    })
  })

  describe('update-status (radio) race-condition guard', () => {
    it('rejects a submitted status id that is no longer in availableStatuses', async () => {
      return request(app)
        .post(`/referral/${referralDetails.id}/update-status`)
        .type('form')
        .send({ 'updated-status': '00000000-0000-0000-0000-000000000000', 'more-details': '' })
        .expect(409)
        .expect(() => {
          expect(accreditedProgrammesManageAndDeliverService.updateStatus).not.toHaveBeenCalled()
        })
    })

    it('renders a friendly inline error when the API returns 400 Invalid referral status transition', async () => {
      const validId = statusDetails.availableStatuses[0].id
      accreditedProgrammesManageAndDeliverService.updateStatus.mockRejectedValue({
        status: 400,
        data: {
          status: 400,
          userMessage: "Bad request: Invalid referral status transition: 'Awaiting assessment' -> 'Programme complete'",
        },
      })
      return request(app)
        .post(`/referral/${referralDetails.id}/update-status`)
        .type('form')
        .send({ 'updated-status': validId, 'more-details': '' })
        .expect(409)
        .expect(res => {
          expect(res.text).toContain('That referral status change is no longer allowed')
        })
    })
  })
})
