import { ReferralCaseListItem } from '@manage-and-deliver-api'

import { Page } from '../shared/models/pagination'
import pageFactory from '../testutils/factories/pageFactory'
import referralCaseListItemFactory from '../testutils/factories/referralCaseListItem'
import TestUtils from '../testutils/testUtils'
import CaselistFilter from './caselistFilter'
import CaselistPresenter from './caselistPresenter'

jest.mock('../config')

describe(`filters`, () => {
  const caseListFilters = TestUtils.createCaseListFilters()

  const buildPresenter = (filter: CaselistFilter): CaselistPresenter => {
    const referralCaseListItem = referralCaseListItemFactory.build()
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    return new CaselistPresenter(1, referralCaseListItemPage, filter, '', true, caseListFilters, 2, 'test location')
  }

  describe('generateCohortCheckboxOptions', () => {
    it('should generate checkbox options for cohorts based on API data', () => {
      const presenter = buildPresenter({ cohort: undefined } as unknown as CaselistFilter)

      expect(presenter.generateCohortCheckboxOptions()).toEqual([
        { value: 'General offence', label: 'General offence', checked: false },
        { value: 'General offence LDC', label: 'General offence LDC', checked: false },
        { value: 'Sexual offence', label: 'Sexual offence', checked: false },
        { value: 'Sexual offence LDC', label: 'Sexual offence LDC', checked: false },
      ])
    })

    it('should mark the selected cohorts based on filter.cohort', () => {
      const presenter = buildPresenter({
        cohort: ['General offence', 'Sexual offence'],
      } as unknown as CaselistFilter)

      expect(presenter.generateCohortCheckboxOptions()).toEqual([
        { value: 'General offence', label: 'General offence', checked: true },
        { value: 'General offence LDC', label: 'General offence LDC', checked: false },
        { value: 'Sexual offence', label: 'Sexual offence', checked: true },
        { value: 'Sexual offence LDC', label: 'Sexual offence LDC', checked: false },
      ])
    })
  })

  describe('generateSexCheckboxOptions', () => {
    it('should generate checkbox options for sex', () => {
      const presenter = buildPresenter({ sex: undefined } as unknown as CaselistFilter)

      expect(presenter.generateSexCheckboxOptions()).toEqual([
        { value: 'Male', label: 'Male', checked: false },
        { value: 'Female', label: 'Female', checked: false },
      ])
    })

    it('should mark the selected sexes based on filter.sex', () => {
      const presenter = buildPresenter({ sex: ['Female'] } as unknown as CaselistFilter)

      expect(presenter.generateSexCheckboxOptions()).toEqual([
        { value: 'Male', label: 'Male', checked: false },
        { value: 'Female', label: 'Female', checked: true },
      ])
    })
  })

  describe('generateStatusCheckboxGroups', () => {
    it('should generate open and closed status groups based on API data', () => {
      const presenter = buildPresenter({ status: undefined } as unknown as CaselistFilter)

      const groups = presenter.generateStatusCheckboxGroups()

      expect(groups.map(group => group.label)).toEqual(['Open referrals', 'Closed referrals'])
      expect(groups[1].options).toEqual([
        { value: 'Programme complete', label: 'Programme complete', checked: false },
        { value: 'Withdrawn', label: 'Withdrawn', checked: false },
      ])
    })

    it('should mark the selected statuses based on filter.status', () => {
      const presenter = buildPresenter({
        status: ['Awaiting allocation', 'Withdrawn'],
      } as unknown as CaselistFilter)

      const groups = presenter.generateStatusCheckboxGroups()

      const openAwaitingAllocation = groups[0].options.find(option => option.value === 'Awaiting allocation')
      const closedWithdrawn = groups[1].options.find(option => option.value === 'Withdrawn')
      expect(openAwaitingAllocation?.checked).toBe(true)
      expect(closedWithdrawn?.checked).toBe(true)
    })
  })

  describe('generatePduCheckboxArgs', () => {
    it('should generate correct select items based on API data and select the correct PDU', () => {
      const testObject = {
        filter: { pdu: ['PDU1', 'PDU3'] } as CaselistFilter,
      }
      const referralCaseListItem = referralCaseListItemFactory.build()
      const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
        .pageContent([referralCaseListItem])
        .build() as Page<ReferralCaseListItem>
      const presenter = new CaselistPresenter(
        1,
        referralCaseListItemPage,
        testObject.filter,
        '',
        true,
        TestUtils.createCaseListFilters(),
        2,
        'test location',
      )

      expect(presenter.generatePDUCheckboxArgs()).toEqual([
        { text: 'PDU1', value: 'PDU1', checked: true },
        { text: 'PDU2', value: 'PDU2', checked: false },
        { text: 'PDU3', value: 'PDU3', checked: true },
      ])
    })
  })

  describe('generateReportingTeamCheckboxArgs', () => {
    it('should generate correct checkboxes based on API data and select the correct reporting team', () => {
      const testObject = {
        filter: { pdu: ['PDU1'], reportingTeam: ['Team2'] } as CaselistFilter,
      }
      const referralCaseListItem = referralCaseListItemFactory.build()
      const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
        .pageContent([referralCaseListItem])
        .build() as Page<ReferralCaseListItem>
      const presenter = new CaselistPresenter(
        1,
        referralCaseListItemPage,
        testObject.filter,
        '',
        true,
        TestUtils.createCaseListFilters(),
        2,
        'test location',
      )

      expect(presenter.generateReportingTeamCheckboxArgs()).toEqual([
        {
          text: 'Team1',
          value: 'Team1',
          checked: false,
        },
        {
          text: 'Team2',
          value: 'Team2',
          checked: true,
        },
      ])
    })
  })

  describe('getSubNavArgs', () => {
    it('should generate correct sub nav arguments when url params are present', () => {
      const testObject = {
        filter: { pdu: ['PDU1'], reportingTeam: ['Team2'] } as CaselistFilter,
      }
      const referralCaseListItem = referralCaseListItemFactory.build()
      const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
        .pageContent([referralCaseListItem])
        .build() as Page<ReferralCaseListItem>
      const presenter = new CaselistPresenter(
        1,
        referralCaseListItemPage,
        testObject.filter,
        'crnOrPersonName=&pdu=London&cohort=GENERAL_OFFENCE&status=Awaiting+allocation',
        true,
        TestUtils.createCaseListFilters(),
        2,
        'test location',
      )

      expect(presenter.getSubNavArgs()).toEqual({
        items: [
          {
            text: `Open referrals (100)`,
            href: `/region/open-referrals?crnOrPersonName=&pdu=London&cohort=GENERAL_OFFENCE&status=Awaiting+allocation`,
            active: true,
          },
          {
            text: `Closed referrals (2)`,
            href: `/region/closed-referrals?crnOrPersonName=&pdu=London&cohort=GENERAL_OFFENCE&status=Awaiting+allocation`,
            active: false,
          },
        ],
      })
    })
    it('should generate correct sub nav arguments when url params undefined', () => {
      const testObject = {
        filter: { pdu: ['PDU1'], reportingTeam: ['Team2'] } as CaselistFilter,
      }
      const referralCaseListItem = referralCaseListItemFactory.build()
      const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
        .pageContent([referralCaseListItem])
        .build() as Page<ReferralCaseListItem>
      const presenter = new CaselistPresenter(
        2,
        referralCaseListItemPage,
        testObject.filter,
        undefined,
        true,
        TestUtils.createCaseListFilters(),
        2,
        'test location',
      )

      expect(presenter.getSubNavArgs()).toEqual({
        items: [
          {
            text: `Open referrals (2)`,
            href: `/region/open-referrals`,
            active: false,
          },
          {
            text: `Closed referrals (100)`,
            href: `/region/closed-referrals`,
            active: true,
          },
        ],
      })
    })
  })
})

