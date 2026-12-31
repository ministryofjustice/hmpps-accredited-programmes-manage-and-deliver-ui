import { randomUUID } from 'crypto'
import { Express } from 'express'
import { SessionData } from 'express-session'
import { JSDOM } from 'jsdom'
import request from 'supertest'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import editSessionAttendeesFactory from '../testutils/factories/editSessionAttendeesFactory'
import editSessionDetailsFactory from '../testutils/factories/editSessionDetailsFactory'
import GroupDetailsFactory from '../testutils/factories/groupDetailsFactory'
import rescheduleSessionDetailsFactory from '../testutils/factories/rescheduleSessionDetailsFactory'
import GroupSessionDetailsFactory from '../testutils/factories/risksAndNeeds/groupSessionDetailsFactory'
import SessionDetailsFactory from '../testutils/factories/sessionDetailsFactory'
import TestUtils from '../testutils/testUtils'
import { appWithAllRoutes, user as defaultUser } from '../routes/testutils/appSetup'
import createUserToken from '../testutils/createUserToken'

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
  accreditedProgrammesManageAndDeliverService.getGroupDetailsById.mockResolvedValue(GroupDetailsFactory.build())
  accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(
    editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-123',
          crn: 'S688890821',
          currentlyAttending: false,
          isExcluded: false,
        },
      ],
    }),
  )
})

