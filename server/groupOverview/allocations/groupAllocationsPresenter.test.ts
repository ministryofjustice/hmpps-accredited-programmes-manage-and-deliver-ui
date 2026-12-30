import ProgrammeGroupOverviewFactory from '../../testutils/factories/programmeGroupAllocationsFactory'
import GroupAllocationsFilter from './groupAllocationsFilter'
import GroupAllocationsPresenter, { GroupAllocationsPageSection } from './groupAllocationsPresenter'

afterEach(() => {
  jest.restoreAllMocks()
})

describe('GroupAllocationsPresenter', () => {
  it.each([
    [GroupAllocationsPageSection.Allocated, 'generateAllocatedTableArgs'],
    [GroupAllocationsPageSection.Waitlist, 'generateWaitlistTableArgs'],
  ] as const)('safely displays surname-first names in section %s', (section, method) => {
    const base = ProgrammeGroupOverviewFactory.allocatedList().build()
    const group = {
      ...base,
      pagedGroupData: {
        ...base.pagedGroupData,
        content: [{ ...base.pagedGroupData.content[0], personName: { forename: 'Jo & Pat', surname: "O'Reilly" } }],
      },
    }
    const presenter = new GroupAllocationsPresenter(section, group, '1234', GroupAllocationsFilter.empty())
    const [selection, name] = presenter[method]()[0]

    expect(selection).toEqual(expect.objectContaining({ html: expect.stringContaining('O&#39;Reilly, Jo &amp; Pat') }))
    expect(name).toEqual(
      expect.objectContaining({
        html: expect.stringContaining('>O&#39;Reilly, Jo &amp; Pat</a>'),
        attributes: { 'data-sort-value': "O'Reilly, Jo & Pat" },
      }),
    )
  })

  describe('pageTitle', () => {
    it('returns "Group allocations" when section is Allocated', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        filterObject,
      )

      expect(presenter.pageTitle).toEqual('Group allocations')
    })

    it('returns "Building Choices waitlist" when section is Waitlist', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )

      expect(presenter.pageTitle).toEqual('Building Choices waitlist')
    })
  })

  describe('generateTableHeadings', () => {
    it('should return the correct table headings for allocated list', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generateTableHeadings()).toEqual([
        { text: 'Remove from group' },
        { text: 'Name and CRN', attributes: { 'aria-sort': 'ascending' } },
        { text: 'Sentence end date', attributes: { 'aria-sort': 'none' } },
        { text: 'Referral status', attributes: { 'aria-sort': 'none' } },
      ])
    })
    it('should return the correct table headings for waitlist', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generateTableHeadings()).toEqual([
        { text: 'Add to group' },
        { text: 'Name and CRN', attributes: { 'aria-sort': 'ascending' } },
        { text: 'Sentence end date', attributes: { 'aria-sort': 'none' } },
        { text: 'Cohort', attributes: { 'aria-sort': 'none' } },
        { text: 'Age', attributes: { 'aria-sort': 'none' } },
        { text: 'Sex', attributes: { 'aria-sort': 'none' } },
        { text: 'PDU', attributes: { 'aria-sort': 'none' } },
        { text: 'Reporting team', attributes: { 'aria-sort': 'none' } },
      ])
    })
  })
  describe('generateWaitlistTableArgs', () => {
    it('should return the correct table args for waitlist', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const groupOverview = ProgrammeGroupOverviewFactory.waitlist().build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      const firstSentenceEndDateTimestamp = new Date('28 April 2027').getTime()
      const secondSentenceEndDateTimestamp = new Date('14 April 2028').getTime()
      expect(presenter.generateWaitlistTableArgs()).toEqual([
        [
          {
            html: `<div class="govuk-radios govuk-radios--small group-details-table">
                  <div class="govuk-radios__item">
                    <input id='39fde7e8-d2e3-472b-8364-5848bf673aa6' value='39fde7e8-d2e3-472b-8364-5848bf673aa6' type="radio" name="add-to-group" class="govuk-radios__input">
                    <label class="govuk-label govuk-radios__label" for="39fde7e8-d2e3-472b-8364-5848bf673aa6">
                      <span class="govuk-visually-hidden">Add Schiller, Edgar to the group</span>
                    </label>
                  </div>
                 </div>`,
          },
          {
            html: `<a href="/referral-details/39fde7e8-d2e3-472b-8364-5848bf673aa6/personal-details">Schiller, Edgar</a><p class="govuk-!-margin-bottom-0"> <span aria-hidden="true">X718250</span><span class="govuk-visually-hidden">X 7 1 8 2 5 0</span></p>`,
            attributes: { 'data-sort-value': 'Schiller, Edgar' },
          },

          {
            html: '28 April 2027 <br> Licence end date',
            attributes: { 'data-sort-value': firstSentenceEndDateTimestamp },
          },

          {
            html: `Sexual offence`,
          },
          { text: '36' },
          { text: 'Male' },
          { text: 'London' },
          { text: 'London Office 1' },
        ],
        [
          {
            html: `<div class="govuk-radios govuk-radios--small group-details-table">
                  <div class="govuk-radios__item">
                    <input id='ae43bc75-b96e-496b-b9da-20ea327d7909' value='ae43bc75-b96e-496b-b9da-20ea327d7909' type="radio" name="add-to-group" class="govuk-radios__input">
                    <label class="govuk-label govuk-radios__label" for="ae43bc75-b96e-496b-b9da-20ea327d7909">
                      <span class="govuk-visually-hidden">Add Kloss, Roy to the group</span>
                    </label>
                  </div>
                 </div>`,
          },
          {
            html: `<a href="/referral-details/ae43bc75-b96e-496b-b9da-20ea327d7909/personal-details">Kloss, Roy</a><p class="govuk-!-margin-bottom-0"> <span aria-hidden="true">X718255</span><span class="govuk-visually-hidden">X 7 1 8 2 5 5</span></p><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span>`,
            attributes: { 'data-sort-value': 'Kloss, Roy' },
          },

          {
            html: '14 April 2028 <br> Order end date',
            attributes: { 'data-sort-value': secondSentenceEndDateTimestamp },
          },

          {
            html: 'General offence</br><span class="moj-badge moj-badge--bright-purple">LDC</span>',
          },
          { text: '29' },
          { text: 'Male' },
          { text: 'London' },
          { text: 'London Office 2' },
        ],
      ])
    })

    it.each([
      {
        scenario: 'a licence case with no licence end date',
        sourcedFrom: 'LICENCE_CONDITION' as const,
        licenceExpiryDate: null,
        sentenceEndDate: '10 August 2027',
        html: '10 August 2027 <br> Calculated expected end date',
        sortValue: new Date('10 August 2027').getTime(),
      },
      {
        scenario: 'a licence case with no licence or calculated expected end date',
        sourcedFrom: 'LICENCE_CONDITION' as const,
        licenceExpiryDate: null,
        sentenceEndDate: null,
        html: 'No information available',
        sortValue: 0,
      },
      {
        scenario: 'an order case with no sentence end date',
        sourcedFrom: 'REQUIREMENT' as const,
        licenceExpiryDate: null,
        sentenceEndDate: null,
        html: 'No information available',
        sortValue: 0,
      },
    ])(
      'should show the correct sentence end date for $scenario',
      ({ sourcedFrom, licenceExpiryDate, sentenceEndDate, html, sortValue }) => {
        const baseGroupOverview = ProgrammeGroupOverviewFactory.waitlist().build()
        const groupOverview = {
          ...baseGroupOverview,
          pagedGroupData: {
            ...baseGroupOverview.pagedGroupData,
            content: [
              { ...baseGroupOverview.pagedGroupData.content[0], sourcedFrom, licenceExpiryDate, sentenceEndDate },
            ],
          },
        }
        const presenter = new GroupAllocationsPresenter(
          GroupAllocationsPageSection.Waitlist,
          groupOverview,
          '1234',
          GroupAllocationsFilter.empty(),
        )

        expect(presenter.generateWaitlistTableArgs()[0][2]).toEqual({
          html,
          attributes: { 'data-sort-value': sortValue },
        })
      },
    )

    it('should replace restricted fields with "Restricted" when a waitlist member is excluded', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const baseGroupOverview = ProgrammeGroupOverviewFactory.waitlist().build()
      const groupOverview = {
        ...baseGroupOverview,
        pagedGroupData: {
          ...baseGroupOverview.pagedGroupData,
          content: [{ ...baseGroupOverview.pagedGroupData.content[0], isExcluded: true, lao: false }],
        },
      }
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )

      expect(presenter.generateWaitlistTableArgs()).toEqual([
        [
          {
            html: `<div class="govuk-radios govuk-radios--small group-details-table">
                  <div class="govuk-radios__item">
                    <input id='39fde7e8-d2e3-472b-8364-5848bf673aa6' value='39fde7e8-d2e3-472b-8364-5848bf673aa6' type="radio" name="add-to-group" class="govuk-radios__input" disabled aria-disabled="true">
                    <label class="govuk-label govuk-radios__label" for="39fde7e8-d2e3-472b-8364-5848bf673aa6">
                      <span class="govuk-visually-hidden">Add X 7 1 8 2 5 0 to the group</span>
                    </label>
                  </div>
                 </div><span class="govuk-visually-hidden">Add to group: restricted access - you cannot add this person to the group</span>`,
            attributes: { 'data-excluded': 'true' },
          },
          {
            html: `<span aria-hidden="true">X718250</span><span class="govuk-visually-hidden">X 7 1 8 2 5 0</span>`,
            attributes: { 'data-sort-value': 'X718250', 'data-excluded': 'true' },
          },
          { html: 'Restricted', attributes: { 'data-sort-value': 0 } },
          { html: 'Restricted' },
          { text: 'Restricted' },
          { text: 'Restricted' },
          { text: 'Restricted' },
          { text: 'Restricted' },
        ],
      ])
    })
  })

  describe('generateAllocateTableArgs', () => {
    it('should return the correct table args for allocted list', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const groupOverview = ProgrammeGroupOverviewFactory.allocatedList().build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      const firstSentenceEndDateTimestamp = new Date('28 April 2027').getTime()
      const secondSentenceEndDateTimestamp = new Date('14 April 2028').getTime()

      expect(presenter.generateAllocatedTableArgs()).toEqual([
        [
          {
            html: `<div class="govuk-radios govuk-radios--small group-details-table">
                  <div class="govuk-radios__item">
                    <input id='X718250' value='39fde7e8-d2e3-472b-8364-5848bf673aa6' type="radio" name="remove-from-group" class="govuk-radios__input">
                    <label class="govuk-label govuk-radios__label" for="X718250">
                      <span class="govuk-visually-hidden">Remove Schiller, Edgar from the group</span>
                    </label>
                  </div>
                 </div>`,
          },
          {
            html: `<a href="/referral-details/39fde7e8-d2e3-472b-8364-5848bf673aa6/personal-details">Schiller, Edgar</a><p class="govuk-!-margin-bottom-0"><span aria-hidden="true">X718250</span><span class="govuk-visually-hidden">X 7 1 8 2 5 0</span></p>`,
            attributes: { 'data-sort-value': 'Schiller, Edgar' },
          },

          {
            html: '28 April 2027 <br> Licence end date',
            attributes: { 'data-sort-value': firstSentenceEndDateTimestamp },
          },

          { html: `<strong class="govuk-tag govuk-tag--purple">Scheduled</strong>` },
        ],
        [
          {
            html: `<div class="govuk-radios govuk-radios--small group-details-table">
                  <div class="govuk-radios__item">
                    <input id='X718255' value='ae43bc75-b96e-496b-b9da-20ea327d7909' type="radio" name="remove-from-group" class="govuk-radios__input">
                    <label class="govuk-label govuk-radios__label" for="X718255">
                      <span class="govuk-visually-hidden">Remove Kloss, Roy from the group</span>
                    </label>
                  </div>
                 </div>`,
          },
          {
            html: `<a href="/referral-details/ae43bc75-b96e-496b-b9da-20ea327d7909/personal-details">Kloss, Roy</a><p class="govuk-!-margin-bottom-0"><span aria-hidden="true">X718255</span><span class="govuk-visually-hidden">X 7 1 8 2 5 5</span></p><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span>`,
            attributes: { 'data-sort-value': 'Kloss, Roy' },
          },

          {
            html: '14 April 2028 <br> Order end date',
            attributes: { 'data-sort-value': secondSentenceEndDateTimestamp },
          },

          { html: '<strong class="govuk-tag govuk-tag--purple">Scheduled</strong>' },
        ],
      ])
    })

    it('should replace restricted fields with "Restricted" when an allocated member is excluded', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const baseGroupOverview = ProgrammeGroupOverviewFactory.allocatedList().build()
      const groupOverview = {
        ...baseGroupOverview,
        pagedGroupData: {
          ...baseGroupOverview.pagedGroupData,
          content: [{ ...baseGroupOverview.pagedGroupData.content[0], isExcluded: true, lao: false }],
        },
      }
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )

      expect(presenter.generateAllocatedTableArgs()).toEqual([
        [
          {
            html: `<div class="govuk-radios govuk-radios--small group-details-table">
                  <div class="govuk-radios__item">
                    <input id='X718250' value='39fde7e8-d2e3-472b-8364-5848bf673aa6' type="radio" name="remove-from-group" class="govuk-radios__input" disabled aria-disabled="true">
                    <label class="govuk-label govuk-radios__label" for="X718250">
                      <span class="govuk-visually-hidden">Remove X 7 1 8 2 5 0 from the group</span>
                    </label>
                  </div>
                 </div><span class="govuk-visually-hidden">Remove from group: restricted access - you cannot remove this person from the group</span>`,
            attributes: { 'data-excluded': 'true' },
          },
          {
            html: `<span aria-hidden="true">X718250</span><span class="govuk-visually-hidden">X 7 1 8 2 5 0</span>`,
            attributes: { 'data-sort-value': 'X718250', 'data-excluded': 'true' },
          },
          { html: 'Restricted', attributes: { 'data-sort-value': 0 } },
          { html: `<strong class="govuk-tag govuk-tag--purple">Scheduled</strong>` },
        ],
      ])
    })

    it('should show the LAO badge for an excluded allocated member with restricted access', () => {
      const filterObject = GroupAllocationsFilter.empty()
      const baseGroupOverview = ProgrammeGroupOverviewFactory.allocatedList().build()
      const groupOverview = {
        ...baseGroupOverview,
        pagedGroupData: {
          ...baseGroupOverview.pagedGroupData,
          content: [
            { ...baseGroupOverview.pagedGroupData.content[0], isExcluded: true, isLimitedAccessOffender: true },
          ],
        },
      }
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )

      const rows = presenter.generateAllocatedTableArgs()
      expect(rows[0][1]).toEqual({
        html: `<span aria-hidden="true">X718250</span><span class="govuk-visually-hidden">X 7 1 8 2 5 0</span><br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span>`,
        attributes: { 'data-sort-value': 'X718250', 'data-excluded': 'true' },
      })
    })
  })

  describe('generatePduCheckboxArgs', () => {
    it('should return the correct checkbox args for PDU', () => {
      const filterObject = { pdus: ['Liverpool'] } as GroupAllocationsFilter
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generatePduCheckboxArgs()).toEqual([
        {
          checked: true,
          text: 'Liverpool',
          value: 'Liverpool',
        },
        {
          checked: false,
          text: 'London',
          value: 'London',
        },
        {
          checked: false,
          text: 'Manchester',
          value: 'Manchester',
        },
      ])
    })

    it('should return multiple checked PDUs when several are selected', () => {
      const filterObject = { pdus: ['Liverpool', 'Manchester'] } as GroupAllocationsFilter
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generatePduCheckboxArgs()).toEqual([
        {
          checked: true,
          text: 'Liverpool',
          value: 'Liverpool',
        },
        {
          checked: false,
          text: 'London',
          value: 'London',
        },
        {
          checked: true,
          text: 'Manchester',
          value: 'Manchester',
        },
      ])
    })
  })

  describe('generateReportingTeamCheckboxArgs', () => {
    it('should return the correct checkbox args for reporting Team', () => {
      const filterObject = {
        pdus: ['Manchester'],
        reportingTeam: ['Manchester Office 1'],
      } as GroupAllocationsFilter
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generateReportingTeamCheckboxArgs()).toEqual([
        {
          text: 'Manchester Office 1',
          value: 'Manchester Office 1',
          checked: true,
        },
        {
          text: 'Manchester Office 2',
          value: 'Manchester Office 2',
          checked: false,
        },
      ])
    })

    it('should combine reporting teams from multiple selected PDUs', () => {
      const filterObject = {
        pdus: ['Manchester', 'Liverpool'],
        reportingTeam: ['Liverpool Office 1'],
      } as GroupAllocationsFilter
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generateReportingTeamCheckboxArgs()).toEqual([
        {
          text: 'Liverpool Office 1',
          value: 'Liverpool Office 1',
          checked: true,
        },
        {
          text: 'Manchester Office 1',
          value: 'Manchester Office 1',
          checked: false,
        },
        {
          text: 'Manchester Office 2',
          value: 'Manchester Office 2',
          checked: false,
        },
      ])
    })

    it('should return an empty array when no PDU is selected', () => {
      const filterObject = { reportingTeam: ['Manchester Office 1'] } as GroupAllocationsFilter
      const groupOverview = ProgrammeGroupOverviewFactory.build()
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        filterObject,
      )
      expect(presenter.generateReportingTeamCheckboxArgs()).toEqual([])
    })
  })
  describe('resultsText', () => {
    it('should return blank when there are no results', () => {
      const baseGroupOverview = ProgrammeGroupOverviewFactory.build()
      const groupOverview = {
        ...baseGroupOverview,
        pagedGroupData: {
          ...baseGroupOverview.pagedGroupData,
          content: [] as typeof baseGroupOverview.pagedGroupData.content,
          totalElements: 0,
          numberOfElements: 0,
          number: 0,
          size: 10,
        },
      }

      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.resultsText).toBe('')
    })

    it('should show the current page range when results exist', () => {
      const baseGroupOverview = ProgrammeGroupOverviewFactory.build()
      const groupOverview = {
        ...baseGroupOverview,
        pagedGroupData: {
          ...baseGroupOverview.pagedGroupData,
          content: baseGroupOverview.pagedGroupData.content,
          totalElements: 22,
          numberOfElements: baseGroupOverview.pagedGroupData.content.length,
          number: 2,
          size: 10,
        },
      }

      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.resultsText).toBe(
        'Showing <strong>21</strong> to <strong>22</strong> of <strong>22</strong> results',
      )
    })
  })

  describe('tableCaptionClass', () => {
    it('should return govuk-visually-hidden when there are no rows', () => {
      const baseGroupOverview = ProgrammeGroupOverviewFactory.build()
      const groupOverview = {
        ...baseGroupOverview,
        pagedGroupData: {
          ...baseGroupOverview.pagedGroupData,
          content: [] as typeof baseGroupOverview.pagedGroupData.content,
        },
      }

      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.tableCaptionClass).toBe('govuk-visually-hidden')
    })

    it('should return govuk-table__caption--m when rows exist', () => {
      const groupOverview = ProgrammeGroupOverviewFactory.build()

      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.tableCaptionClass).toBe('govuk-table__caption--m')
    })
  })

  describe('tableCaption', () => {
    it('should return Allocated to <group code> for the allocated section', () => {
      const groupOverview = ProgrammeGroupOverviewFactory.build()

      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        groupOverview,
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.tableCaption).toBe('Allocated to BCCDD1')
    })

    it('should return Waitlist for Building Choices for the waitlist section', () => {
      const groupOverview = ProgrammeGroupOverviewFactory.build()

      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        groupOverview,
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.tableCaption).toBe('Waitlist for Building Choices')
    })
  })

  describe('selectionLegendText', () => {
    it('should return the remove legend for the allocated section', () => {
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Allocated,
        ProgrammeGroupOverviewFactory.build(),
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.selectionLegendText).toBe('Select one person to remove from the group')
    })

    it('should return the add legend for the waitlist section', () => {
      const presenter = new GroupAllocationsPresenter(
        GroupAllocationsPageSection.Waitlist,
        ProgrammeGroupOverviewFactory.build(),
        '1234',
        GroupAllocationsFilter.empty(),
      )

      expect(presenter.selectionLegendText).toBe('Select one person to add to the group')
    })
  })
})