describe('resultsText', () => {
  it('should return blank when there are no results', () => {
    const filter = { status: undefined, cohort: undefined, crnOrPersonName: undefined } as CaselistFilter
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([])
      .build({ totalElements: 0, number: 0, size: 10, numberOfElements: 0 }) as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      filter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.resultsText).toBe('')
  })

  it('should show the current page range when results exist', () => {
    const filter = { status: undefined, cohort: undefined, crnOrPersonName: undefined } as CaselistFilter
    const referralCaseListItems = [
      referralCaseListItemFactory.build(),
      referralCaseListItemFactory.build(),
      referralCaseListItemFactory.build(),
    ]
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory.pageContent(referralCaseListItems).build({
      totalElements: 23,
      number: 2,
      size: 10,
      numberOfElements: referralCaseListItems.length,
    }) as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      filter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.resultsText).toBe(
      'Showing <strong>21</strong> to <strong>23</strong> of <strong>23</strong> results',
    )
  })

  it('should use singular wording when there is exactly one result', () => {
    const filter = { status: undefined, cohort: undefined, crnOrPersonName: undefined } as CaselistFilter
    const referralCaseListItems = [referralCaseListItemFactory.build()]
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory.pageContent(referralCaseListItems).build({
      totalElements: 1,
      number: 0,
      size: 10,
      numberOfElements: 1,
    }) as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      filter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.resultsText).toBe('Showing <strong>1</strong> to <strong>1</strong> of <strong>1</strong> result')
  })

  it('should use plural wording when there is exactly one result when feature flag is disabled', () => {
    const filter = { status: undefined, cohort: undefined, crnOrPersonName: undefined } as CaselistFilter
    const referralCaseListItems = [referralCaseListItemFactory.build()]
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory.pageContent(referralCaseListItems).build({
      totalElements: 1,
      number: 0,
      size: 10,
      numberOfElements: 1,
    }) as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      filter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.resultsText).toBe('Showing <strong>1</strong> to <strong>1</strong> of <strong>1</strong> result')
  })
})