describe('editSession', () => {
  it('should fetch session details with correct parameters', async () => {
    const sessionDetails = GroupSessionDetailsFactory.build()
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

    await request(app).get(`/12345/6789/edit-session`).expect(200)

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION',
      'user1',
      '6789',
      'SEARCH_TERM',
      expect.objectContaining({ details: expect.objectContaining({ groupId: '12345' }) }),
    )

    expect(accreditedProgrammesManageAndDeliverService.getGroupSessionDetails).toHaveBeenCalledWith(
      'user1',
      '12345',
      '6789',
    )
  })

  it('loads the session details page and displays all related data', async () => {
    const sessionDetails = GroupSessionDetailsFactory.build()
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

    await request(app)
      .get(`/12345/6789/edit-session`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('<title>Test Session - Accredited Programmes</title>')
        expect(res.text).toContain('Test Session')
        expect(res.text).toContain('15 March 2025')
        expect(res.text).toContain('9:30am to Midday')
      })

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION',
      'user1',
      '6789',
      'SEARCH_TERM',
      expect.objectContaining({ details: expect.objectContaining({ groupId: '12345' }) }),
    )
  })

  it('normalises one-to-one title and slug on the session-slug route', async () => {
    const groupId = 'd721e8ad-948d-4e48-bff9-9c6fc1c26ece'
    const sessionId = '89180e89-a335-4ce8-bfad-2ea61620a444'
    const sessionDetails = GroupSessionDetailsFactory.build({
      pageTitle: 'Alex River S688890821: Getting started one-to-one',
      sessionType: 'Individual',
      attendanceAndSessionNotes: [
        {
          referralId: 'referral-123',
          name: { forename: 'Alex', surname: 'River' },
          crn: 'S688890821',
          lao: false,
          attendance: 'Attended',
          sessionNotes: 'Notes recorded',
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

    await request(app)
      .get(`/${groupId}/${sessionId}/barton-pfannerstill-s688890821`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('<title>Getting started one-to-one - Accredited Programmes</title>')
        expect(res.text).toContain('Getting started one-to-one')
        expect(res.text).toContain(`/${groupId}/${sessionId}/getting-started-one-to-one-attendance-and-session-notes`)
      })

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION',
      'user1',
      sessionId,
      'SEARCH_TERM',
      expect.objectContaining({ details: expect.objectContaining({ groupId }) }),
    )
  })

  it('does not show the scheduled attendees change link for a past individual session', async () => {
    const groupId = 'd721e8ad-948d-4e48-bff9-9c6fc1c26ece'
    const sessionId = '89180e89-a335-4ce8-bfad-2ea61620a444'
    const sessionDetails = GroupSessionDetailsFactory.build({
      pageTitle: 'Alex River S688890821: Getting started one-to-one',
      sessionType: 'Individual',
      unformattedEndDate: '2024-02-01T14:00:00',
      attendanceAndSessionNotes: [
        {
          referralId: 'referral-123',
          name: { forename: 'Alex', surname: 'River' },
          crn: 'S688890821',
          lao: false,
          attendance: 'To be confirmed',
          sessionNotes: 'Not added',
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

    await request(app)
      .get(`/${groupId}/${sessionId}/edit-session`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('Scheduled to attend')
        expect(res.text).not.toContain(`/${groupId}/${sessionId}/edit-session-attendees`)
      })
  })

  it('shows the scheduled attendees change link when group members are not yet scheduled for this session', async () => {
    const groupId = 'd721e8ad-948d-4e48-bff9-9c6fc1c26ece'
    const sessionId = '89180e89-a335-4ce8-bfad-2ea61620a444'
    const sessionDetails = GroupSessionDetailsFactory.build({
      scheduledToAttend: [],
      attendanceAndSessionNotes: [],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.getGroupDetailsById.mockResolvedValue(
      GroupDetailsFactory.build({ currentlyAllocatedNumber: 3 }),
    )

    await request(app)
      .get(`/${groupId}/${sessionId}/getting-started-1`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain(`/${groupId}/${sessionId}/edit-session-attendees`)
        expect(res.text).toContain('There are currently no people allocated to this session.')
        expect(res.text).not.toContain('There are currently no people allocated to this group.')
      })

    expect(accreditedProgrammesManageAndDeliverService.getGroupDetailsById).toHaveBeenCalledWith('user1', groupId)
    expect(accreditedProgrammesManageAndDeliverService.getSessionAttendees).not.toHaveBeenCalled()
  })

  it('does not show the scheduled attendees change link when the group has no members', async () => {
    const groupId = 'd721e8ad-948d-4e48-bff9-9c6fc1c26ece'
    const sessionId = '89180e89-a335-4ce8-bfad-2ea61620a444'
    const sessionDetails = GroupSessionDetailsFactory.build({
      scheduledToAttend: [],
      attendanceAndSessionNotes: [],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(
      editSessionAttendeesFactory.build({ attendees: [] }),
    )
    accreditedProgrammesManageAndDeliverService.getGroupDetailsById.mockResolvedValue(
      GroupDetailsFactory.build({ currentlyAllocatedNumber: 0 }),
    )

    await request(app)
      .get(`/${groupId}/${sessionId}/edit-session`)
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain(`/${groupId}/${sessionId}/edit-session-attendees`)
        expect(res.text).toContain('There are currently no people allocated to this group.')
        expect(res.text).not.toContain('There are currently no people allocated to this session.')
      })
  })

  it('redirects to module attendance route with slug suffix when updating attendance and notes', async () => {
    const groupId = '12345'
    const sessionId = '6789'
    const sessionDetails = GroupSessionDetailsFactory.build({
      pageTitle: 'Getting started 1',
      unformattedEndDate: '2024-02-01T14:00:00',
      attendanceAndSessionNotes: [
        {
          referralId: 'referral-123',
          name: { forename: 'Alex', surname: 'River' },
          crn: 'S688890821',
          lao: false,
          attendance: 'Attended',
          sessionNotes: 'Notes recorded',
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(
      editSessionDetailsFactory.build({ sessionDate: '2024-02-01' }),
    )

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session`)
      .type('form')
      .send({
        'multi-select-selected': ['referral-123'],
      })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/getting-started-1-attendance`)

    expect(sendAuditEvent).not.toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION',
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    )
  })

  it('redirects to catch-up attendance route when session is catch-up', async () => {
    const groupId = '12345'
    const sessionId = '6789'
    const sessionDetails = GroupSessionDetailsFactory.build({
      pageTitle: 'Managing myself 4',
      isCatchup: true,
      unformattedEndDate: '2024-02-01T14:00:00',
      attendanceAndSessionNotes: [
        {
          referralId: 'referral-123',
          name: { forename: 'Alex', surname: 'River' },
          crn: 'S688890821',
          lao: false,
          attendance: 'Attended',
          sessionNotes: 'Notes recorded',
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(
      editSessionDetailsFactory.build({ sessionDate: '2024-02-01' }),
    )

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session`)
      .type('form')
      .send({
        'multi-select-selected': ['referral-123'],
      })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/managing-myself-4-catch-up-attendance`)

    expect(sendAuditEvent).not.toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION',
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    )
  })

  it('shows an error and does not redirect when updating attendance and notes for a future session', async () => {
    const groupId = '12345'
    const sessionId = '6789'
    const sessionDetails = GroupSessionDetailsFactory.build({
      pageTitle: 'Getting started 1',
      unformattedEndDate: '2999-02-01T14:00:00',
      attendanceAndSessionNotes: [
        {
          referralId: 'referral-123',
          name: { forename: 'Alex', surname: 'River' },
          crn: 'S688890821',
          lao: false,
          attendance: 'To be confirmed',
          sessionNotes: '',
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(
      editSessionDetailsFactory.build({ sessionDate: '2999-02-01' }),
    )

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session`)
      .type('form')
      .send({
        'multi-select-selected': ['referral-123'],
      })
      .expect(400)
      .expect(res => {
        expect(res.text).toContain('You cannot update attendance or notes for future sessions')
      })
  })

  it('allows updating attendance and notes once the session start time has passed, even if the end time has not', async () => {
    const groupId = '12345'
    const sessionId = '6789'
    const sessionDetails = GroupSessionDetailsFactory.build({
      pageTitle: 'Getting started 1',
      unformattedEndDate: '2999-02-01T14:00:00',
      attendanceAndSessionNotes: [
        {
          referralId: 'referral-123',
          name: { forename: 'Alex', surname: 'River' },
          crn: 'S688890821',
          lao: false,
          attendance: 'To be confirmed',
          sessionNotes: '',
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(
      editSessionDetailsFactory.build({ sessionDate: '2024-02-01' }),
    )

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session`)
      .type('form')
      .send({
        'multi-select-selected': ['referral-123'],
      })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/getting-started-1-attendance`)
  })

  describe('restricted participants', () => {
    it('hides a restricted attendee from the standard table and lists them CRN-only in the Restricted participants table', async () => {
      const sessionDetails = GroupSessionDetailsFactory.build({
        pageTitle: 'Getting started 1',
        attendanceAndSessionNotes: [
          {
            referralId: 'referral-authorised',
            name: { forename: 'Alex', surname: 'River' },
            crn: 'S688890821',
            lao: false,
            attendance: 'Attended',
            sessionNotes: 'Notes recorded',
            isExcluded: false,
          },
          {
            referralId: 'referral-restricted',
            name: { forename: 'Secret', surname: 'Person' },
            crn: 'S999999999',
            lao: true,
            attendance: 'Attended',
            sessionNotes: 'Secret notes',
            isExcluded: true,
          },
        ],
      })
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

      await request(app)
        .get(`/12345/6789/edit-session`)
        .expect(200)
        .expect(res => {
          expect(res.text).not.toContain('Secret Person')
          expect(res.text).not.toContain('Person, Secret')
          expect(res.text).toContain('River, Alex')
          expect(res.text).toContain('S999999999')
          expect(res.text).toContain('Restricted participants')
          expect(res.text).toContain('You cannot add attendance or session notes for restricted access participants.')
          expect(res.text).toContain('RESTRICTED ACCESS')
        })
    })

    it('masks a restricted attendee out of the Scheduled to attend summary, leaving only their CRN', async () => {
      const sessionDetails = GroupSessionDetailsFactory.build({
        pageTitle: 'Getting started 1',
        scheduledToAttend: [
          { forename: 'Alex', surname: 'River' },
          { forename: 'Secret', surname: 'Person' },
        ],
        attendanceAndSessionNotes: [
          {
            referralId: 'referral-authorised',
            name: { forename: 'Alex', surname: 'River' },
            crn: 'S688890821',
            lao: false,
            attendance: 'Attended',
            sessionNotes: 'Notes recorded',
            isExcluded: false,
          },
          {
            referralId: 'referral-restricted',
            name: { forename: 'Secret', surname: 'Person' },
            crn: 'S999999999',
            lao: true,
            attendance: 'Attended',
            sessionNotes: 'Secret notes',
            isExcluded: true,
          },
        ],
      })
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

      await request(app)
        .get(`/12345/6789/edit-session`)
        .expect(200)
        .expect(res => {
          const scheduledToAttendValue = res.text.match(
            /Scheduled to attend[\s\S]*?<dd class="govuk-summary-list__value">([\s\S]*?)<\/dd>/,
          )?.[1]
          expect(scheduledToAttendValue).toContain('River, Alex')
          expect(scheduledToAttendValue).toContain('S999999999')
          expect(scheduledToAttendValue).not.toContain('Secret Person')
          expect(scheduledToAttendValue).not.toContain('Person, Secret')
        })
    })

    it('does not render the Update attendance and notes button or any checkboxes when every attendee is restricted', async () => {
      const sessionDetails = GroupSessionDetailsFactory.build({
        pageTitle: 'Getting started 1',
        scheduledToAttend: [{ forename: 'Secret', surname: 'Person' }],
        attendanceAndSessionNotes: [
          {
            referralId: 'referral-restricted',
            name: { forename: 'Secret', surname: 'Person' },
            crn: 'S999999999',
            lao: true,
            attendance: 'Attended',
            sessionNotes: 'Secret notes',
            isExcluded: true,
          },
        ],
      })
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

      await request(app)
        .get(`/12345/6789/edit-session`)
        .expect(200)
        .expect(res => {
          expect(res.text).not.toContain('Update attendance and notes')
          expect(res.text).not.toContain('type="checkbox"')
          expect(res.text).toContain('Restricted participants')
          expect(res.text).not.toContain('There are currently no people allocated')
        })
    })

    it('uses the authorised attendee as the single-referral hidden form value, even when a restricted attendee sorts first', async () => {
      const sessionDetails = GroupSessionDetailsFactory.build({
        pageTitle: 'Getting started 1',
        sessionType: 'Individual',
        attendanceAndSessionNotes: [
          {
            referralId: 'referral-restricted',
            name: { forename: 'Secret', surname: 'Person' },
            crn: 'S999999999',
            lao: true,
            attendance: 'Attended',
            sessionNotes: 'Secret notes',
            isExcluded: true,
          },
          {
            referralId: 'referral-authorised',
            name: { forename: 'Alex', surname: 'River' },
            crn: 'S688890821',
            lao: false,
            attendance: 'Attended',
            sessionNotes: 'Notes recorded',
            isExcluded: false,
          },
        ],
      })
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)

      await request(app)
        .get(`/12345/6789/edit-session`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('value="referral-authorised"')
          expect(res.text).not.toContain('value="referral-restricted"')
        })
    })
  })
})

describe('deleteSession', () => {
  const groupId = '12345'
  const sessionId = '6789'
  const adminRole = 'ROLE_ACCREDITED_PROGRAMMES_MANAGE_AND_DELIVER_CONTACT_ADMIN'
  const appWithRoles = (authorities: string[]) =>
    appWithAllRoutes({
      services: { accreditedProgrammesManageAndDeliverService },
      userSupplier: () => ({ ...defaultUser, token: createUserToken(authorities) }),
      populateCurrentUser: true,
    })

  beforeEach(() => {
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: '2999-02-01T14:00:00', attendanceAndSessionNotes: [] }),
    )
  })

  it('should load delete session page and emit VIEW_DELETE_SESSION', async () => {
    const sessionDetails = SessionDetailsFactory.build()
    accreditedProgrammesManageAndDeliverService.getSessionDetails.mockResolvedValue(sessionDetails)

    const response = await request(app).get(`/${groupId}/${sessionId}/delete-session`).expect(200)
    expect(new JSDOM(response.text).window.document.querySelectorAll('.govuk-warning-text')).toHaveLength(0)

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'VIEW_DELETE_SESSION',
      'user1',
      sessionId,
      'SEARCH_TERM',
      expect.objectContaining({ details: expect.objectContaining({ groupId }) }),
    )
    expect(accreditedProgrammesManageAndDeliverService.getSessionDetails).toHaveBeenCalledWith('user1', sessionId)
  })

  it('should delete session on POST and emit REMOVE_SESSION', async () => {
    accreditedProgrammesManageAndDeliverService.deleteSession.mockResolvedValue('Deleted message')

    await request(app)
      .post(`/${groupId}/${sessionId}/delete-session`)
      .type('form')
      .send({ 'delete-session': 'yes' })
      .expect(302)
      .expect('Location', `/group/${groupId}/sessions-and-attendance?editSessionMessage=Deleted%20message`)

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'REMOVE_SESSION',
      'user1',
      sessionId,
      'SEARCH_TERM',
      expect.objectContaining({ details: expect.objectContaining({ groupId }) }),
    )
    expect(accreditedProgrammesManageAndDeliverService.deleteSession).toHaveBeenCalledWith('user1', sessionId)
    expect(sendAuditEvent).not.toHaveBeenCalledWith(
      'VIEW_DELETE_SESSION',
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    )
  })

  it.each([
    ['past session with attendance, admin', '2020-02-01T14:00:00', [adminRole], true, true],
    ['past session with attendance, non-admin', '2020-02-01T14:00:00', [], true, false],
    ['past session without attendance, non-admin', '2020-02-01T14:00:00', [], false, false],
    [
      'past session with service access role only',
      '2020-02-01T14:00:00',
      ['ROLE_ACCREDITED_PROGRAMME_COMMUNITY_PROGRAMME_TEAM'],
      false,
      false,
    ],
    ['future session without attendance, non-admin', '2999-02-01T14:00:00', [], false, true],
    ['future session with attendance, admin', '2999-02-01T14:00:00', [adminRole], true, false],
    ['invalid end date, non-admin', 'invalid', [], false, false],
  ])('applies deletion policy for %s', async (_label, unformattedEndDate, roles, hasAttendance, allowed) => {
    const details = GroupSessionDetailsFactory.build({ unformattedEndDate })
    if (!hasAttendance) details.attendanceAndSessionNotes = []
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(details)
    accreditedProgrammesManageAndDeliverService.getSessionDetails.mockResolvedValue(SessionDetailsFactory.build())
    accreditedProgrammesManageAndDeliverService.deleteSession.mockResolvedValue('Deleted')
    const roleApp = appWithRoles(roles)

    const page = await request(roleApp).get(`/${groupId}/${sessionId}/edit-session`).expect(200)
    expect(page.text.includes(`href="/${groupId}/${sessionId}/delete-session"`)).toBe(allowed)

    await request(roleApp)
      .get(`/${groupId}/${sessionId}/delete-session`)
      .expect(allowed ? 200 : 302)
      .expect(res => {
        if (!allowed) expect(res.headers.location).toBe('/authError')
      })

    await request(roleApp)
      .post(`/${groupId}/${sessionId}/delete-session`)
      .type('form')
      .send({ 'delete-session': 'yes' })
      .expect(302)
      .expect(
        'Location',
        allowed ? `/group/${groupId}/sessions-and-attendance?editSessionMessage=Deleted` : '/authError',
      )

    expect(accreditedProgrammesManageAndDeliverService.deleteSession).toHaveBeenCalledTimes(allowed ? 1 : 0)
    if (!allowed)
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'REMOVE_SESSION',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
  })

  it.each([
    ['attendance without notes', '2020-02-01T14:00:00', 'Attended', '', true],
    ['attendance with notes', '2020-02-01T14:00:00', 'Not attended', 'Some notes', true],
    ['unconfirmed attendance with notes', '2020-02-01T14:00:00', 'To be confirmed', 'Some notes', false],
    ['no attendance outcome', '2020-02-01T14:00:00', '', '', false],
    ['future session without attendance', '2999-02-01T14:00:00', 'To be confirmed', '', false],
  ])(
    'shows the appropriate confirmation for %s',
    async (_label, unformattedEndDate, attendance, notes, showWarning) => {
      const details = GroupSessionDetailsFactory.build({ unformattedEndDate })
      details.attendanceAndSessionNotes[0].attendance = attendance
      details.attendanceAndSessionNotes[0].sessionNotes = notes
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(details)
      accreditedProgrammesManageAndDeliverService.getSessionDetails.mockResolvedValue(SessionDetailsFactory.build())

      const response = await request(appWithRoles([adminRole]))
        .get(`/${groupId}/${sessionId}/delete-session`)
        .expect(200)
      const { document } = new JSDOM(response.text).window
      expect(document.querySelector('legend h1')?.textContent?.trim()).toBe(
        'Are you sure you want to delete this session?',
      )
      expect(document.querySelector('.govuk-hint')?.textContent?.trim()).toBe(
        'Any attendance record and session notes will also be deleted.',
      )
      expect(
        Array.from(
          document.querySelectorAll<HTMLInputElement>('input[name="delete-session"]'),
          element => element.value,
        ),
      ).toEqual(['yes', 'no'])
      expect(document.querySelector('label[for="delete-session"]')?.textContent?.trim()).toBe('Yes, delete session')
      expect(document.querySelector('label[for="delete-session-2"]')?.textContent?.trim()).toBe(
        'No, return to session details',
      )
      const warnings = document.querySelectorAll('.govuk-warning-text')
      expect(warnings.length).toBe(showWarning ? 1 : 0)
      if (showWarning) {
        const warning = warnings[0]
        expect(warning.textContent).toContain(
          'This session has an attendance record or notes. If you delete it, this information cannot be recovered.',
        )
        expect(warning.previousElementSibling?.querySelectorAll('.govuk-radios').length).toBe(1)
        expect(warning.nextElementSibling?.querySelector('button')?.textContent?.trim()).toBe('Submit')
      }
    },
  )

  it('shows the warning when any attendee has a recorded outcome', async () => {
    const details = GroupSessionDetailsFactory.build({ unformattedEndDate: '2020-02-01T14:00:00' })
    details.attendanceAndSessionNotes = [
      { ...details.attendanceAndSessionNotes[0], attendance: 'To be confirmed' },
      { ...details.attendanceAndSessionNotes[0], attendance: 'Attended', sessionNotes: '' },
    ]
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(details)
    accreditedProgrammesManageAndDeliverService.getSessionDetails.mockResolvedValue(SessionDetailsFactory.build())

    const response = await request(appWithRoles([adminRole]))
      .get(`/${groupId}/${sessionId}/delete-session`)
      .expect(200)
    expect(new JSDOM(response.text).window.document.querySelectorAll('.govuk-warning-text')).toHaveLength(1)
  })

  it('retains the warning on validation errors and returns to session details when no is selected', async () => {
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: '2020-02-01T14:00:00' }),
    )
    accreditedProgrammesManageAndDeliverService.getSessionDetails.mockResolvedValue(SessionDetailsFactory.build())
    const adminApp = appWithRoles([adminRole])
    await request(adminApp).get(`/${groupId}/${sessionId}/edit-session`).expect(200)

    const response = await request(adminApp)
      .post(`/${groupId}/${sessionId}/delete-session`)
      .type('form')
      .send({})
      .expect(400)
    expect(response.text).toContain('Select whether to delete the session or not')
    expect(response.text).toContain('This session has an attendance record or notes.')

    await request(adminApp)
      .post(`/${groupId}/${sessionId}/delete-session`)
      .type('form')
      .send({ 'delete-session': 'no' })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/edit-session`)
    expect(accreditedProgrammesManageAndDeliverService.deleteSession).not.toHaveBeenCalled()
  })
})

describe('editSessionAttendees', () => {
  const adminRole = 'ROLE_ACCREDITED_PROGRAMMES_MANAGE_AND_DELIVER_CONTACT_ADMIN'
  const appWithRoles = (authorities: string[]) =>
    appWithAllRoutes({
      services: { accreditedProgrammesManageAndDeliverService },
      userSupplier: () => ({ ...defaultUser, token: createUserToken(authorities) }),
      populateCurrentUser: true,
    })

  beforeEach(() => {
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: '2999-02-01T14:00:00' }),
    )
  })

  it('should load edit-session-attendees page and emit VIEW_EDIT_SESSION_ATTENDEES', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build()
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

    await request(app).get(`/${groupId}/${sessionId}/edit-session-attendees`).expect(200)

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION_ATTENDEES',
      'user1',
      sessionId,
      'SEARCH_TERM',
      expect.objectContaining({ details: expect.objectContaining({ groupId }) }),
    )
    expect(accreditedProgrammesManageAndDeliverService.getSessionAttendees).toHaveBeenCalledWith('user1', sessionId)
  })

  it('should submit attendees update and emit EDIT_SESSION_ATTENDEES', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-123',
          crn: 'S688890821',
          currentlyAttending: true,
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
    accreditedProgrammesManageAndDeliverService.updateSessionAttendees.mockResolvedValue('Updated')

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({ 'edit-session-attendees': ['referral-123'] })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/edit-session?editSessionMessage=Updated`)

    expect(sendAuditEvent).toHaveBeenCalledWith(
      'EDIT_SESSION_ATTENDEES',
      'user1',
      sessionId,
      'SEARCH_TERM',
      expect.objectContaining({ details: { referralId: ['referral-123'], groupId } }),
    )
    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).toHaveBeenCalledWith(
      'user1',
      sessionId,
      ['referral-123'],
    )
    expect(sendAuditEvent).not.toHaveBeenCalledWith(
      'VIEW_EDIT_SESSION_ATTENDEES',
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    )
  })

  it('preserves the restricted attendee and submits successfully when every remaining attendee is restricted access', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Secret', surname: 'Person' },
          referralId: 'referral-restricted',
          crn: 'S999999999',
          currentlyAttending: true,
          isExcluded: true,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
    accreditedProgrammesManageAndDeliverService.updateSessionAttendees.mockResolvedValue('Updated')

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({})
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/edit-session?editSessionMessage=Updated`)

    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).toHaveBeenCalledWith(
      'user1',
      sessionId,
      ['referral-restricted'],
    )
  })

  it('preserves an attending restricted attendee when every editable attendee is unchecked', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-authorised',
          crn: 'S688890821',
          currentlyAttending: true,
          isExcluded: false,
        },
        {
          name: { forename: 'Secret', surname: 'Person' },
          referralId: 'referral-restricted',
          crn: 'S999999999',
          currentlyAttending: true,
          isExcluded: true,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
    accreditedProgrammesManageAndDeliverService.updateSessionAttendees.mockResolvedValue('Updated')

    // Unchecking the only editable attendee means the browser posts no value for 'edit-session-attendees'
    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({})
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/edit-session?editSessionMessage=Updated`)

    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).toHaveBeenCalledWith(
      'user1',
      sessionId,
      ['referral-restricted'],
    )
  })

  it('still shows a validation error when no attendee is selected and there is no restricted attendee to preserve', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-authorised',
          crn: 'S688890821',
          currentlyAttending: true,
          isExcluded: false,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({})
      .expect(400)
      .expect(res => {
        expect(res.text).toContain('Select who should attend the session')
      })

    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).not.toHaveBeenCalled()
  })

  it('does not preserve a restricted attendee who is not currently attending', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-authorised',
          crn: 'S688890821',
          currentlyAttending: true,
          isExcluded: false,
        },
        {
          name: { forename: 'Secret', surname: 'Person' },
          referralId: 'referral-restricted',
          crn: 'S999999999',
          currentlyAttending: false,
          isExcluded: true,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
    accreditedProgrammesManageAndDeliverService.updateSessionAttendees.mockResolvedValue('Updated')

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({ 'edit-session-attendees': 'referral-authorised + Alex River' })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/edit-session?editSessionMessage=Updated`)

    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).toHaveBeenCalledWith(
      'user1',
      sessionId,
      ['referral-authorised'],
    )
  })

  it('preserves existing attendees while allowing new attendees to be added to a past session', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-existing',
          crn: 'S688890821',
          currentlyAttending: true,
          isExcluded: false,
        },
        {
          name: { forename: 'Jane', surname: 'Smith' },
          referralId: 'referral-new',
          crn: 'Y654321',
          currentlyAttending: false,
          isExcluded: false,
        },
      ],
    })
    const sessionDetails = GroupSessionDetailsFactory.build({ unformattedEndDate: '2024-02-01T14:00:00' })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(sessionDetails)
    accreditedProgrammesManageAndDeliverService.updateSessionAttendees.mockResolvedValue('Updated')

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({ 'edit-session-attendees': 'referral-new + Jane Smith' })
      .expect(302)
      .expect('Location', `/${groupId}/${sessionId}/edit-session?editSessionMessage=Updated`)

    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).toHaveBeenCalledWith(
      'user1',
      sessionId,
      ['referral-new', 'referral-existing'],
    )
  })

  it.each([false, true])(
    'allows an admin to update attendees of a past group session (catch-up: %s)',
    async isCatchup => {
      const attendees = editSessionAttendeesFactory.build({
        sessionType: 'GROUP',
        isCatchup,
        attendees: [
          {
            name: { forename: 'Alex', surname: 'River' },
            referralId: 'existing',
            crn: 'S688890821',
            currentlyAttending: true,
            isExcluded: false,
          },
          {
            name: { forename: 'Jane', surname: 'Smith' },
            referralId: 'new',
            crn: 'Y654321',
            currentlyAttending: false,
            isExcluded: false,
          },
          {
            name: { forename: 'Restricted', surname: 'Person' },
            referralId: 'restricted',
            crn: 'S999999999',
            currentlyAttending: true,
            isExcluded: true,
          },
        ],
      })
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(attendees)
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
        GroupSessionDetailsFactory.build({ unformattedEndDate: '2020-02-01T14:00:00' }),
      )
      accreditedProgrammesManageAndDeliverService.updateSessionAttendees.mockResolvedValue('Updated')
      const roleApp = appWithRoles([adminRole])
      const page = await request(roleApp).get('/111/6789/edit-session-attendees').expect(200)
      const { document } = new JSDOM(page.text).window
      expect(document.querySelector<HTMLInputElement>('input[value="existing + River, Alex"]')?.disabled).toBe(false)
      expect(document.querySelector<HTMLInputElement>('input[value="restricted + S999999999"]')?.disabled).toBe(true)
      expect(document.querySelector('.govuk-warning-text')?.textContent).toContain(
        'If you remove someone from a past session, their attendance record and notes for the session will be lost.',
      )
      expect(page.text).not.toContain('You cannot remove someone from a session that has already taken place.')

      await request(roleApp)
        .post('/111/6789/edit-session-attendees')
        .type('form')
        .send({ 'edit-session-attendees': 'new + Smith, Jane' })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).toHaveBeenCalledWith('user1', '6789', [
        'new',
        'restricted',
      ])
    },
  )

  it('prevents an admin removing every attendee from a past group session', async () => {
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(
      editSessionAttendeesFactory.build({
        attendees: [
          {
            name: { forename: 'Alex', surname: 'River' },
            referralId: 'existing',
            crn: 'S688890821',
            currentlyAttending: true,
            isExcluded: false,
          },
        ],
      }),
    )
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: '2020-02-01T14:00:00' }),
    )

    const response = await request(appWithRoles([adminRole]))
      .post('/111/6789/edit-session-attendees')
      .type('form')
      .send({})
      .expect(400)
    expect(response.text).toContain('Select who should attend the session')
    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).not.toHaveBeenCalled()
  })

  it('does not allow a forged selection to add a restricted participant', async () => {
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(
      editSessionAttendeesFactory.build({
        attendees: [
          {
            name: { forename: 'Restricted', surname: 'Person' },
            referralId: 'restricted',
            crn: 'S999999999',
            currentlyAttending: false,
            isExcluded: true,
          },
        ],
      }),
    )
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: '2020-02-01T14:00:00' }),
    )

    await request(appWithRoles([adminRole]))
      .post('/111/6789/edit-session-attendees')
      .type('form')
      .send({ 'edit-session-attendees': 'restricted + S999999999' })
      .expect(400)
    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).not.toHaveBeenCalled()
  })

  it('does not accept an unknown attendee in place of a selected participant', async () => {
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(
      editSessionAttendeesFactory.build(),
    )
    await request(appWithRoles([adminRole]))
      .post('/111/6789/edit-session-attendees')
      .type('form')
      .send({ 'edit-session-attendees': 'unknown' })
      .expect(400)
    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).not.toHaveBeenCalled()
  })

  it('does not update attendees when the session end date is invalid', async () => {
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: 'invalid' }),
    )
    await request(appWithRoles([]))
      .post('/111/6789/edit-session-attendees')
      .type('form')
      .send({ 'edit-session-attendees': 'referral-123' })
      .expect(500)
    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).not.toHaveBeenCalled()
  })

  it.each<[string, string[], 'GROUP' | 'ONE_TO_ONE', string, boolean]>([
    ['non-admin past group', [], 'GROUP', '2020-02-01T14:00:00', true],
    ['admin future group', [adminRole], 'GROUP', '2999-02-01T14:00:00', false],
    ['admin past one-to-one', [adminRole], 'ONE_TO_ONE', '2020-02-01T14:00:00', true],
  ])('does not show the warning for %s', async (_label, roles, sessionType, endDate, disabled) => {
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(
      editSessionAttendeesFactory.build({
        sessionType,
        attendees: [
          {
            name: { forename: 'Alex', surname: 'River' },
            referralId: 'existing',
            crn: 'S688890821',
            currentlyAttending: true,
            isExcluded: false,
          },
        ],
      }),
    )
    accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
      GroupSessionDetailsFactory.build({ unformattedEndDate: endDate }),
    )
    const response = await request(appWithRoles(roles)).get('/111/6789/edit-session-attendees').expect(200)
    const { document } = new JSDOM(response.text).window
    expect(document.querySelectorAll('.govuk-warning-text')).toHaveLength(0)
    expect(document.querySelector<HTMLInputElement>('input[name="edit-session-attendees"]')?.disabled).toBe(disabled)
  })

  it('still shows a validation error when nothing is selected and the only restricted attendee is not currently attending', async () => {
    const groupId = '111'
    const sessionId = '6789'
    const sessionAttendees = editSessionAttendeesFactory.build({
      attendees: [
        {
          name: { forename: 'Alex', surname: 'River' },
          referralId: 'referral-authorised',
          crn: 'S688890821',
          currentlyAttending: true,
          isExcluded: false,
        },
        {
          name: { forename: 'Secret', surname: 'Person' },
          referralId: 'referral-restricted',
          crn: 'S999999999',
          currentlyAttending: false,
          isExcluded: true,
        },
      ],
    })
    accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

    await request(app)
      .post(`/${groupId}/${sessionId}/edit-session-attendees`)
      .type('form')
      .send({})
      .expect(400)
      .expect(res => {
        expect(res.text).toContain('Select who should attend the session')
      })

    expect(accreditedProgrammesManageAndDeliverService.updateSessionAttendees).not.toHaveBeenCalled()
  })
})

