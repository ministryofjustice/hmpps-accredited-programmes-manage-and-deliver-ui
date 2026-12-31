import { EditSessionAttendeesResponse } from '@manage-and-deliver-api'
import EditSessionAttendeesPresenter from './editSessionAttendeesPresenter'
import { FormValidationError } from '../../utils/formValidationError'

const buildSessionAttendees = (
  overrides: Partial<EditSessionAttendeesResponse> = {},
): EditSessionAttendeesResponse => ({
  sessionId: 'session-123',
  sessionName: 'Getting started',
  sessionType: 'ONE_TO_ONE',
  isCatchup: false,
  attendees: [
    {
      name: { forename: 'John', surname: 'Doe' },
      referralId: 'referral-1',
      crn: 'X123456',
      currentlyAttending: true,
      isExcluded: false,
    },
    {
      name: { forename: 'Jane', surname: 'Smith' },
      referralId: 'referral-2',
      crn: 'Y654321',
      currentlyAttending: false,
      isExcluded: false,
    },
  ],
  ...overrides,
})

const restrictedBadge = (crn: string): string =>
  `<span aria-hidden="true">${crn}</span><span class="govuk-visually-hidden">${crn.split('').join(' ')}</span><br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span><p class="govuk-!-margin-bottom-0">You cannot edit whether a restricted participant should attend the session.</p>`