describe('text', () => {
  it('should return the expected page heading and sub heading text', () => {
    const filter = { status: undefined, cohort: undefined, crnOrPersonName: undefined } as CaselistFilter
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([])
      .build({ totalElements: 0, number: 0, size: 10, numberOfElements: 0 }) as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      filter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.text).toEqual({
      pageSubHeading: 'Building Choices: moderate intensity',
      pageHeading: 'Case list',
    })
  })
})

describe('getCaseloadTableArgs', () => {
  it('configures accessible sortable table headers', () => {
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.getCaseloadTableArgs().attributes).toEqual({
      'data-caselist-table': 'true',
      'data-module': 'moj-sortable-table',
    })
    expect(presenter.getCaseloadTableArgs().head).toEqual([
      {
        html: '<a href="?sort=personName%2Cdesc">Name and CRN</a>',
        attributes: { 'aria-sort': 'ascending', 'data-sort-url': '?sort=personName%2Cdesc' },
      },
      {
        html: '<a href="?sort=pduName%2Casc">PDU</a>',
        attributes: { 'aria-sort': 'none', 'data-sort-url': '?sort=pduName%2Casc' },
      },
      {
        html: '<a href="?sort=reportingTeam%2Casc">Reporting team</a>',
        attributes: { 'aria-sort': 'none', 'data-sort-url': '?sort=reportingTeam%2Casc' },
      },
      {
        html: '<a href="?sort=sentenceEndDate%2Casc">Sentence end date</a>',
        attributes: { 'aria-sort': 'none', 'data-sort-url': '?sort=sentenceEndDate%2Casc' },
      },
      {
        html: '<a href="?sort=cohort%2Casc">Cohort</a>',
        attributes: { 'aria-sort': 'none', 'data-sort-url': '?sort=cohort%2Casc' },
      },
      {
        html: '<a href="?sort=sex%2Casc">Sex</a>',
        attributes: { 'aria-sort': 'none', 'data-sort-url': '?sort=sex%2Casc' },
      },
      {
        html: '<a href="?sort=status%2Casc">Referral status</a>',
        attributes: { 'aria-sort': 'none', 'data-sort-url': '?sort=status%2Casc' },
      },
    ])
  })
})