describe('editSessionDateAndTime', () => {
  describe('GET /:groupId/:sessionId/edit-session-date-and-time', () => {
    it('should fetch session details with correct parameters and load page correctly', async () => {
      const sessionDetails = editSessionDetailsFactory.build()
      const sessionAttendees = editSessionAttendeesFactory.build()
      accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

      await request(app)
        .get(`/111/6789/edit-session-date-and-time`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Edit the session date and time')
        })
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_DATE_AND_TIME',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime).toHaveBeenCalledWith(
        'user1',
        '6789',
      )
    })
  })

  describe('POST /:groupId/:sessionId/edit-session-date-and-time', () => {
    it('should fetch session details with correct parameters and load page correctly', async () => {
      const sessionDetails = editSessionDetailsFactory.build({
        sessionDate: '3055-12-01',
      })
      const sessionAttendees = editSessionAttendeesFactory.build({ sessionType: 'GROUP' })
      accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

      await request(app)
        .post(`/111/6789/edit-session-date-and-time`)
        .type('form')
        .send({
          'session-details-date': '15/12/3055',
          'session-details-start-time-hour': '12',
          'session-details-start-time-minute': '59',
          'session-details-start-time-part-of-day': 'AM',
          'session-details-end-time-hour': '2',
          'session-details-end-time-minute': '30',
          'session-details-end-time-part-of-day': 'PM',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(`Redirecting to /111/6789/edit-group-days-and-times/reschedule`)
        })
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should submit directly when a future group session is moved to a past date', async () => {
      const sessionDetails = editSessionDetailsFactory.build({
        sessionDate: '3055-12-01',
        sessionStartTime: { hour: 10, minutes: 0, amOrPm: 'AM' },
        sessionEndTime: { hour: 12, minutes: 30, amOrPm: 'PM' },
      })
      const sessionAttendees = editSessionAttendeesFactory.build({ sessionType: 'GROUP', isCatchup: false })
      accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
      accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime.mockResolvedValue({
        message: 'Test message',
      })

      await request(app)
        .post(`/111/6789/edit-session-date-and-time`)
        .type('form')
        .send({
          'session-details-date': '1/1/2000',
          'session-details-start-time-hour': '9',
          'session-details-start-time-minute': '0',
          'session-details-start-time-part-of-day': 'AM',
          'session-details-end-time-hour': '11',
          'session-details-end-time-minute': '30',
          'session-details-end-time-part-of-day': 'AM',
        })
        .expect(302)
        .expect('Location', '/111/6789/edit-session?editSessionMessage=Test%20message')

      expect(sendAuditEvent).toHaveBeenCalledWith(
        'EDIT_SESSION_DATE_AND_TIME',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          sessionStartDate: '2000-01-01',
          sessionStartTime: { hour: 9, minutes: 0, amOrPm: 'AM' },
          sessionEndTime: { hour: 11, minutes: 30, amOrPm: 'AM' },
          rescheduleOtherSessions: false,
        },
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should submit directly for a past group session instead of redirecting to reschedule later sessions', async () => {
      const sessionDetails = editSessionDetailsFactory.build({
        sessionDate: '2000-01-01',
        sessionStartTime: { hour: 10, minutes: 0, amOrPm: 'AM' },
        sessionEndTime: { hour: 12, minutes: 30, amOrPm: 'PM' },
      })
      const sessionAttendees = editSessionAttendeesFactory.build({ sessionType: 'GROUP', isCatchup: false })
      accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)
      accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime.mockResolvedValue({
        message: 'Test message',
      })

      await request(app)
        .post(`/111/6789/edit-session-date-and-time`)
        .type('form')
        .send({
          'session-details-date': '1/1/2000',
          'session-details-start-time-hour': '9',
          'session-details-start-time-minute': '0',
          'session-details-start-time-part-of-day': 'AM',
          'session-details-end-time-hour': '11',
          'session-details-end-time-minute': '30',
          'session-details-end-time-part-of-day': 'AM',
        })
        .expect(302)
        .expect('Location', '/111/6789/edit-session?editSessionMessage=Test%20message')

      expect(sendAuditEvent).toHaveBeenCalledWith(
        'EDIT_SESSION_DATE_AND_TIME',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).toHaveBeenCalledWith(
        'user1',
        '6789',
        {
          sessionStartDate: '2000-01-01',
          sessionStartTime: { hour: 9, minutes: 0, amOrPm: 'AM' },
          sessionEndTime: { hour: 11, minutes: 30, amOrPm: 'AM' },
          rescheduleOtherSessions: false,
        },
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should redirect to reschedule page for an empty past group session moved to a past date', async () => {
      const sessionDetails = editSessionDetailsFactory.build({
        sessionDate: '2000-01-01',
        sessionStartTime: { hour: 10, minutes: 0, amOrPm: 'AM' },
        sessionEndTime: { hour: 12, minutes: 30, amOrPm: 'PM' },
        isEmptyGroup: true,
      })
      const sessionAttendees = editSessionAttendeesFactory.build({ sessionType: 'GROUP', isCatchup: false })
      accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

      await request(app)
        .post(`/111/6789/edit-session-date-and-time`)
        .type('form')
        .send({
          'session-details-date': '2/1/2000',
          'session-details-start-time-hour': '10',
          'session-details-start-time-minute': '0',
          'session-details-start-time-part-of-day': 'AM',
          'session-details-end-time-hour': '12',
          'session-details-end-time-minute': '30',
          'session-details-end-time-part-of-day': 'PM',
        })
        .expect(302)
        .expect('Location', '/111/6789/edit-group-days-and-times/reschedule')

      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).not.toHaveBeenCalled()
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should redirect to reschedule page when a past group session is moved to a future date', async () => {
      const sessionDetails = editSessionDetailsFactory.build({
        sessionDate: '2000-01-01',
        sessionStartTime: { hour: 10, minutes: 0, amOrPm: 'AM' },
        sessionEndTime: { hour: 12, minutes: 30, amOrPm: 'PM' },
      })
      const sessionAttendees = editSessionAttendeesFactory.build({ sessionType: 'GROUP', isCatchup: false })
      accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.getSessionAttendees.mockResolvedValue(sessionAttendees)

      await request(app)
        .post(`/111/6789/edit-session-date-and-time`)
        .type('form')
        .send({
          'session-details-date': '1/1/3055',
          'session-details-start-time-hour': '10',
          'session-details-start-time-minute': '0',
          'session-details-start-time-part-of-day': 'AM',
          'session-details-end-time-hour': '12',
          'session-details-end-time-minute': '30',
          'session-details-end-time-part-of-day': 'PM',
        })
        .expect(302)
        .expect('Location', '/111/6789/edit-group-days-and-times/reschedule')
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })
  })
})

