import {
  ScheduleIndividualSessionDetailsResponse,
  CreateGroupTeamMember,
  SessionScheduleType,
} from '@manage-and-deliver-api'
import AddSessionDetailsPresenter from './addSessionDetailsPresenter'

describe('AddSessionDetailsPresenter', () => {
  const sessionDetails = {
    facilitators: [
      {
        personName: { forename: 'Facilitator', surname: 'One' },
        personCode: 'F001',
        teamName: 'Team A',
        teamCode: 'TA01',
      },
      {
        personName: { forename: 'Facilitator', surname: 'Two' },
        personCode: 'F002',
        teamName: 'Team B',
        teamCode: 'TA02',
      },
    ],
    groupMembers: [
      { name: { forename: 'John', surname: 'Doe' }, crn: 'X12345', referralId: 'ref1' },
      { name: { forename: 'Jane', surname: 'Smith' }, crn: 'Y67890', referralId: 'ref2' },
    ],
  } as ScheduleIndividualSessionDetailsResponse

  describe('pageTitle', () => {
    it('returns the correct page title', () => {
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri')

      expect(presenter.pageTitle).toBe('Add session details')
    })
  })

  describe('generateFacilitatorSelectOptions', () => {
    it('generates select options with facilitator data', () => {
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri')
      const options = presenter.generateFacilitatorSelectOptions('F001')

      expect(options[0]).toEqual({ text: '', value: '' })
      expect(options[1]).toEqual({
        text: 'Facilitator One',
        value:
          '{"facilitatorForename":"Facilitator","facilitatorSurname":"One","facilitatorCode":"F001","teamName":"Team A","teamCode":"TA01","teamMemberType":"REGULAR_FACILITATOR"}',
        selected: true,
      })
      expect(options[2]).toEqual({
        text: 'Facilitator Two',
        value:
          '{"facilitatorForename":"Facilitator","facilitatorSurname":"Two","facilitatorCode":"F002","teamName":"Team B","teamCode":"TA02","teamMemberType":"REGULAR_FACILITATOR"}',
        selected: false,
      })
    })
  })

  describe('generateSessionAttendeesRadioOptions', () => {
    it('generates radio options with selections', () => {
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri')
      const options = presenter.generateSessionAttendeesRadioOptions(['ref1'])

      expect(options).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X12345</span><span class="govuk-visually-hidden">X 1 2 3 4 5</span>)',
          value: 'ref1 + Doe, John',
          checked: true,
          disabled: false,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y67890</span><span class="govuk-visually-hidden">Y 6 7 8 9 0</span>)',
          value: 'ref2 + Smith, Jane',
          checked: false,
          disabled: false,
        },
      ])
    })

    it('does not expose the name of a restricted participant and disables their option', () => {
      const restrictedSessionDetails = {
        ...sessionDetails,
        groupMembers: [
          { name: { forename: 'Restricted', surname: 'Name' }, crn: 'X12345', referralId: 'ref1', isExcluded: true },
        ],
      } as ScheduleIndividualSessionDetailsResponse
      const presenter = new AddSessionDetailsPresenter(restrictedSessionDetails, 'backLinkUri')

      expect(presenter.generateSessionAttendeesRadioOptions([])).toEqual([
        {
          html: '<span aria-hidden="true">X12345</span><span class="govuk-visually-hidden">X 1 2 3 4 5</span><br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span><p class="govuk-!-margin-bottom-0">You cannot add a restricted participant to the session.</p>',
          value: 'ref1 + X12345',
          checked: false,
          disabled: true,
        },
      ])
    })

    it('sorts restricted participants to the bottom of the list', () => {
      const mixedSessionDetails = {
        ...sessionDetails,
        groupMembers: [
          { name: { forename: 'Restricted', surname: 'Name' }, crn: 'X12345', referralId: 'ref1', isExcluded: true },
          { name: { forename: 'John', surname: 'Doe' }, crn: 'Y67890', referralId: 'ref2', isExcluded: false },
          { name: { forename: 'Jane', surname: 'Smith' }, crn: 'Z11111', referralId: 'ref3', isExcluded: false },
        ],
      } as ScheduleIndividualSessionDetailsResponse
      const presenter = new AddSessionDetailsPresenter(mixedSessionDetails, 'backLinkUri')

      const options = presenter.generateSessionAttendeesRadioOptions([])

      expect(options.map(option => option.value)).toEqual(['ref2 + Doe, John', 'ref3 + Smith, Jane', 'ref1 + X12345'])
    })
  })

  describe('generateSessionAttendeesCheckboxOptions', () => {
    it('generates checkbox options with selections', () => {
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri')
      const options = presenter.generateSessionAttendeesCheckboxOptions(['ref1'])

      expect(options).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X12345</span><span class="govuk-visually-hidden">X 1 2 3 4 5</span>)',
          value: 'ref1 + Doe, John',
          checked: true,
          disabled: false,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y67890</span><span class="govuk-visually-hidden">Y 6 7 8 9 0</span>)',
          value: 'ref2 + Smith, Jane',
          checked: false,
          disabled: false,
        },
      ])
    })

    it('sorts scheduled group session participants alphabetically', () => {
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, {
        groupOrOneToOne: 'GROUP',
        sessionScheduleType: 'SCHEDULED',
      })

      expect(presenter.generateSessionAttendeesCheckboxOptions([]).map(option => option.value)).toEqual([
        'ref1 + Doe, John',
        'ref2 + Smith, Jane',
      ])
    })

    it('sorts by structured surname and preserves the order of restricted attendees', () => {
      const presenter = new AddSessionDetailsPresenter(
        {
          ...sessionDetails,
          groupMembers: [
            { name: { forename: 'Zoe', surname: 'Zulu' }, crn: 'Z123', referralId: 'ref-z', isExcluded: true },
            { name: { forename: 'Jane', surname: 'Smith Jones' }, crn: 'J123', referralId: 'ref-jane' },
            { name: { forename: 'John', surname: 'Smith' }, crn: 'S123', referralId: 'ref-john' },
            { name: { forename: 'Amy', surname: 'Alpha' }, crn: 'A123', referralId: 'ref-a', isExcluded: true },
          ],
        },
        'backLinkUri',
        null,
        { groupOrOneToOne: 'GROUP', sessionScheduleType: 'SCHEDULED' },
      )

      expect(presenter.generateSessionAttendeesCheckboxOptions([]).map(option => option.value)).toEqual([
        'ref-john + Smith, John',
        'ref-jane + Smith Jones, Jane',
        'ref-z + Z123',
        'ref-a + A123',
      ])
    })

    it('does not expose the name of a restricted participant and disables their option', () => {
      const restrictedSessionDetails = {
        ...sessionDetails,
        groupMembers: [
          { name: { forename: 'Restricted', surname: 'Name' }, crn: 'X12345', referralId: 'ref1', isExcluded: true },
        ],
      } as ScheduleIndividualSessionDetailsResponse
      const presenter = new AddSessionDetailsPresenter(restrictedSessionDetails, 'backLinkUri')

      expect(presenter.generateSessionAttendeesCheckboxOptions([])).toEqual([
        {
          html: '<span aria-hidden="true">X12345</span><span class="govuk-visually-hidden">X 1 2 3 4 5</span><br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span><p class="govuk-!-margin-bottom-0">You cannot add a restricted participant to the session.</p>',
          value: 'ref1 + X12345',
          checked: false,
          disabled: true,
        },
      ])
    })

    it('sorts restricted participants to the bottom of the list', () => {
      const mixedSessionDetails = {
        ...sessionDetails,
        groupMembers: [
          { name: { forename: 'Restricted', surname: 'Name' }, crn: 'X12345', referralId: 'ref1', isExcluded: true },
          { name: { forename: 'John', surname: 'Doe' }, crn: 'Y67890', referralId: 'ref2', isExcluded: false },
          { name: { forename: 'Jane', surname: 'Smith' }, crn: 'Z11111', referralId: 'ref3', isExcluded: false },
        ],
      } as ScheduleIndividualSessionDetailsResponse
      const presenter = new AddSessionDetailsPresenter(mixedSessionDetails, 'backLinkUri')

      const options = presenter.generateSessionAttendeesCheckboxOptions([])

      expect(options.map(option => option.value)).toEqual(['ref2 + Doe, John', 'ref3 + Smith, Jane', 'ref1 + X12345'])
    })
  })

  it('uses the existing name fallback when an attendee has no surname', () => {
    const presenter = new AddSessionDetailsPresenter(
      {
        ...sessionDetails,
        groupMembers: [{ name: { forename: 'John', surname: '' }, crn: 'X12345', referralId: 'ref1' }],
      },
      'backLinkUri',
    )

    expect(presenter.generateSessionAttendeesRadioOptions([])[0].value).toBe('ref1 + John')
    expect(presenter.generateSessionAttendeesCheckboxOptions([])[0].value).toBe('ref1 + John')
  })

  describe('selectedAttendeeValues', () => {
    it('returns values from userInputData when available', () => {
      const userInputData = { 'session-details-who': 'ref1 + John Doe' }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, null, userInputData)
      expect(presenter.selectedAttendeeValues()).toEqual(['ref1'])
    })

    it('returns values from createSessionDetailsFormData when userInputData not available', () => {
      const formData = { referralIds: ['X12345'] }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, formData)
      expect(presenter.selectedAttendeeValues()).toEqual(['X12345'])
    })
  })

  describe('generateSelectedFacilitators', () => {
    it('parses facilitators from userInputData', () => {
      const userInputData = {
        'session-details-facilitator-0':
          '{"facilitatorForename":"John","facilitatorSurname":"Doe", "facilitatorCode":"F001", "teamName":"Team A", "teamCode":"TA01"}',
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, null, userInputData)
      const facilitators = presenter.generateSelectedFacilitators()

      expect(facilitators).toHaveLength(1)
      expect(facilitators[0]).toEqual({
        facilitatorForename: 'John',
        facilitatorSurname: 'Doe',
        facilitatorCode: 'F001',
        teamName: 'Team A',
        teamCode: 'TA01',
      })
    })

    it('handles multiple facilitators from userInputData', () => {
      const userInputData = {
        'session-details-facilitator-0':
          '{"facilitatorForename":"John","facilitatorSurname":"Doe", "facilitatorCode":"F001", "teamName":"Team A", "teamCode":"TA01"}',
        'session-details-facilitator-1':
          '{"facilitatorForename":"Jane","facilitatorSurname":"Smith", "facilitatorCode":"F002", "teamName":"Team B", "teamCode":"TB02"}',
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, null, userInputData)
      const facilitators = presenter.generateSelectedFacilitators()

      expect(facilitators).toHaveLength(2)
    })

    it('returns facilitators from formData when userInputData not available', () => {
      const mockFacilitators: CreateGroupTeamMember[] = [
        {
          facilitatorForename: 'John',
          facilitatorSurname: 'Doe',
          facilitatorCode: 'F001',
          teamName: 'Team A',
          teamCode: 'TA01',
          teamMemberType: 'REGULAR_FACILITATOR',
        },
      ]
      const formData = { facilitators: mockFacilitators }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, formData)
      expect(presenter.generateSelectedFacilitators()).toEqual(mockFacilitators)
    })

    it('filters out non-facilitator keys from userInputData', () => {
      const userInputData = {
        'session-details-facilitator-0':
          '{"facilitatorForename":"John","facilitatorSurname":"Doe", "facilitatorCode":"F001", "teamName":"Team A", "teamCode":"TA01"}',
        'session-details-other': 'some value',
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, null, userInputData)
      const facilitators = presenter.generateSelectedFacilitators()

      expect(facilitators).toHaveLength(1)
    })
  })

  describe('generatePlaceholderSessionDate', () => {
    it('returns startDate when it is a group session', () => {
      const sessionDetailsWithSuggestedDate = {
        ...sessionDetails,
        suggestedDate: '15/01/2026',
      } as ScheduleIndividualSessionDetailsResponse

      const formData = {
        startDate: '01/02/2026',
        groupOrOneToOne: 'GROUP',
        sessionScheduleType: 'SCHEDULED' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetailsWithSuggestedDate, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe('01/02/2026')
    })

    it('returns user entered date (startDate) when it is a catch-up session', () => {
      const sessionDetailsWithSuggestedDate = {
        ...sessionDetails,
        suggestedDate: '15/01/2026',
      } as ScheduleIndividualSessionDetailsResponse

      const formData = {
        startDate: '01/02/2026',
        groupOrOneToOne: 'INDIVIDUAL',
        sessionScheduleType: 'CATCH_UP' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetailsWithSuggestedDate, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe('01/02/2026')
    })

    it('returns undefined when it is a catch-up session and no user entered date (startDate) is available', () => {
      const sessionDetailsWithSuggestedDate = {
        ...sessionDetails,
        suggestedDate: '15/01/2026',
      } as ScheduleIndividualSessionDetailsResponse

      const formData = {
        groupOrOneToOne: 'INDIVIDUAL',
        sessionScheduleType: 'CATCH_UP' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetailsWithSuggestedDate, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe(undefined)
    })

    it('returns user entered date (startDate) when it is NOT a group session or catch-up and startDate is available', () => {
      const formData = {
        startDate: '01/02/2026',
        groupOrOneToOne: 'INDIVIDUAL',
        sessionScheduleType: 'SCHEDULED' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe('01/02/2026')
    })

    it('returns suggestedDate when it is NOT a group session or catch-up and user entered date (startDate) is not available', () => {
      const sessionDetailsWithSuggestedDate = {
        ...sessionDetails,
        suggestedDate: '05/01/2027',
      } as ScheduleIndividualSessionDetailsResponse

      const formData = {
        groupOrOneToOne: 'INDIVIDUAL',
        sessionScheduleType: 'SCHEDULED' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetailsWithSuggestedDate, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe('05/01/2027')
    })

    it('returns empty string when it is NOT a group session or catch-up and neither startDate nor suggestedDate are available', () => {
      const formData = {
        groupOrOneToOne: 'INDIVIDUAL',
        sessionScheduleType: 'SCHEDULED' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe('')
    })

    it('returns undefined when it is a group session and no startDate is available', () => {
      const formData = {
        groupOrOneToOne: 'GROUP',
        sessionScheduleType: 'SCHEDULED' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetails, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe(undefined)
    })

    it('prefers user entered date (startDate) over suggestedDate for individual scheduled sessions', () => {
      const sessionDetailsWithSuggestedDate = {
        ...sessionDetails,
        suggestedDate: '15/01/2026',
      } as ScheduleIndividualSessionDetailsResponse

      const formData = {
        startDate: '01/02/2026',
        groupOrOneToOne: 'INDIVIDUAL',
        sessionScheduleType: 'SCHEDULED' as SessionScheduleType,
      }
      const presenter = new AddSessionDetailsPresenter(sessionDetailsWithSuggestedDate, 'backLinkUri', null, formData)

      expect(presenter.generatePlaceholderSessionDate).toBe('01/02/2026')
    })
  })
})