describe('generateTableRows', () => {
  const caseListFilters = TestUtils.createCaseListFilters()

  it('should generate complete table rows with all columns for a single referral', () => {
    const referralCaseListItem = referralCaseListItemFactory.build({
      referralId: 'REF123',
      personName: { forename: 'Jane', surname: 'Doe' },
      crn: 'X987654',
      pdu: 'Manchester PDU',
      reportingTeam: 'Team Bravo',
      sentenceEndDate: '2024-06-15',
      sentenceEndDateSource: 'REQUIREMENT',
      cohort: 'GENERAL_OFFENCE',
      hasLdc: false,
      sex: 'Female',
      referralStatus: 'Awaiting allocation',
      statusLabelColour: 'teal',
    })
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()
    const sentenceEndDateTimestamp = new Date('15 June 2024').getTime()

    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveLength(7)
    expect(rows[0][0]).toEqual({
      html: `<a href='/referral-details/REF123/referral-summary'>Doe, Jane</a><span aria-hidden="true">X987654</span><span class="govuk-visually-hidden">X 9 8 7 6 5 4</span>`,
      attributes: { 'data-sort-value': 'Doe, Jane' },
    })
    expect(rows[0][1]).toEqual({ text: 'Manchester PDU' })
    expect(rows[0][2]).toEqual({ text: 'Team Bravo' })
    expect(rows[0][3]).toEqual({
      html: `15 June 2024 <br> Order end date`,
      attributes: { 'data-sort-value': sentenceEndDateTimestamp },
    })
    expect(rows[0][4]).toEqual({ html: 'General offence' })
    expect(rows[0][5]).toEqual({ text: 'Female' })
    expect(rows[0][6]).toEqual({
      html: `<strong class="govuk-tag govuk-tag--teal">Awaiting allocation</strong>`,
      attributes: { 'data-sort-value': 'Awaiting allocation' },
    })
  })

  it.each([
    {
      scenario: 'a licence case with a licence end date',
      sentenceEndDateSource: 'LICENCE_CONDITION' as const,
      licenceExpiryDate: '2024-09-20',
      sentenceEndDate: '2024-08-10',
      html: '20 September 2024 <br> Licence end date',
      sortValue: new Date('20 September 2024').getTime(),
    },
    {
      scenario: 'a licence case with no licence end date',
      sentenceEndDateSource: 'LICENCE_CONDITION' as const,
      licenceExpiryDate: null,
      sentenceEndDate: '2024-08-10',
      html: '10 August 2024 <br> Calculated expected end date',
      sortValue: new Date('10 August 2024').getTime(),
    },
    {
      scenario: 'a licence case with no licence or calculated expected end date',
      sentenceEndDateSource: 'LICENCE_CONDITION' as const,
      licenceExpiryDate: null,
      sentenceEndDate: null,
      html: 'No information available',
      sortValue: 0,
    },
    {
      scenario: 'a requirement case with no sentence end date',
      sentenceEndDateSource: 'REQUIREMENT' as const,
      licenceExpiryDate: null,
      sentenceEndDate: null,
      html: 'No information available',
      sortValue: 0,
    },
  ])(
    'should generate the correct sentence end date for $scenario',
    ({ sentenceEndDateSource, licenceExpiryDate, sentenceEndDate, html, sortValue }) => {
      const referralCaseListItem = referralCaseListItemFactory.build({
        sentenceEndDate,
        licenceExpiryDate,
        sentenceEndDateSource,
      })
      const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
        .pageContent([referralCaseListItem])
        .build() as Page<ReferralCaseListItem>
      const presenter = new CaselistPresenter(
        1,
        referralCaseListItemPage,
        {} as CaselistFilter,
        '',
        true,
        caseListFilters,
        0,
        'test location',
      )

      const rows = presenter.generateTableRows()

      expect(rows[0][3]).toEqual({
        html,
        attributes: { 'data-sort-value': sortValue },
      })
    },
  )

  it('should display LDC badge for cohorts with LDC', () => {
    const generalLdc = referralCaseListItemFactory.build({
      cohort: 'GENERAL_OFFENCE',
      hasLdc: true,
      sentenceEndDate: '2024-06-15',
      sentenceEndDateSource: 'REQUIREMENT',
    })
    const sexualLdc = referralCaseListItemFactory.build({
      cohort: 'SEXUAL_OFFENCE',
      hasLdc: true,
      sentenceEndDate: '2024-06-15',
      sentenceEndDateSource: 'REQUIREMENT',
    })
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([generalLdc, sexualLdc])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()

    expect(rows[0][4]).toEqual({
      html: 'General offence<br/><span class="moj-badge moj-badge--bright-purple">LDC</span>',
    })
    expect(rows[1][4]).toEqual({
      html: 'Sexual offence<br/><span class="moj-badge moj-badge--bright-purple">LDC</span>',
    })
  })

  it('should display RESTRICTED ACCESS badge in the name column when the referral is an LAO case', () => {
    const laoReferral = referralCaseListItemFactory.build({
      referralId: 'REF999',
      personName: { forename: 'John', surname: 'Smith' },
      crn: 'X111222',
      isLimitedAccessOffender: true,
    })
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([laoReferral])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()

    expect(rows[0][0]).toEqual({
      html: `<a href='/referral-details/REF999/referral-summary'>Smith, John</a><span aria-hidden="true">X111222</span><span class="govuk-visually-hidden">X 1 1 1 2 2 2</span><br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span>`,
      attributes: { 'data-sort-value': 'Smith, John' },
    })
  })

  it('should not display RESTRICTED ACCESS badge in the name column when the referral is not an LAO case', () => {
    const nonLaoReferral = referralCaseListItemFactory.build({
      referralId: 'REF888',
      personName: { forename: 'Jane', surname: 'Doe' },
      crn: 'X333444',
      isLimitedAccessOffender: false,
    })
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([nonLaoReferral])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()

    expect(rows[0][0]).toEqual({
      html: `<a href='/referral-details/REF888/referral-summary'>Doe, Jane</a><span aria-hidden="true">X333444</span><span class="govuk-visually-hidden">X 3 3 3 4 4 4</span>`,
      attributes: { 'data-sort-value': 'Doe, Jane' },
    })
  })

  it('should generate multiple rows with correct sort values', () => {
    const referralCaseListItems = [
      referralCaseListItemFactory.build({
        personName: { forename: 'Alice', surname: 'Johnson' },
        sentenceEndDate: '2024-06-15',
        sentenceEndDateSource: 'REQUIREMENT',
      }),
      referralCaseListItemFactory.build({
        personName: { forename: 'Bob', surname: 'Williams' },
        sentenceEndDate: '2024-07-20',
        sentenceEndDateSource: 'LICENCE_CONDITION',
      }),
    ]
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent(referralCaseListItems)
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()

    expect(rows).toHaveLength(2)
    expect((rows[0][0] as { attributes?: Record<string, string | number> }).attributes?.['data-sort-value']).toBe(
      'Johnson, Alice',
    )
    expect((rows[1][0] as { attributes?: Record<string, string | number> }).attributes?.['data-sort-value']).toBe(
      'Williams, Bob',
    )
  })

  it('should return empty array when no referrals provided', () => {
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()

    expect(rows).toHaveLength(0)
  })

  it('should replace restricted fields with "Restricted" when the referral is excluded', () => {
    const referralCaseListItem = referralCaseListItemFactory.build({
      referralId: 'REF999',
      personName: { forename: 'Restricted', surname: 'Person' },
      crn: 'X111222',
      pdu: 'Manchester PDU',
      reportingTeam: 'Team Bravo',
      sentenceEndDate: '2024-06-15',
      sentenceEndDateSource: 'REQUIREMENT',
      cohort: 'GENERAL_OFFENCE',
      hasLdc: false,
      referralStatus: 'Awaiting allocation',
      statusLabelColour: 'teal',
      isExcluded: true,
    })
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()

    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveLength(7)
    expect(rows[0][0]).toEqual({
      html: `<span aria-hidden="true">X111222</span><span class="govuk-visually-hidden">X 1 1 1 2 2 2</span>`,
      attributes: { 'data-sort-value': 'X111222', 'data-excluded': 'true' },
    })
    expect(rows[0][1]).toEqual({ text: 'Restricted' })
    expect(rows[0][2]).toEqual({ text: 'Restricted' })
    expect(rows[0][3]).toEqual({
      html: 'Restricted',
      attributes: { 'data-sort-value': 0 },
    })
    expect(rows[0][4]).toEqual({ html: 'Restricted' })
    expect(rows[0][5]).toEqual({ text: 'Restricted' })
    expect(rows[0][6]).toEqual({
      html: `<strong class="govuk-tag govuk-tag--teal">Awaiting allocation</strong>`,
      attributes: { 'data-sort-value': 'Awaiting allocation' },
    })
  })

  it('should sort excluded referrals to the end of the list', () => {
    const referralCaseListItems = [
      referralCaseListItemFactory.build({
        personName: { forename: 'Excluded', surname: 'One' },
        crn: 'X000001',
        isExcluded: true,
      }),
      referralCaseListItemFactory.build({ personName: { forename: 'Included', surname: 'One' }, isExcluded: false }),
      referralCaseListItemFactory.build({
        personName: { forename: 'Excluded', surname: 'Two' },
        crn: 'X000002',
        isExcluded: true,
      }),
      referralCaseListItemFactory.build({ personName: { forename: 'Included', surname: 'Two' }, isExcluded: false }),
    ]
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent(referralCaseListItems)
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      caseListFilters,
      0,
      'test location',
    )

    const rows = presenter.generateTableRows()
    const sortValues = rows.map(
      row => (row[0] as { attributes?: Record<string, string | number> }).attributes?.['data-sort-value'],
    )

    expect(sortValues).toEqual(['One, Included', 'Two, Included', 'X000001', 'X000002'])
  })
})