describe('submitEditSessionDateAndTime', () => {
  const makeSessionData = (): Partial<SessionData> => ({
    editSessionDateAndTime: {
      sessionStartDate: '12/12/2026',
      sessionStartTime: {
        hour: 9,
        minutes: 30,
        amOrPm: 'AM',
      },
      sessionEndTime: {
        hour: 12,
        minutes: 0,
        amOrPm: 'PM',
      },
    },
  })
  describe('GET /:groupId/:sessionId/edit-group-days-and-times/reschedule', () => {
    it('should fetch session details with correct parameters and load page correctly', async () => {
      const sessionDetails = rescheduleSessionDetailsFactory.build()
      accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails.mockResolvedValue(sessionDetails)

      app = TestUtils.createTestAppWithSession(makeSessionData(), { accreditedProgrammesManageAndDeliverService })

      await request(app)
        .get(`/111/6789/edit-group-days-and-times/reschedule`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Rescheduling later sessions')
        })
      expect(accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails).toHaveBeenCalledWith(
        'user1',
        '6789',
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'VIEW_SUBMIT_EDIT_SESSION_DATE_AND_TIME',
        'user1',
        '6789',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
    })
  })

  describe('POST /:groupId/:sessionId/edit-group-days-and-times/reschedule', () => {
    it('should submit with rescheduleOtherSessions false when no is selected', async () => {
      const sessionDetails = rescheduleSessionDetailsFactory.build()
      accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails.mockResolvedValue(sessionDetails)

      app = TestUtils.createTestAppWithSession(makeSessionData(), { accreditedProgrammesManageAndDeliverService })

      accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime.mockResolvedValue({
        message: 'Test message',
      })

      await request(app)
        .post(`/111/6789/edit-group-days-and-times/reschedule`)
        .type('form')
        .send({
          'reschedule-other-sessions': 'false',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /111/6789/edit-session?editSessionMessage=${encodeURIComponent('Test message')}`,
          )
        })

      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).toHaveBeenCalledWith(
        'user1',
        sessionDetails.sessionId,
        expect.objectContaining({ rescheduleOtherSessions: false }),
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'EDIT_SESSION_DATE_AND_TIME',
        'user1',
        sessionDetails.sessionId,
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_SUBMIT_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should submit with rescheduleOtherSessions true when yes is selected', async () => {
      const sessionDetails = rescheduleSessionDetailsFactory.build()
      accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails.mockResolvedValue(sessionDetails)

      app = TestUtils.createTestAppWithSession(makeSessionData(), { accreditedProgrammesManageAndDeliverService })

      accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime.mockResolvedValue({
        message: 'Test message',
      })

      await request(app)
        .post(`/111/6789/edit-group-days-and-times/reschedule`)
        .type('form')
        .send({
          'reschedule-other-sessions': 'true',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Redirecting to /111/6789/edit-session?editSessionMessage=${encodeURIComponent('Test message')}`,
          )
        })

      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).toHaveBeenCalledWith(
        'user1',
        sessionDetails.sessionId,
        expect.objectContaining({ rescheduleOtherSessions: true }),
      )
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'EDIT_SESSION_DATE_AND_TIME',
        'user1',
        sessionDetails.sessionId,
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '111' }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_SUBMIT_EDIT_SESSION_DATE_AND_TIME',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should submit an already-formatted session date unchanged', async () => {
      const sessionDetails = rescheduleSessionDetailsFactory.build()
      accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails.mockResolvedValue(sessionDetails)
      const sessionData = makeSessionData()
      sessionData.editSessionDateAndTime.sessionStartDate = '2026-12-12'

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })
      accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime.mockResolvedValue({
        message: 'Test message',
      })

      await request(app)
        .post(`/111/6789/edit-group-days-and-times/reschedule`)
        .type('form')
        .send({
          'reschedule-other-sessions': 'true',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).toHaveBeenCalledWith(
        'user1',
        sessionDetails.sessionId,
        expect.objectContaining({
          sessionStartDate: '2026-12-12',
          rescheduleOtherSessions: true,
        }),
      )
    })

    it('should preserve the form date if the API update fails so the user can retry', async () => {
      const sessionDetails = rescheduleSessionDetailsFactory.build()
      const sessionData = makeSessionData()
      accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails.mockResolvedValue(sessionDetails)
      accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime
        .mockRejectedValueOnce(Object.assign(new Error('Temporary API failure'), { status: 503 }))
        .mockResolvedValueOnce({ message: 'Test message' })

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      await request(app)
        .post(`/111/6789/edit-group-days-and-times/reschedule`)
        .type('form')
        .send({
          'reschedule-other-sessions': 'true',
        })
        .expect(503)

      expect(sessionData.editSessionDateAndTime?.sessionStartDate).toBe('12/12/2026')

      await request(app)
        .post(`/111/6789/edit-group-days-and-times/reschedule`)
        .type('form')
        .send({
          'reschedule-other-sessions': 'true',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime).toHaveBeenLastCalledWith(
        'user1',
        sessionDetails.sessionId,
        expect.objectContaining({
          sessionStartDate: '2026-12-12',
          rescheduleOtherSessions: true,
        }),
      )
    })
  })
})

