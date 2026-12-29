import { CaseListReferrals } from '@manage-and-deliver-api'
import { JSDOM } from 'jsdom'
import { Express } from 'express'
import request from 'supertest'
import { SessionData } from 'express-session'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import caseListReferralsFactory from '../testutils/factories/caseListReferralsFactory'
import TestUtils from '../testutils/testUtils'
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
  const sessionData: Partial<SessionData> = {
    userRegion: { regionDescription: 'Test Location', regionCode: 'ABC123' },
  }
  app = TestUtils.createTestAppWithSession(sessionData, { accreditedProgrammesManageAndDeliverService })

  const caseListReferrals: CaseListReferrals = caseListReferralsFactory.build()
  accreditedProgrammesManageAndDeliverService.getOpenCaselist.mockResolvedValue(caseListReferrals)
  accreditedProgrammesManageAndDeliverService.getClosedCaselist.mockResolvedValue(caseListReferrals)
})

describe(`Caselist controller`, () => {
  test.each([
    [
      '/region/open-referrals?cohort=Sexual offence&status=Awaiting+assessment',
      'Sexual offence',
      'Awaiting assessment',
      undefined,
      undefined,
    ],
    [`/region/open-referrals`, undefined, undefined, undefined, undefined],
    ['/region/closed-referrals', undefined, undefined, undefined, undefined],
    [
      '/region/open-referrals?cohort=General offence LDC&status=Programme+complete',
      'General offence LDC',
      'Programme complete',
      undefined,
      undefined,
    ],
    ['/region/open-referrals?pdu=PDU1&reportingTeam=Team1', undefined, undefined, ['PDU1'], 'Team1'],
  ])(
    `should set the correct filters based on the url provided %s`,
    async (url: string, cohortValue, referralStatusValue, pduValue, reportingTeamValue) => {
      await request(app)
        .get(url)
        .expect(200)
        .expect(res => {
          expect(res.ok)
          const { document } = new JSDOM(res.text).window
          const checkedCohort = document.querySelector('input[name="cohort"]:checked')?.getAttribute('value')
          expect(checkedCohort).toBe(cohortValue)
          const checkedStatus = document.querySelector('input[name="status"]:checked')?.getAttribute('value')
          expect(checkedStatus).toBe(referralStatusValue)
        })
        .then(() => {
          expect(sendAuditEvent).toHaveBeenCalledWith(
            url.startsWith('/region/open-referrals') ? 'SEARCH_OPEN_CASELIST' : 'SEARCH_CLOSED_CASELIST',
            'user1',
            undefined,
            'NOT_APPLICABLE',
            {
              filter: {
                pdu: pduValue,
                reportingTeam: reportingTeamValue ? [reportingTeamValue] : undefined,
                status: referralStatusValue ? [referralStatusValue] : undefined,
                cohort: cohortValue ? [cohortValue] : undefined,
              },
            },
          )
        })
    },
  )

  it('refetches open referrals without stale reporting teams when the selected PDU changes', async () => {
    const firstResponse = caseListReferralsFactory.build({
      filters: TestUtils.createCaseListFilters(),
    })
    const secondResponse = caseListReferralsFactory.build({
      filters: TestUtils.createCaseListFilters(),
    })

    accreditedProgrammesManageAndDeliverService.getOpenCaselist
      .mockResolvedValueOnce(firstResponse)
      .mockResolvedValueOnce(secondResponse)

    await request(app).get('/region/open-referrals?pdu=PDU2&reportingTeam=Team1').expect(200)

    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenNthCalledWith(
      1,
      'user1',
      { page: 0, size: 50, sort: ['personForename,asc'] },
      { pdu: ['PDU2'], reportingTeam: ['Team1'] },
    )
    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenNthCalledWith(
      2,
      'user1',
      { page: 0, size: 50, sort: ['personForename,asc'] },
      { pdu: ['PDU2'] },
    )
  })

  it('sorts open referrals through the API before pagination', async () => {
    await request(app).get('/region/open-referrals?sort=sentenceEndDate,desc').expect(200)

    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenCalledWith(
      'user1',
      { page: 0, size: 50, sort: ['sentenceEndDate,desc'] },
      {},
    )
  })

  test.each([
    ['/region/open-referrals', 'getOpenCaselist'],
    ['/region/closed-referrals', 'getClosedCaselist'],
  ] as const)('maps the name sort to personForename for %s', async (url, serviceMethod) => {
    const defaultResponse = await request(app).get(url).expect(200)
    expect(accreditedProgrammesManageAndDeliverService[serviceMethod]).toHaveBeenLastCalledWith(
      'user1',
      { page: 0, size: 50, sort: ['personForename,asc'] },
      {},
    )
    expect(new JSDOM(defaultResponse.text).window.document.querySelector('thead th')?.getAttribute('aria-sort')).toBe(
      'ascending',
    )

    const response = await request(app).get(`${url}?sort=personName,desc`).expect(200)
    expect(accreditedProgrammesManageAndDeliverService[serviceMethod]).toHaveBeenLastCalledWith(
      'user1',
      { page: 0, size: 50, sort: ['personForename,desc'] },
      {},
    )
    const { document } = new JSDOM(response.text).window
    expect(document.querySelector('thead th')?.getAttribute('aria-sort')).toBe('descending')
    expect(document.querySelector('thead th a')?.getAttribute('href')).toBe('?sort=personName%2Casc')
  })

  it('uses the default sort when an unsupported sort field is requested', async () => {
    await request(app).get('/region/open-referrals?sort=unknown,desc').expect(200)

    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenCalledWith(
      'user1',
      { page: 0, size: 50, sort: ['personForename,asc'] },
      {},
    )
  })

  it('uses the default sort when an unsupported sort direction is requested', async () => {
    await request(app).get('/region/open-referrals?sort=personName,not-a-direction').expect(200)

    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenCalledWith(
      'user1',
      { page: 0, size: 50, sort: ['personForename,asc'] },
      {},
    )
  })

  test.each(['not-a-page', '-1', '0', '1.5'])('uses the first page when page=%s is requested', async page => {
    await request(app).get(`/region/open-referrals?page=${page}`).expect(200)

    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenCalledWith(
      'user1',
      { page: 0, size: 50, sort: ['personForename,asc'] },
      {},
    )
  })

  it('uses the requested one-indexed page when a positive integer page is requested', async () => {
    await request(app).get('/region/open-referrals?page=3').expect(200)

    expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenCalledWith(
      'user1',
      { page: 2, size: 50, sort: ['personForename,asc'] },
      {},
    )
  })

  test.each(['/region/open-referrals', '/region/closed-referrals'])(
    'keeps the requested sort in headers and pagination for %s',
    async url => {
      const response = await request(app).get(`${url}?page=2&sort=sex,desc`).expect(200)
      const { document } = new JSDOM(response.text).window

      expect(document.querySelectorAll('thead th')[5]?.getAttribute('aria-sort')).toBe('descending')
      expect(
        Array.from(document.querySelectorAll('.govuk-pagination a')).some(link =>
          link.getAttribute('href')?.includes('sort=sex%2Cdesc'),
        ),
      ).toBe(true)
    },
  )

  test.each(['/region/open-referrals?sort=sex,desc,extra', '/region/open-referrals?sort=sex,desc&sort=status,asc'])(
    'uses the default sort for malformed sort parameters: %s',
    async url => {
      const response = await request(app).get(url).expect(200)
      const { document } = new JSDOM(response.text).window

      expect(accreditedProgrammesManageAndDeliverService.getOpenCaselist).toHaveBeenCalledWith(
        'user1',
        { page: 0, size: 50, sort: ['personForename,asc'] },
        {},
      )
      expect(document.querySelectorAll('thead th')[0]?.getAttribute('aria-sort')).toBe('ascending')
      expect(document.querySelectorAll('thead th')[5]?.getAttribute('aria-sort')).toBe('none')
    },
  )
})