describe('tableCaptionClass', () => {
  it('should return govuk-visually-hidden when there are no rows', () => {
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([])
      .build({ totalElements: 0, number: 0, size: 10, numberOfElements: 0 }) as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.tableCaptionClass).toBe('govuk-visually-hidden')
  })

  it('should return govuk-table__caption--m when rows exist', () => {
    const referralCaseListItem = referralCaseListItemFactory.build()
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.tableCaptionClass).toBe('govuk-table__caption--m')
  })
})

describe('tableCaption', () => {
  it('should return Open referrals for the open section', () => {
    const referralCaseListItem = referralCaseListItemFactory.build()
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.tableCaption).toBe('Open referrals')
  })

  it('should return Closed referrals for the closed section', () => {
    const referralCaseListItem = referralCaseListItemFactory.build()
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      2,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      false,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.tableCaption).toBe('Closed referrals')
  })
})

describe('pageTitle', () => {
  it('should return "Building Choices open referrals" for open referrals', () => {
    const referralCaseListItem = referralCaseListItemFactory.build()
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      1,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.pageTitle).toBe('Building Choices open referrals')
  })

  it('should return "Building Choices closed referrals" for closed referrals', () => {
    const referralCaseListItem = referralCaseListItemFactory.build()
    const referralCaseListItemPage: Page<ReferralCaseListItem> = pageFactory
      .pageContent([referralCaseListItem])
      .build() as Page<ReferralCaseListItem>
    const presenter = new CaselistPresenter(
      2,
      referralCaseListItemPage,
      {} as CaselistFilter,
      '',
      false,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.pageTitle).toBe('Building Choices closed referrals')
  })
})