describe('editSessionFacilitators', () => {
  const editSessionFacilitatorsResponse = {
    pageTitle: 'Getting Started 1',
    facilitators: [
      {
        facilitatorName: { forename: 'Facilitator', surname: 'One' },
        facilitatorCode: 'F001',
        teamName: 'Team A',
        teamCode: 'TA01',
        currentlyFacilitating: true,
      },
      {
        facilitatorName: { forename: 'Facilitator', surname: 'Two' },
        facilitatorCode: 'F002',
        teamName: 'Team B',
        teamCode: 'TA02',
        currentlyFacilitating: false,
      },
    ],
  }

  describe('GET /:groupId/:sessionId/edit-session-facilitators', () => {
    it('should fetch session facilitators with correct parameters and load page correctly', async () => {
      accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators.mockResolvedValue(
        editSessionFacilitatorsResponse,
      )

      await request(app)
        .get(`/123/456/edit-session-facilitators`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Edit the session facilitators')
          expect(res.text).toContain('Getting Started 1')
        })

      expect(sendAuditEvent).toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_FACILITATORS',
        'user1',
        '456',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '123' }) }),
      )
      expect(accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators).toHaveBeenCalledWith(
        'user1',
        '456',
      )
    })

    it('should display facilitator options', async () => {
      accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators.mockResolvedValue(
        editSessionFacilitatorsResponse,
      )

      await request(app)
        .get(`/123/456/edit-session-facilitators`)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('Facilitator One')
          expect(res.text).toContain('Facilitator Two')
        })
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_FACILITATORS',
        'user1',
        '456',
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId: '123' }) }),
      )
    })
  })

  describe('POST /:groupId/:sessionId/edit-session-facilitators', () => {
    const groupId = randomUUID()
    const sessionId = randomUUID()
    it('should submit facilitators update successfully and redirect with success message', async () => {
      accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators.mockResolvedValue(
        editSessionFacilitatorsResponse,
      )
      accreditedProgrammesManageAndDeliverService.updateSessionFacilitators.mockResolvedValue(undefined)
      accreditedProgrammesManageAndDeliverService.getGroupSessionDetails.mockResolvedValue(
        GroupSessionDetailsFactory.build(),
      )

      const response = await request(app)
        .post(`/${groupId}/${sessionId}/edit-session-facilitators`)
        .type('form')
        .send({
          'edit-session-facilitator-0':
            '{"facilitatorForename":"Facilitator","facilitatorSurname":"One", "facilitatorCode":"F001", "teamName":"Team A", "teamCode":"TA01"}',
          'edit-session-facilitator-1':
            '{"facilitatorForename":"Facilitator","facilitatorSurname":"Two", "facilitatorCode":"F002", "teamName":"Team B", "teamCode":"TA02"}',
        })
        .expect(302)
        .expect(res => {
          expect(res.text).toContain(
            `Found. Redirecting to /${groupId}/${sessionId}/edit-session?editSessionMessage=${encodeURIComponent('The people responsible for this session have been updated.')}`,
          )
        })
      await request(app)
        .get(response.headers.location)
        .expect(200)
        .expect(res => {
          expect(res.text).toContain('The people responsible for this session have been updated.')
          expect(res.text).toContain('moj-alert--success')
        })
      expect(sendAuditEvent).toHaveBeenCalledWith(
        'EDIT_SESSION_FACILITATORS',
        'user1',
        sessionId,
        'SEARCH_TERM',
        expect.objectContaining({ details: expect.objectContaining({ groupId }) }),
      )
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_FACILITATORS',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should handle validation errors and display error messages', async () => {
      accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators.mockResolvedValue(
        editSessionFacilitatorsResponse,
      )

      await request(app)
        .post(`/${groupId}/${sessionId}/edit-session-facilitators`)
        .type('form')
        .send({
          'edit-session-facilitator-0': '',
        })
        .expect(400)
        .expect(res => {
          expect(res.text).toContain('Edit the session facilitators')
        })
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_FACILITATORS',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should store facilitators in session on successful submission', async () => {
      const sessionData: Partial<SessionData> = {}
      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators.mockResolvedValue(
        editSessionFacilitatorsResponse,
      )
      accreditedProgrammesManageAndDeliverService.updateSessionFacilitators.mockResolvedValue(undefined)

      const agent = request.agent(app)

      await agent
        .post(`/${groupId}/${sessionId}/edit-session-facilitators`)
        .type('form')
        .send({
          'edit-session-facilitator-0':
            '{"facilitatorForename":"Facilitator","facilitatorSurname":"One", "facilitatorCode":"F001", "teamName":"Team A", "teamCode":"TA01"}',
        })
        .expect(302)

      expect(accreditedProgrammesManageAndDeliverService.updateSessionFacilitators).toHaveBeenCalled()
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_FACILITATORS',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })

    it('should pass userInputData to presenter when validation fails', async () => {
      const sessionData: Partial<SessionData> = {
        sessionFacilitators: [],
      }
      accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators.mockResolvedValue(
        editSessionFacilitatorsResponse,
      )

      app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

      await request(app)
        .post(`/${groupId}/${sessionId}/edit-session-facilitators`)
        .type('form')
        .send({
          'edit-session-facilitator-0': '',
        })
        .expect(400)
        .expect(res => {
          expect(res.text).toContain('Edit the session facilitators')
        })
      expect(sendAuditEvent).not.toHaveBeenCalledWith(
        'VIEW_EDIT_SESSION_FACILITATORS',
        expect.anything(),
        expect.anything(),
        expect.anything(),
        expect.anything(),
      )
    })
  })
})