describe('EditSessionAttendeesPresenter', () => {
  const groupId = 'group-123'
  const backUrl = '/back-url'

  it('preserves the original order of restricted attendees rather than sorting their hidden names', () => {
    const presenter = new EditSessionAttendeesPresenter(
      groupId,
      backUrl,
      buildSessionAttendees({
        attendees: [
          {
            name: { forename: 'Zoe', surname: 'Zulu' },
            referralId: 'ref-z',
            crn: 'Z123',
            currentlyAttending: false,
            isExcluded: true,
          },
          {
            name: { forename: 'Amy', surname: 'Alpha' },
            referralId: 'ref-a',
            crn: 'A123',
            currentlyAttending: false,
            isExcluded: true,
          },
        ],
      }),
    )

    expect(presenter.generateAttendeeRadioOptions().map(option => option.value)).toEqual(['ref-z', 'ref-a'])
    expect(presenter.generateAttendeeCheckboxOptions().map(option => option.value)).toEqual([
      'ref-z + Z123',
      'ref-a + A123',
    ])
  })

  describe('text', () => {
    it('returns page heading for session', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.text).toEqual({
        headingText: 'Edit who should attend the session',
        pageHeading: 'Getting started',
      })
    })
  })

  describe('backLinkArgs', () => {
    it('returns correct back link args', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.backLinkArgs).toEqual({
        text: 'Back',
        href: backUrl,
      })
    })
  })

  describe('generateAttendeeRadioOptions', () => {
    it('pre-selects the currently attending attendee', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.generateAttendeeRadioOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)',
          value: 'referral-1',
          checked: true,
          disabled: false,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y654321</span><span class="govuk-visually-hidden">Y 6 5 4 3 2 1</span>)',
          value: 'referral-2',
          checked: false,
          disabled: false,
        },
      ])
    })

    it('returns empty options when no attendees exist', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees({ attendees: [] }))

      expect(presenter.generateAttendeeRadioOptions()).toEqual([])
    })

    it('pre-selects multiple attendees if multiple have currentlyAttending true', () => {
      const presenter = new EditSessionAttendeesPresenter(
        groupId,
        backUrl,
        buildSessionAttendees({
          attendees: [
            {
              name: { forename: 'John', surname: 'Doe' },
              referralId: 'referral-1',
              crn: 'X123456',
              currentlyAttending: true,
              isExcluded: false,
            },
            {
              name: { forename: 'Jane', surname: 'Smith' },
              referralId: 'referral-2',
              crn: 'Y654321',
              currentlyAttending: true,
              isExcluded: false,
            },
          ],
        }),
      )

      expect(presenter.generateAttendeeRadioOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)',
          value: 'referral-1',
          checked: true,
          disabled: false,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y654321</span><span class="govuk-visually-hidden">Y 6 5 4 3 2 1</span>)',
          value: 'referral-2',
          checked: true,
          disabled: false,
        },
      ])
    })

    it('marks an excluded attendee as disabled, shows the restricted access badge, and sorts them last', () => {
      const presenter = new EditSessionAttendeesPresenter(
        groupId,
        backUrl,
        buildSessionAttendees({
          attendees: [
            {
              name: { forename: 'Jane', surname: 'Smith' },
              referralId: 'referral-2',
              crn: 'Y654321',
              currentlyAttending: false,
              isExcluded: true,
            },
            {
              name: { forename: 'John', surname: 'Doe' },
              referralId: 'referral-1',
              crn: 'X123456',
              currentlyAttending: true,
              isExcluded: false,
            },
          ],
        }),
      )

      expect(presenter.generateAttendeeRadioOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)',
          value: 'referral-1',
          checked: true,
          disabled: false,
        },
        {
          html: restrictedBadge('Y654321'),
          value: 'referral-2',
          checked: false,
          disabled: true,
        },
      ])
    })

    it('disables existing attendees but allows new attendees for a past session', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees(), null, true)

      expect(presenter.generateAttendeeCheckboxOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)<p class="govuk-!-margin-bottom-0">You cannot remove someone from a session that has already taken place.</p>',
          value: 'referral-1 + Doe, John',
          checked: true,
          disabled: true,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y654321</span><span class="govuk-visually-hidden">Y 6 5 4 3 2 1</span>)',
          value: 'referral-2 + Smith, Jane',
          checked: false,
          disabled: false,
        },
      ])
    })
  })

  describe('generateAttendeeCheckboxOptions', () => {
    it('orders non-restricted attendees alphabetically by surname', () => {
      const presenter = new EditSessionAttendeesPresenter(
        groupId,
        backUrl,
        buildSessionAttendees({
          attendees: [
            {
              name: { forename: 'Alice', surname: 'Zimmerman' },
              referralId: 'referral-3',
              crn: 'Z123456',
              currentlyAttending: false,
            },
            {
              name: { forename: 'Jane', surname: 'Smith' },
              referralId: 'referral-2',
              crn: 'Y654321',
              currentlyAttending: false,
            },
            {
              name: { forename: 'John', surname: 'Doe' },
              referralId: 'referral-1',
              crn: 'X123456',
              currentlyAttending: false,
            },
          ],
        }),
      )

      expect(presenter.generateAttendeeCheckboxOptions().map(option => option.value)).toEqual([
        'referral-1 + Doe, John',
        'referral-2 + Smith, Jane',
        'referral-3 + Zimmerman, Alice',
      ])
    })

    it('pre-selects the currently attending attendee', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.generateAttendeeCheckboxOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)',
          value: 'referral-1 + Doe, John',
          checked: true,
          disabled: false,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y654321</span><span class="govuk-visually-hidden">Y 6 5 4 3 2 1</span>)',
          value: 'referral-2 + Smith, Jane',
          checked: false,
          disabled: false,
        },
      ])
    })

    it('returns empty options when no attendees exist', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees({ attendees: [] }))

      expect(presenter.generateAttendeeCheckboxOptions()).toEqual([])
    })

    it('pre-selects multiple attendees if multiple have currentlyAttending true', () => {
      const presenter = new EditSessionAttendeesPresenter(
        groupId,
        backUrl,
        buildSessionAttendees({
          attendees: [
            {
              name: { forename: 'John', surname: 'Doe' },
              referralId: 'referral-1',
              crn: 'X123456',
              currentlyAttending: true,
              isExcluded: false,
            },
            {
              name: { forename: 'Jane', surname: 'Smith' },
              referralId: 'referral-2',
              crn: 'Y654321',
              currentlyAttending: true,
              isExcluded: false,
            },
          ],
        }),
      )

      expect(presenter.generateAttendeeCheckboxOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)',
          value: 'referral-1 + Doe, John',
          checked: true,
          disabled: false,
        },
        {
          html: 'Smith, Jane (<span aria-hidden="true">Y654321</span><span class="govuk-visually-hidden">Y 6 5 4 3 2 1</span>)',
          value: 'referral-2 + Smith, Jane',
          checked: true,
          disabled: false,
        },
      ])
    })

    it('marks an excluded attendee as disabled, shows the restricted access badge, and sorts them last', () => {
      const presenter = new EditSessionAttendeesPresenter(
        groupId,
        backUrl,
        buildSessionAttendees({
          attendees: [
            {
              name: { forename: 'Jane', surname: 'Smith' },
              referralId: 'referral-2',
              crn: 'Y654321',
              currentlyAttending: false,
              isExcluded: true,
            },
            {
              name: { forename: 'John', surname: 'Doe' },
              referralId: 'referral-1',
              crn: 'X123456',
              currentlyAttending: true,
              isExcluded: false,
            },
          ],
        }),
      )

      expect(presenter.generateAttendeeCheckboxOptions()).toEqual([
        {
          html: 'Doe, John (<span aria-hidden="true">X123456</span><span class="govuk-visually-hidden">X 1 2 3 4 5 6</span>)',
          value: 'referral-1 + Doe, John',
          checked: true,
          disabled: false,
        },
        {
          html: restrictedBadge('Y654321'),
          value: `referral-2 + Y654321`,
          checked: false,
          disabled: true,
        },
      ])
    })
  })

  describe('errorSummary', () => {
    it('returns null when no validation error', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.errorSummary).toBeNull()
    })

    it('returns error summary for validation errors', () => {
      const validationError: FormValidationError = {
        errors: [
          {
            formFields: ['edit-session-attendees'],
            errorSummaryLinkedField: 'edit-session-attendees',
            message: 'Select who should attend the session',
          },
        ],
      }
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees(), validationError)

      expect(presenter.errorSummary).toEqual([
        {
          field: 'edit-session-attendees',
          message: 'Select who should attend the session',
        },
      ])
    })
  })

  describe('fields', () => {
    it('returns null error message when no validation error', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.fields).toEqual({
        'edit-session-attendees': {
          errorMessage: null,
        },
      })
    })

    it('returns error message for validation errors', () => {
      const validationError: FormValidationError = {
        errors: [
          {
            formFields: ['edit-session-attendees'],
            errorSummaryLinkedField: 'edit-session-attendees',
            message: 'Select who should attend the session',
          },
        ],
      }
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees(), validationError)

      expect(presenter.fields['edit-session-attendees'].errorMessage).toBe('Select who should attend the session')
    })
  })

  describe('pageTitle', () => {
    it('returns the correct page title', () => {
      const presenter = new EditSessionAttendeesPresenter(groupId, backUrl, buildSessionAttendees())

      expect(presenter.pageTitle).toBe('Edit who should attend the session')
    })
  })
})