describe('generateNoResultsString', () => {
  const emptyPage: Page<ReferralCaseListItem> = pageFactory.pageContent([]).build() as Page<ReferralCaseListItem>

  it('returns clear-filters guidance when no results exist in either section', () => {
    const presenter = new CaselistPresenter(
      1,
      emptyPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.generateNoResultsString()).toBe('No results found. Clear or change the filters.')
  })

  it('returns open-referrals message with closed count when on open section', () => {
    const presenter = new CaselistPresenter(
      1,
      emptyPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      3,
      'test location',
    )

    expect(presenter.generateNoResultsString()).toBe('No results in open referrals. 3 results in closed referrals.')
  })

  it('returns singular result wording when closed count is one on open section', () => {
    const presenter = new CaselistPresenter(
      1,
      emptyPage,
      {} as CaselistFilter,
      '',
      true,
      TestUtils.createCaseListFilters(),
      1,
      'test location',
    )

    expect(presenter.generateNoResultsString()).toBe('No results in open referrals. 1 result in closed referrals.')
  })

  it('returns closed-referrals message with open count when on closed section', () => {
    const presenter = new CaselistPresenter(
      2,
      emptyPage,
      {} as CaselistFilter,
      '',
      false,
      TestUtils.createCaseListFilters(),
      5,
      'test location',
    )

    expect(presenter.generateNoResultsString()).toBe('No results in closed referrals. 5 results in open referrals.')
  })

  it('returns singular result wording when open count is one on closed section', () => {
    const presenter = new CaselistPresenter(
      2,
      emptyPage,
      {} as CaselistFilter,
      '',
      false,
      TestUtils.createCaseListFilters(),
      1,
      'test location',
    )

    expect(presenter.generateNoResultsString()).toBe('No results in closed referrals. 1 result in open referrals.')
  })

  it('returns clear-filters guidance for closed section when other count is zero', () => {
    const presenter = new CaselistPresenter(
      2,
      emptyPage,
      {} as CaselistFilter,
      '',
      false,
      TestUtils.createCaseListFilters(),
      0,
      'test location',
    )

    expect(presenter.generateNoResultsString()).toBe('No results found. Clear or change the filters.')
  })
})
