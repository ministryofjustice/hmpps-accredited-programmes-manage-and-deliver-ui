import request from 'supertest'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import TestUtils from '../testutils/testUtils'

jest.mock('../services/accreditedProgrammesManageAndDeliverService')
jest.mock('../data/hmppsAuthClient')
jest.mock('../services/auditService')

describe('Reviewing a one-to-one session', () => {
  it.each(['SCHEDULED', 'CATCH_UP'] as const)('shows the surname first for %s sessions', async sessionScheduleType => {
    const service = new AccreditedProgrammesManageAndDeliverService(
      jest.fn(),
    ) as jest.Mocked<AccreditedProgrammesManageAndDeliverService>
    service.getIndividualSessionDetails.mockResolvedValue({
      facilitators: [],
      groupMembers: [{ referralId: 'ref-123', crn: 'X123456', name: { forename: 'Magdalena', surname: "O'Reilly" } }],
      suggestedDate: '01/01/3055',
    })
    const app = TestUtils.createTestAppWithSession(
      {
        sessionScheduleData: {
          groupOrOneToOne: 'ONE_TO_ONE',
          sessionScheduleType,
          sessionName: 'Getting started one-to-one',
          headingText: 'Schedule a session',
        },
      },
      { accreditedProgrammesManageAndDeliverService: service },
    )
    const agent = request.agent(app)

    const details = await agent.get('/group-1/module-1/schedule-session-details').expect(200)
    expect(details.text).toContain('value="ref-123 + O&#39;Reilly, Magdalena"')

    await agent
      .post('/group-1/module-1/schedule-session-details')
      .send({
        'session-details-who': "ref-123 + O'Reilly, Magdalena",
        'session-details-date': '01/01/3055',
        'session-details-start-time-hour': '9',
        'session-details-start-time-minute': '0',
        'session-details-start-time-part-of-day': 'AM',
        'session-details-end-time-hour': '10',
        'session-details-end-time-minute': '0',
        'session-details-end-time-part-of-day': 'AM',
        'session-details-facilitator-0': JSON.stringify({
          facilitatorForename: 'Alex',
          facilitatorSurname: 'Jones',
          facilitatorCode: 'FAC1',
          teamName: 'Team A',
          teamCode: 'A',
        }),
      })
      .expect(302)

    const review = await agent.get('/group-1/module-1/session-review-details').expect(200)
    expect(review.text).toContain('O&#39;Reilly, Magdalena: Getting started one-to-one')
    expect(review.text).toMatch(/<dt[^>]*>\s*Participant\s*<\/dt>\s*<dd[^>]*>\s*O&#39;Reilly, Magdalena\s*<\/dd>/)
  })
})
