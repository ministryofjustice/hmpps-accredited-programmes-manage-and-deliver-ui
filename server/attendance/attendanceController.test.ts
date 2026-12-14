import { load } from 'cheerio'
import { Express } from 'express'
import { SessionData } from 'express-session'
import request from 'supertest'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import TestUtils from '../testutils/testUtils'
import attendanceHistoryResponseFactory from '../testutils/factories/attendanceHistoryResponseFactory'
import recordSessionAttendanceFactory from '../testutils/factories/recordSessionAttendanceFactory'
import { convertToUrlFriendlyKebabCase, formatPersonName } from '../utils/utils'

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
  const sessionData: Partial<SessionData> = {}
  app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
  accreditedProgrammesManageAndDeliverService.getAttendanceHistory.mockResolvedValue(
    attendanceHistoryResponseFactory.build({ attendanceHistory: [] }),
  )
})

describe('showRecordAttendancePages', () => {
  let sessionData: Partial<SessionData> = {
    editSessionAttendance: {
      referralIds: ['referral1'],
    },
  }

  describe('GET /:groupId/:sessionId/record-attendance', () => {
    it('redirects to edit session when referralIds are missing from session state', async () => {
      app = TestUtils.createTestAppWithSession({}, { accreditedProgrammesManageAndDeliverService })

      await request(app).get('/111/6789/record-attendance').expect(302).expect('Location', '/111/6789/edit-session')

      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).not.toHaveBeenCalled()
    })

    it('maps module attendance slug route to attendance flow', async () => {
      app = TestUtils.createTestAppWithSession({}, { accreditedProgrammesManageAndDeliverService })

      await request(app)
        .get('/111/6789/getting-started-1-attendance')
        .expect(302)
        .expect('Location', '/111/6789/edit-session')

      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).not.toHaveBeenCalled()
    })

    it('should fetch attendance options and load page correctly', async () => {
      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build()
      bffData.people = [bffData.people[0]]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get(`/111/6789/record-attendance`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain(`Did ${formatPersonName(bffData.people[0].name)} attend Getting started 1?`)
        })
      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).toHaveBeenCalledWith(
        'user1',
        '6789',
        ['referral1'],
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
    })

    it('persists staged attendance radio selection from session', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'AFTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build()
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/record-attendance')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('value="AFTC" checked')
        })
    })

    it('redirects directly to the selected referral notes when referralId query is present', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC' },
            { referralId: 'referral2', outcomeCode: 'ATTC' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/record-attendance?referralId=referral2')
        .expect(302)
        .expect('Location', '/111/6789/referral/referral2/getting-started-1-session-notes')

      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).toHaveBeenCalledWith(
        'user1',
        '6789',
        ['referral2'],
      )
    })

    it('redirects to a catch-up session notes URL when referralId query is present for catch-up sessions', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC' },
            { referralId: 'referral2', outcomeCode: 'ATTC' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({
        sessionModule: 'Pre-group one-to-one',
        isCatchup: true,
      })
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/record-attendance?referralId=referral2')
        .expect(302)
        .expect('Location', '/111/6789/referral/referral2/pre-group-one-to-one-catch-up-session-notes')

      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).toHaveBeenCalledWith(
        'user1',
        '6789',
        ['referral2'],
      )
    })
  })

  describe('POST /:groupId/:sessionId/record-attendance', () => {
    it('redirects to edit session when referralIds are missing from session state', async () => {
      app = TestUtils.createTestAppWithSession({}, { accreditedProgrammesManageAndDeliverService })

      await request(app)
        .post('/111/6789/record-attendance')
        .type('form')
        .send({ 'attendance-referral1': 'ATTC' })
        .expect(302)
        .expect('Location', '/111/6789/edit-session')

      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).not.toHaveBeenCalled()
    })

    it('should fetch session details with correct parameters and load page correctly for a single attendee', async () => {
      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build()
      bffData.people = [bffData.people[0]]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      const { referralId } = bffData.people[0]

      await request(app)
        .post(`/111/6789/record-attendance`)
        .type('form')
        .send({
          [`attendance-${referralId}`]: 'ATTC',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /111/6789/referral/referral1/${convertToUrlFriendlyKebabCase(bffData.sessionModule)}-session-notes`,
          )
        })
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('redirects to catch-up session notes URL after POST when single referral ID', async () => {
      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({
        sessionModule: 'Pre-group one-to-one',
        isCatchup: true,
      })
      bffData.people = [bffData.people[0]]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      const { referralId } = bffData.people[0]

      await request(app)
        .post('/111/6789/record-attendance')
        .type('form')
        .send({
          [`attendance-${referralId}`]: 'ATTC',
        })
        .expect(302)
        .expect('Location', '/111/6789/referral/referral1/pre-group-one-to-one-catch-up-session-notes')
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should fetch session details with correct parameters and load page correctly for a multiple attendees', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2'],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build()
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      const body = bffData.people
        .map(person => ({ [`attendance-${person.referralId}`]: 'ATTC' }))
        .reduce((acc, curr) => ({ ...acc, ...curr }), {})

      await request(app)
        .post(`/111/6789/record-attendance`)
        .type('form')
        .send(body)
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /111/6789/referral/referral1/${convertToUrlFriendlyKebabCase(bffData.sessionModule)}-session-notes`,
          )
        })
      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).toHaveBeenCalledWith(
        'user1',
        '6789',
        ['referral1', 'referral2'],
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('preserves staged notes when returning to record-attendance and submitting again', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Keep this note' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          sessionNotes: '',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .post('/111/6789/record-attendance')
        .type('form')
        .send({
          'attendance-referral1': 'AFTC',
        })
        .expect(302)

      await request(app)
        .get('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Keep this note')
        })
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })
  })

  describe('GET /:groupId/:sessionId/referral/:referralId', () => {
    it('redirects to the canonical notes URL when group title slug is missing', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral1')
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /111/6789/referral/referral1/${convertToUrlFriendlyKebabCase(bffData.sessionModule)}-session-notes`,
          )
        })
    })

    it('handles single referralIds stored as a string without crashing', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: 'referral1' as unknown as string[],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Continue')
          expect(res.text).toContain('Attendance')
          expect(res.text).toContain('Attended')
        })

      expect(accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData).toHaveBeenCalledWith(
        'user1',
        '6789',
        ['referral1'],
      )
    })

    it('shows existing DB session notes when revisiting notes page and hides Skip and add later when notes exist', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          sessionNotes: 'Existing note from DB',
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Existing note from DB')
          expect(res.text).not.toContain('Skip and add later')
        })
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111', referralId: 'referral1' }) }),
      )
    })

    it('keeps a cleared staged note empty when revisiting, even if BFF has older notes', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          sessionNotes: 'Old note from BFF',
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).not.toContain('Old note from BFF')
        })
    })

    it('shows Continue and Skip and add later for a non-last referral when notes are empty', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Continue')
          expect(res.text).toContain('Skip and add later')
        })
    })

    it('shows Skip and add later on last referral when there are multiple attendees', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
        {
          ...bffData.people[1],
          referralId: 'referral2',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral2/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Continue')
          expect(res.text).toContain('Skip and add later')
        })
    })

    it('shows Skip and add later on last referral for a single attendee', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Continue')
          expect(res.text).toContain('Skip and add later')
        })
    })

    it('back link on second referral points to previous referral notes', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
        {
          ...bffData.people[1],
          referralId: 'referral2',
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .get('/111/6789/referral/referral2/pre-group-one-to-one-session-notes')
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
          expect(res.text).toContain('/111/6789/record-attendance')
        })
    })
  })

  describe('recording pre-group one-to-one attendance', () => {
    it.each([
      [null, 'AFTC', 'Submit'],
      [null, 'UAAB', 'Submit'],
      [null, 'ATTC', 'Continue'],
      ['AFTC', 'UAAB', 'Submit'],
      ['UAAB', 'AFTC', 'Submit'],
      ['AFTC', 'ATTC', 'Continue'],
      ['ATTC', 'AFTC', 'Continue'],
      ['ATTC', 'UAAB', 'Continue'],
    ] as const)('shows %s to %s as %s on the notes page', async (previousCode, selectedCode, buttonText) => {
      app = TestUtils.createTestAppWithSession(
        { editSessionAttendance: { referralIds: ['referral1'], source: 'edit-session' } },
        { accreditedProgrammesManageAndDeliverService },
      )
      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      const [person] = bffData.people
      bffData.people = [
        {
          ...person,
          referralId: 'referral1',
          attendance: previousCode ? { ...person.attendance, code: previousCode } : null,
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      const attendee = { referralId: 'referral1', outcomeCode: selectedCode, sessionNotes: 'Updated notes' }
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({ attendees: [attendee] })

      const agent = request.agent(app)
      const notesUrl = '/111/6789/referral/referral1/pre-group-one-to-one-session-notes'
      await agent
        .post('/111/6789/pre-group-one-to-one-attendance')
        .type('form')
        .send({ 'attendance-referral1': selectedCode })
        .expect(302)
        .expect('Location', notesUrl)

      const notesPage = await agent.get(notesUrl).expect(200)
      const $ = load(notesPage.text)
      expect($('main form button[type="submit"]').first().text().trim()).toBe(buttonText)

      const submission = await agent
        .post(notesUrl)
        .type('form')
        .send({ 'record-session-attendance-notes': attendee.sessionNotes })
        .expect(302)

      if (buttonText === 'Continue') {
        expect(submission.headers.location).toBe('/referral/referral1/group/111/attendance/update-status-on-programme')
        expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).not.toHaveBeenCalled()
      } else {
        expect(submission.headers.location).toBe('/111/6789/edit-session?message=Attendance+recorded+for+Alice+Brown.')
        expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
          'user1',
          '6789',
          { attendees: [attendee] },
        )
      }
    })

    it('does not start a status change when another attended pre-group catch-up session exists in the group', async () => {
      app = TestUtils.createTestAppWithSession(
        {
          editSessionAttendance: {
            referralIds: ['referral1'],
            source: 'edit-session',
            attendees: [{ referralId: 'referral1', outcomeCode: 'AFTC', sessionNotes: '' }],
          },
        },
        { accreditedProgrammesManageAndDeliverService },
      )

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Pre-group one-to-one' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          name: { forename: 'Alice', surname: 'Brown' },
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      const attendanceHistory = attendanceHistoryResponseFactory.build()
      const attendedSession = attendanceHistory.attendanceHistory[0]
      attendanceHistory.attendanceHistory = [
        {
          ...attendedSession,
          sessionId: '6789',
          groupId: '111',
        },
        {
          ...attendedSession,
          sessionId: 'another-session',
          groupId: '111',
          isCatchup: true,
        },
      ]
      accreditedProgrammesManageAndDeliverService.getAttendanceHistory.mockResolvedValue(attendanceHistory)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'AFTC', sessionNotes: 'Updated notes' }],
      })

      await request(app)
        .post('/111/6789/referral/referral1/pre-group-one-to-one-session-notes')
        .type('form')
        .send({ 'record-session-attendance-notes': 'Updated notes' })
        .expect(302)
        .expect('Location', '/111/6789/edit-session?message=Attendance+recorded+for+Alice+Brown.')

      expect(accreditedProgrammesManageAndDeliverService.getAttendanceHistory).toHaveBeenCalledWith(
        'user1',
        'referral1',
      )
      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalled()
    })
  })

  describe('POST /:groupId/:sessionId/referral/:referralId/:groupTitle-session-notes', () => {
    it('returns 400 when session notes exceed 10000 characters', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        { ...bffData.people[0], referralId: 'referral1', name: { forename: 'Alice', surname: 'Brown' } },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

      await request(app)
        .post('/111/6789/referral/referral1/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'a'.repeat(10001),
        })
        .expect(400)
        .expect(res => {
          expect(res.text).toContain('Session notes must be 10,000 characters or fewer')
        })

      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).not.toHaveBeenCalled()
    })

    it('submits attendance and redirects to session notes read-only page on the last referral', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        { ...bffData.people[0], referralId: 'referral1', name: { forename: 'Alice', surname: 'Brown' } },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Some notes' }],
        responseMessage: 'Attendance updated',
      })

      await request(app)
        .post('/111/6789/referral/referral1/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'Some notes',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            'Redirecting to /111/6789/getting-started-1-attendance-and-session-notes?referralId=referral1&source=edit-session&saved=true&personOnProbationName=Alice+Brown',
          )
        })

      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Some notes' }],
        },
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'CREATE_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('does not submit stale attendees from another tab when launched for a specific referral', async () => {
      sessionData = {
        editSessionAttendance: {
          source: 'session-notes',
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Old note' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral2',
          name: { forename: 'Danielle', surname: 'Crist' },
          attendance: { text: 'Attended', code: 'ATTC' },
          sessionNotes: '',
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: 'New note' }],
        responseMessage: 'Attendance updated',
      })

      const agent = request.agent(app)

      await agent
        .get('/111/6789/record-attendance?referralId=referral2')
        .expect(302)
        .expect('Location', '/111/6789/referral/referral2/getting-started-1-session-notes')

      await agent
        .post('/111/6789/referral/referral2/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'New note',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          attendees: [{ referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: 'New note' }],
        },
      )
    })

    it('stages current attendee from BFF and submits successfully when journey starts on notes page', async () => {
      sessionData = {
        editSessionAttendance: {
          source: 'session-notes',
          referralIds: ['referral1'],
          attendees: [],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Understanding myself' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          name: { forename: 'Hannah', surname: 'Schinner' },
          attendance: { text: 'Attended', code: 'ATTC' },
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Some notes' }],
        responseMessage: 'Attendance updated',
      })

      await request(app)
        .post('/111/6789/referral/referral1/understanding-myself-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'Some notes',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Some notes' }],
        },
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'CREATE_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('redirects back to edit session with a success message on the last referral when journey started from edit session', async () => {
      sessionData = {
        editSessionAttendance: {
          source: 'edit-session',
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        { ...bffData.people[0], referralId: 'referral1', name: { forename: 'Alice', surname: 'Brown' } },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Some notes' }],
        responseMessage: 'Attendance updated',
      })

      await request(app)
        .post('/111/6789/referral/referral1/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'Some notes',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            'Redirecting to /111/6789/edit-session?message=Attendance+recorded+for+Alice+Brown.',
          )
        })
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'CREATE_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('redirects back to edit session with all attendee names when journey started from edit session', async () => {
      sessionData = {
        editSessionAttendance: {
          source: 'edit-session',
          referralIds: ['referral1', 'referral2', 'referral3'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral3', outcomeCode: 'ATTC', sessionNotes: '' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        { ...bffData.people[0], referralId: 'referral1', name: { forename: 'Sham', surname: 'Booth' } },
        { ...bffData.people[1], referralId: 'referral2', name: { forename: 'Adrian', surname: 'Poole' } },
        { ...bffData.people[0], referralId: 'referral3', name: { forename: 'Hannah', surname: 'Schinner' } },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [
          { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
          { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
          { referralId: 'referral3', outcomeCode: 'ATTC', sessionNotes: '' },
        ],
        responseMessage: 'Attendance updated',
      })

      await request(app)
        .post('/111/6789/referral/referral3/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'Some notes',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            'Redirecting to /111/6789/edit-session?message=Attendance+recorded+for+Sham+Booth%2C+Adrian+Poole+and+Hannah+Schinner.',
          )
        })
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'CREATE_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('skip and add later submits attendance without changing existing notes', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Existing note' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          name: { forename: 'Alice', surname: 'Brown' },
          sessionNotes: 'Existing note',
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Existing note' }],
        responseMessage: 'Attendance updated',
      })

      await request(app)
        .post('/111/6789/referral/referral1/getting-started-1-session-notes')
        .type('form')
        .send({
          action: 'skip-and-add-later',
          'record-session-attendance-notes': 'A new unsaved note',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Existing note' }],
        },
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'CREATE_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('submits an explicit empty session note when user clears existing notes and submits', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Existing note' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          name: { forename: 'Alice', surname: 'Brown' },
          sessionNotes: 'Existing note',
        },
      ]
      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        responseMessage: 'Attendance updated',
      })

      await request(app)
        .post('/111/6789/referral/referral1/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': '',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.createSessionAttendance).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' }],
        },
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'CREATE_ATTENDANCE',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_RECORD_ATTENDANCE_NOTES',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('redirects to the current referral session notes read-only page when submitting for multiple attendees', async () => {
      sessionData = {
        editSessionAttendance: {
          referralIds: ['referral1', 'referral2', 'referral3'],
          attendees: [
            { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
            { referralId: 'referral3', outcomeCode: 'ATTC', sessionNotes: '' },
          ],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        { ...bffData.people[0], referralId: 'referral1', name: { forename: 'Sham', surname: 'Booth' } },
        { ...bffData.people[1], referralId: 'referral2', name: { forename: 'Adrian', surname: 'Poole' } },
        { ...bffData.people[0], referralId: 'referral3', name: { forename: 'Alex', surname: 'River' } },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [
          { referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: '' },
          { referralId: 'referral2', outcomeCode: 'ATTC', sessionNotes: '' },
          { referralId: 'referral3', outcomeCode: 'ATTC', sessionNotes: '' },
        ],
        responseMessage: 'Attendance saved for session 80424fbb-464f-4bb3-8fb0-9b32e107c7b9.',
      })

      await request(app)
        .post('/111/6789/referral/referral3/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': '',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            'Redirecting to /111/6789/getting-started-1-attendance-and-session-notes?referralId=referral3&source=edit-session&saved=true&personOnProbationName=Alex+River',
          )
        })
    })

    it('clears cached session notes after saving attendance notes so the next session notes page reloads fresh data', async () => {
      sessionData = {
        sessionNotesCache: {
          sessionId: '6789',
          referralId: 'referral1',
          data: {
            personName: { forename: 'Alex', surname: 'River' },
            pageTitle: 'Alex River: Getting started 1 session notes',
            moduleName: 'Getting started',
            sessionName: 'Getting started 1',
            sessionNumber: 1,
            lastUpdatedBy: 'John Smith',
            lastUpdatedDate: '19 March 2026',
            groupId: '111',
            sessionId: '6789',
            sessionDate: '21 July 2025',
            sessionAttendance: 'Attended, failed to comply',
            sessionNotes: 'Existing note.',
          },
        },
        editSessionAttendance: {
          referralIds: ['referral1'],
          attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Updated note' }],
        },
      }

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      const bffData = recordSessionAttendanceFactory.build({ sessionModule: 'Getting started 1' })
      bffData.people = [
        {
          ...bffData.people[0],
          referralId: 'referral1',
          name: { forename: 'Alex', surname: 'River' },
          sessionNotes: 'Existing note.',
        },
      ]

      accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)
      accreditedProgrammesManageAndDeliverService.createSessionAttendance.mockResolvedValue({
        attendees: [{ referralId: 'referral1', outcomeCode: 'ATTC', sessionNotes: 'Updated note' }],
        responseMessage: 'Attendance updated',
      })
      accreditedProgrammesManageAndDeliverService.getSessionNotes.mockResolvedValue({
        personName: { forename: 'Alex', surname: 'River' },
        pageTitle: 'Alex River: Getting started 1 session notes',
        moduleName: 'Getting started',
        sessionName: 'Getting started 1',
        sessionNumber: 1,
        lastUpdatedBy: 'Jane Smith',
        lastUpdatedDate: '20 March 2026',
        groupId: '111',
        sessionId: '6789',
        sessionDate: '21 July 2025',
        sessionAttendance: 'Attended, failed to comply',
        sessionNotes: 'Updated note',
      })

      const agent = request.agent(app)

      await agent
        .post('/111/6789/referral/referral1/getting-started-1-session-notes')
        .type('form')
        .send({
          'record-session-attendance-notes': 'Updated note',
        })
        .expect(302)

      await agent.get('/111/6789/getting-started-1-attendance-and-session-notes?referralId=referral1').expect(200)

      expect(accreditedProgrammesManageAndDeliverService.getSessionNotes).toHaveBeenCalledWith(
        'user1',
        '6789',
        'referral1',
      )
    })
  })

  it('Calling with incorrect parameters returns a 400 and reloads the page with errors', async () => {
    app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

    const bffData = recordSessionAttendanceFactory.build()
    bffData.people = [bffData.people[0]]

    accreditedProgrammesManageAndDeliverService.getRecordAttendanceBffData.mockResolvedValue(bffData)

    await request(app)
      .post(`/111/6789/record-attendance`)
      .type('form')
      .send({})
      .expect(400)
      .expect(res => {
        expect(res.text).toContain(`Select an attendance status for ${formatPersonName(bffData.people[0].name)}`)
      })
    expect(sendAuditEvent).not.toHaveBeenCalledWith(
      'VIEW_RECORD_ATTENDANCE',
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    )
  })
})
