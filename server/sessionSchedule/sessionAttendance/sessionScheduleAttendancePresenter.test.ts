import { ProgrammeGroupModuleSessionsResponse } from '@manage-and-deliver-api'
import SessionScheduleAttendancePresenter from './sessionScheduleAttendancePresenter'

describe('SessionScheduleAttendancePresenter', () => {
  const groupId = 'group-1'

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const mockGroupSessionsData: ProgrammeGroupModuleSessionsResponse = {
    group: {
      code: 'GRP-001',
      regionName: 'London',
    },
    modules: [
      {
        id: 'module-1',
        name: 'Module 1: Getting Started',
        scheduleButtonText: 'Schedule Module 1 session',
        startDateText: {
          estimatedStartDateText: 'Estimated start date',
          sessionStartDate: '15 March 2025',
        },
        sessions: [
          {
            id: 'session-1',
            name: 'Session 1: Introduction',
            number: 1,
            type: 'One-to-one',
            isCatchup: false,
            participants: [
              { name: { forename: 'John', surname: 'Doe' } },
              { name: { forename: 'Jane', surname: 'Smith' } },
            ],
            dateOfSession: '15 March 2025',
            timeOfSession: '9:30am to 11:00am',
            timeWithCapitalisedMidday: '9:30am to 11:00am',
            facilitators: ['Facilitator 1', 'Facilitator 2'],
          },
          {
            id: 'session-2',
            name: 'Session 2: Progress check',
            number: 2,
            type: 'Group',
            isCatchup: false,
            participants: [{ name: { forename: 'John', surname: 'Doe' } }],
            dateOfSession: '22 March 2025',
            timeOfSession: '2:00pm to 3:30pm',
            timeWithCapitalisedMidday: '2:00pm to 3:30pm',
            facilitators: ['Facilitator 1'],
          },
        ],
        number: 1,
      },
      {
        id: 'module-2',
        name: 'Module 2: Skills Development',
        scheduleButtonText: 'Schedule Module 2 session',
        startDateText: {
          estimatedStartDateText: 'Expected to start',
          sessionStartDate: '1 April 2025',
        },
        sessions: [],
        number: 2,
      },
    ],
  }

  describe('pageTitle', () => {
    it('returns the correct page title', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)

      expect(presenter.pageTitle).toEqual('Sessions and attendance')
    })
  })

  describe('text', () => {
    it('returns the correct heading caption and text', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)

      expect(presenter.text).toEqual({
        headingCaptionText: 'GRP-001',
        headingText: 'Sessions and attendance',
      })
    })
  })

  describe('navigationPresenter', () => {
    it('creates a navigation presenter with sessions active', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)

      expect(presenter.getMojSubNavigationArgs()).toBeDefined()
    })
  })

  describe('getAccordionItems', () => {
    it('returns accordion items for each module with sessions', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems).toHaveLength(2)
      expect(accordionItems[0].heading.text).toBe('Module 1: Getting Started')
      expect(accordionItems[1].heading.text).toBe('Module 2: Skills Development')
    })

    it('returns a message when no modules are available', () => {
      const emptyData = {
        ...mockGroupSessionsData,
        modules: [] as ProgrammeGroupModuleSessionsResponse['modules'],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, emptyData)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems).toHaveLength(1)
      expect(accordionItems[0].heading.text).toBe('No modules available')
      expect(accordionItems[0].content.html).toContain('There are no module details available')
      expect(accordionItems[0].expanded).toBe(true)
    })
  })

  describe('accordion content', () => {
    it('renders a table with sessions when sessions exist', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain(
        '<table class="govuk-table" data-module="moj-sortable-table" data-caselist-table="true">',
      )
      expect(firstModuleContent).toContain('Session name')
      expect(firstModuleContent).toContain('Session type')
      expect(firstModuleContent).toContain('Participants')
      expect(firstModuleContent).toContain('Date of session')
      expect(firstModuleContent).toContain('Time')
      expect(firstModuleContent).toContain('Facilitators')
    })

    it('renders session data in table rows', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain('Session 1: Introduction')
      expect(firstModuleContent).toContain('One-to-one')
      expect(firstModuleContent).toContain('Doe, John<br/> Smith, Jane')
      expect(firstModuleContent).toContain('15 March 2025')
      expect(firstModuleContent).toContain('9:30am to 11:00am')
      expect(firstModuleContent).toContain(
        'Facilitator 1<span class="govuk-!-display-block govuk-!-margin-bottom-1"></span>Facilitator 2',
      )
    })

    it('escapes participant names in the participants column', () => {
      const data = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                participants: [{ name: { forename: 'Jo & Pat', surname: '<Smith>' } }],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, data)

      expect(presenter.getAccordionItems()[0].content.html).toContain('&lt;Smith&gt;, Jo &amp; Pat')
    })

    it('sorts participants by surname, then forename, without changing the source order', () => {
      const participants = [
        { name: { forename: 'Amy', surname: 'Smith' } },
        { name: { forename: 'Zoe', surname: 'Adams' } },
        { name: { forename: 'Ben', surname: 'smith' } },
        { name: { forename: 'Alice', surname: 'Smith' } },
      ]
      const data = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [{ ...mockGroupSessionsData.modules![0].sessions![0], participants }],
          },
        ],
      }

      const content = new SessionScheduleAttendancePresenter(groupId, data).getAccordionItems()[0].content.html

      expect(content).toContain('Adams, Zoe<br/> Smith, Alice<br/> Smith, Amy<br/> smith, Ben')
      expect(participants.map(participant => participant.name.forename)).toEqual(['Amy', 'Zoe', 'Ben', 'Alice'])
    })

    it('uses the session start and end times in the sortable date value', () => {
      const sessionsOnSameDay = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                dateOfSession: '15 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![1],
                dateOfSession: '15 March 2025',
                timeOfSession: '9:30am to 12:00pm',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![1],
                dateOfSession: '15 March 2025',
                timeOfSession: '2:00pm to 3:30pm',
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, sessionsOnSameDay)
      const content = presenter.getAccordionItems()[0].content.html
      const morningSession = new Date('15 March 2025')
      const afternoonSession = new Date('15 March 2025')

      morningSession.setHours(9, 30, 0, 0)
      afternoonSession.setHours(14, 0, 0, 0)

      expect(content).toContain(`data-sort-value="${morningSession.getTime() + 660 / 1440}"`)
      expect(content).toContain(`data-sort-value="${morningSession.getTime() + 720 / 1440}"`)
      expect(content).toContain(`data-sort-value="${afternoonSession.getTime() + 930 / 1440}"`)
    })

    it('orders sessions with identical date/start/end times as group, then catch-up, then alphabetically', () => {
      const tiedSessions = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Zebra catch-up',
                type: 'Group',
                isCatchup: true,
                dateOfSession: '15 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Apple catch-up',
                type: 'Group',
                isCatchup: true,
                dateOfSession: '15 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'One-to-one session',
                type: 'One-to-one',
                isCatchup: false,
                dateOfSession: '15 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Group session',
                type: 'Group',
                isCatchup: false,
                dateOfSession: '15 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, tiedSessions)
      const content = presenter.getAccordionItems()[0].content.html

      const orderedNames = ['Group session', 'Apple catch-up', 'Zebra catch-up', 'One-to-one session']
      const positions = orderedNames.map(name => content.indexOf(name))

      expect(positions).toEqual([...positions].sort((a, b) => a - b))
      expect(positions.every(position => position !== -1)).toBe(true)
    })

    it('keeps a group session together with its own catch-up, ahead of other groups, with individuals last regardless of date', () => {
      const mixedFamilySessions = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Individual session (earliest date)',
                number: 3,
                type: 'One-to-one',
                isCatchup: false,
                dateOfSession: '1 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Group session B',
                number: 2,
                type: 'Group',
                isCatchup: false,
                dateOfSession: '10 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Group session A catch-up',
                number: 1,
                type: 'Group',
                isCatchup: true,
                dateOfSession: '25 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Group session A',
                number: 1,
                type: 'Group',
                isCatchup: false,
                dateOfSession: '20 March 2025',
                timeOfSession: '9:30am to 11:00am',
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, mixedFamilySessions)
      const content = presenter.getAccordionItems()[0].content.html

      const orderedNames = [
        'Group session A',
        'Group session A catch-up',
        'Group session B',
        'Individual session (earliest date)',
      ]
      const positions = orderedNames.map(name => content.indexOf(name))

      expect(positions).toEqual([...positions].sort((a, b) => a - b))
      expect(positions.every(position => position !== -1)).toBe(true)
    })

    it('renders the new scheduled caption with the left-aligned class', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain(
        '<caption class="govuk-table__caption--s govuk-!-text-align-left"><strong>Scheduled Module 1: Getting Started sessions</strong></caption>',
      )
    })

    it('does not append "session" in caption for pre-group one-to-ones and post-programme reviews', () => {
      const modules = ['Pre-group one-to-ones', 'Post-programme reviews'].map((name, index) => ({
        id: `module-special-${index + 1}`,
        number: index + 1,
        name,
        scheduleButtonText: `Schedule ${name}`,
        startDateText: {
          estimatedStartDateText: 'Estimated start date',
          sessionStartDate: '15 March 2025',
        },
        sessions: [
          {
            id: `session-special-${index + 1}`,
            number: 1,
            name: `${name} 1`,
            type: 'One-to-one',
            isCatchup: false,
            participants: [{ name: { forename: 'John', surname: 'Doe' } }],
            dateOfSession: '15 March 2025',
            timeOfSession: '9:30am to 11:00am',
            timeWithCapitalisedMidday: '9:30am to 11:00am',
            facilitators: ['Facilitator 1'],
          },
        ],
      }))

      const dataWithSpecialModules = {
        ...mockGroupSessionsData,
        modules,
      }

      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithSpecialModules)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems[0].content.html).toContain(
        '<caption class="govuk-table__caption--s govuk-!-text-align-left"><strong>Scheduled Pre-group one-to-ones</strong></caption>',
      )
      expect(accordionItems[0].content.html).not.toContain('Pre-group one-to-ones session')
      expect(accordionItems[1].content.html).toContain(
        '<caption class="govuk-table__caption--s govuk-!-text-align-left"><strong>Scheduled Post-programme reviews</strong></caption>',
      )
      expect(accordionItems[1].content.html).not.toContain('Post-programme reviews session')
    })

    it('renders session table row with correct edit session link format', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain(`href="/${groupId}/session-1/introduction"`)
      expect(firstModuleContent).toContain(`href="/${groupId}/session-2/session-2"`)
      expect(firstModuleContent).not.toContain('/group/')
      expect(firstModuleContent).not.toContain('/session/')
    })

    it('uses one-to-one session title segment for link slug when name includes person details', () => {
      const dataWithNamedOneToOne = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Alex River S688890821: Getting started one-to-one',
                type: 'One-to-one',
              },
            ],
          },
        ],
      }

      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithNamedOneToOne)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain(`href="/${groupId}/session-1/getting-started-one-to-one"`)
    })

    it.each([
      ['One-to-one', false, 'Getting started one-to-one'],
      ['One-to-one', true, 'Getting started one-to-one catch-up'],
      ['Individual', false, 'Pre-group review'],
    ])('displays the participant surname first for %s sessions: %s', (type, isCatchup, title) => {
      const data = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: `Magdalena O'Reilly (X123456): ${title}`,
                type,
                isCatchup,
                participants: [{ name: { forename: 'Magdalena', surname: "O'Reilly" }, crn: 'X123456' }],
              },
            ],
          },
        ],
      }

      const content = new SessionScheduleAttendancePresenter(groupId, data).getAccordionItems()[0].content.html
      const slug = title.toLowerCase().replaceAll(' ', '-')
      expect(content).toContain(`href="/${groupId}/session-1/${slug}">O&#39;Reilly, Magdalena (X123456): ${title}</a>`)
    })

    it.each([
      ['Group', 'Jane Smith (X123456): Group session'],
      ['One-to-one', 'Another person (X123456): One-to-one'],
      ['One-to-one', 'One-to-one'],
    ])('preserves %s session names when there is no matching individual prefix', (type, name) => {
      const data = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name,
                type,
                participants: [{ name: { forename: 'Jane', surname: 'Smith' }, crn: 'X123456' }],
              },
            ],
          },
        ],
      }

      const content = new SessionScheduleAttendancePresenter(groupId, data).getAccordionItems()[0].content.html
      expect(content).toContain(`>${name}</a>`)
    })

    it('shows the original session type when catch-up is false', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain('One-to-one')
      expect(firstModuleContent).toContain('Group')
      expect(firstModuleContent).not.toContain('Catch-up')
    })

    it('shows Catch-up when isCatchup is true', () => {
      const dataWithCatchupSessions = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                type: 'Individual',
                isCatchup: true,
              },
              {
                ...mockGroupSessionsData.modules![0].sessions![1],
                type: 'Group',
                isCatchup: true,
              },
            ],
          },
        ],
      }

      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithCatchupSessions)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content.match(/Catch-up/g)).toHaveLength(2)
      expect(content).toContain(`href="/${groupId}/session-1/introduction-catch-up"`)
      expect(content).toContain(`href="/${groupId}/session-2/session-2-catch-up"`)
      expect(content).not.toContain('<td class="govuk-table__cell">Individual</td>')
      expect(content).not.toContain('<td class="govuk-table__cell">Group</td>')
    })

    it('renders facilitators with spacing using govuk utility classes', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain(
        'Facilitator 1<span class="govuk-!-display-block govuk-!-margin-bottom-1"></span>Facilitator 2',
      )
    })

    it('does not render table when module has no sessions but still shows schedule button', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const secondModuleContent = accordionItems[1].content.html

      expect(secondModuleContent).not.toContain('<table class="govuk-table"')
      expect(secondModuleContent).not.toContain('Session name')
      expect(secondModuleContent).not.toContain('Session type')
      expect(secondModuleContent).toContain('Schedule Module 2 session')
      expect(secondModuleContent).toContain(`href="/${groupId}/module-2/schedule-session-type"`)
      expect(secondModuleContent).toContain('<strong>Expected to start:</strong> 1 April 2025')
    })

    it('displays estimated start date text when available', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain('<strong>Estimated start date:</strong> 15 March 2025')
    })

    it('does not display start date text for "Bringing it all together" module', () => {
      const dataWithBringingItAllTogether = {
        ...mockGroupSessionsData,
        modules: [
          {
            id: 'module-bringing',
            number: 5,
            name: 'Bringing it all together',
            scheduleButtonText: 'Schedule Bringing it all together session',
            startDateText: {
              estimatedStartDateText: 'Estimated start date',
              sessionStartDate: '1 May 2025',
            },
            sessions: [
              {
                id: '7af4998c-0d4c-4628-b0f8-fb6895a80e12',
                number: 1,
                name: 'Bringing it all together 1: Future me plan',
                type: 'Group',
                isCatchup: false,
                dateOfSession: 'Thursday 8 August 2126',
                timeOfSession: '1pm to 3:30pm',
                timeWithCapitalisedMidday: '1pm to 3:30pm',
                participants: [{ name: { forename: 'All', surname: '' } }],
                facilitators: ['R&MP Practitioner'],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithBringingItAllTogether)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).not.toContain('<strong>Estimated start date:</strong>')
      expect(content).not.toContain('1 May 2025')
      expect(content).toContain('Schedule Bringing it all together session')
    })

    it('displays start date text with non-standard label like pre-group one-to-ones', () => {
      const dataWithPreGroupText = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            startDateText: {
              estimatedStartDateText: 'Estimated start date of pre-group one-to-ones',
              sessionStartDate: '10 March 2025',
            },
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithPreGroupText)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).toContain('<strong>Estimated start date of pre-group one-to-ones:</strong> 10 March 2025')
    })

    it('handles various non-standard estimatedStartDateText labels', () => {
      const testCases = [
        {
          label: 'Expected to commence',
          date: '5 April 2025',
        },
        {
          label: 'Start date for individual sessions',
          date: '12 April 2025',
        },
        {
          label: 'Estimated start date of pre-group one-to-ones',
          date: '20 April 2025',
        },
        {
          label: 'Target start',
          date: '1 May 2025',
        },
      ]

      testCases.forEach(testCase => {
        const dataWithCustomLabel = {
          ...mockGroupSessionsData,
          modules: [
            {
              ...mockGroupSessionsData.modules![0],
              startDateText: {
                estimatedStartDateText: testCase.label,
                sessionStartDate: testCase.date,
              },
            },
          ],
        }
        const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithCustomLabel)
        const accordionItems = presenter.getAccordionItems()
        const content = accordionItems[0].content.html

        expect(content).toContain(`<strong>${testCase.label}:</strong> ${testCase.date}`)
      })
    })

    it('renders schedule button with correct href', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const firstModuleContent = accordionItems[0].content.html

      expect(firstModuleContent).toContain('Schedule Module 1 session')
      expect(firstModuleContent).toContain(`href="/${groupId}/module-1/schedule-session-type"`)
      expect(firstModuleContent).toContain('govuk-button--secondary')
    })

    it('handles button text ending with "review" instead of "session"', () => {
      const dataWithReviewButton = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            scheduleButtonText: 'Schedule post-programme review',
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithReviewButton)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).toContain('Schedule post-programme review')
      expect(content).toContain(`href="/${groupId}/module-1/schedule-session-type"`)
    })

    it('handles various non-standard button text endings', () => {
      const buttonTextVariations = [
        'Schedule Module 1 session',
        'Schedule post-programme review',
        'Add one-to-one session',
        'Schedule individual session',
      ]

      buttonTextVariations.forEach(buttonText => {
        const dataWithCustomButtonText = {
          ...mockGroupSessionsData,
          modules: [
            {
              ...mockGroupSessionsData.modules![0],
              scheduleButtonText: buttonText,
            },
          ],
        }
        const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithCustomButtonText)
        const accordionItems = presenter.getAccordionItems()
        const content = accordionItems[0].content.html

        expect(content).toContain(buttonText)
        expect(content).toContain('govuk-button--secondary')
        expect(content).toContain(`href="/${groupId}/module-1/schedule-session-type"`)
      })
    })

    it('handles sessions with empty arrays gracefully', () => {
      const moduleWithEmptyFields = {
        ...mockGroupSessionsData,
        modules: [
          {
            id: 'module-3',
            name: 'Module 3',
            number: 3,
            scheduleButtonText: 'Schedule Module 3 session',
            startDateText: {
              estimatedStartDateText: 'Estimated start date',
              sessionStartDate: '1 April 2025',
            },
            sessions: [
              {
                id: 'session-3',
                name: 'Session 3',
                number: 1,
                type: 'Group',
                isCatchup: false,
                participants: [] as { name: { forename: string; surname: string } }[],
                dateOfSession: '1 April 2025',
                timeOfSession: '10:00am to 11:30am',
                timeWithCapitalisedMidday: '10:00am to 11:30am',
                facilitators: [] as string[],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, moduleWithEmptyFields)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).toContain('Session 3')
      expect(content).not.toContain('undefined')
    })
  })

  describe('restricted (excluded) participants', () => {
    const dataWithExcludedSession = (): ProgrammeGroupModuleSessionsResponse => ({
      ...mockGroupSessionsData,
      modules: [
        {
          ...mockGroupSessionsData.modules![0],
          sessions: [
            {
              ...mockGroupSessionsData.modules![0].sessions![0],
              id: 'included-session',
              name: 'Included session',
              dateOfSession: '15 March 2025',
              participants: [{ name: { forename: 'John', surname: 'Doe' } }],
            },
            {
              ...mockGroupSessionsData.modules![0].sessions![1],
              id: 'excluded-session',
              name: 'Excluded session',
              dateOfSession: '22 March 2025',
              participants: [
                {
                  name: { forename: 'Restricted', surname: 'Person' },
                  crn: 'X999999',
                  isLimitedAccessOffender: true,
                  isExcluded: true,
                },
              ],
            },
          ],
        },
      ],
    })

    it('renders a restricted row showing the CRN and RESTRICTED ACCESS badge instead of session details', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithExcludedSession())
      const content = presenter.getAccordionItems()[0].content.html

      expect(content).toContain(
        '<td class="govuk-table__cell" data-excluded="true"><span aria-hidden="true">X999999</span><span class="govuk-visually-hidden">X 9 9 9 9 9 9</span><br><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span></td>',
      )
      expect(content).toContain(
        '<td class="govuk-table__cell"><span aria-hidden="true">X999999</span><span class="govuk-visually-hidden">X 9 9 9 9 9 9</span></td>',
      )
      expect(content).toContain('<td class="govuk-table__cell">Restricted</td>')
      expect(content).not.toContain('<a href="/group-1/excluded-session/')
    })

    it('tags the table so excluded rows can be pinned to the bottom on the client', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithExcludedSession())
      const content = presenter.getAccordionItems()[0].content.html

      expect(content).toContain('data-caselist-table="true"')
    })

    it('marks the excluded row and table so the client can pin restricted rows to the bottom', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithExcludedSession())
      const content = presenter.getAccordionItems()[0].content.html

      expect(content).toContain('data-caselist-table="true"')
      expect(content).toContain('data-excluded="true"')
    })

    it('shows the CRN rather than the name for an excluded participant within the participants list', () => {
      const data = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                participants: [
                  {
                    name: { forename: 'Restricted', surname: 'Person' },
                    crn: 'X999999',
                    isLimitedAccessOffender: true,
                    isExcluded: true,
                  },
                  { name: { forename: 'John', surname: 'Doe' } },
                ],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, data)
      const content = presenter.getAccordionItems()[0].content.html

      expect(content).toContain(
        'Doe, John<br/> <span aria-hidden="true">X999999</span><span class="govuk-visually-hidden">X 9 9 9 9 9 9</span>',
      )
      expect(content).not.toContain('Restricted Person')
      expect(content).not.toContain('Person, Restricted')
    })
  })

  describe('scheduleSessionSuccessMessageArgs', () => {
    it('returns success message when provided by BFF', () => {
      const presenter = new SessionScheduleAttendancePresenter(
        groupId,
        mockGroupSessionsData,
        'Getting started one-to-one for Jane Smith has been added.',
      )

      const messageArgs = presenter.scheduleSessionSuccessMessageArgs

      expect(messageArgs).toEqual({
        variant: 'success',
        title: 'Success',
        text: 'Getting started one-to-one for Jane Smith has been added.',
        dismissible: true,
      })
    })

    it('returns success message for group sessions', () => {
      const presenter = new SessionScheduleAttendancePresenter(
        groupId,
        mockGroupSessionsData,
        'Managing emotions has been added.',
      )

      const messageArgs = presenter.scheduleSessionSuccessMessageArgs

      expect(messageArgs).toEqual({
        variant: 'success',
        title: 'Success',
        text: 'Managing emotions has been added.',
        dismissible: true,
      })
    })

    it('returns null when no success message is provided', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)

      const messageArgs = presenter.scheduleSessionSuccessMessageArgs

      expect(messageArgs).toBeNull()
    })

    it('handles empty string success message', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData, '')

      const messageArgs = presenter.scheduleSessionSuccessMessageArgs

      expect(messageArgs).toBeNull()
    })
  })

  describe('non-standard names and text', () => {
    it('renders session name exactly as provided', () => {
      const dataWithNonStandardNames = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Session with CAPS and Numbers 123',
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithNonStandardNames)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).toContain('Session with CAPS and Numbers 123')
    })

    it('renders module name exactly as provided', () => {
      const dataWithNonStandardModuleName = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            name: 'MODULE_001: Special-Format Name',
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithNonStandardModuleName)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems[0].heading.text).toBe('MODULE_001: Special-Format Name')
    })

    it('preserves special characters in names', () => {
      const dataWithSpecialCharacters = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                ...mockGroupSessionsData.modules![0].sessions![0],
                name: 'Session & Assessment (Part 1)',
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithSpecialCharacters)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).toContain('Session &amp; Assessment (Part 1)')
    })

    it('handles whitespace-only module names gracefully', () => {
      const dataWithWhitespaceOnly = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            name: '   ',
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithWhitespaceOnly)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems[0].heading.text).toBe('')
    })

    it('renders undefined/missing session fields as empty strings', () => {
      const dataWithMissingFields = {
        ...mockGroupSessionsData,
        modules: [
          {
            ...mockGroupSessionsData.modules![0],
            sessions: [
              {
                id: 'session-x',
                number: 1,
                name: undefined as unknown as string,
                type: undefined as unknown as string,
                isCatchup: false,
                participants: undefined as unknown as { name: { forename: string; surname: string } }[],
                dateOfSession: undefined as unknown as string,
                timeOfSession: undefined as unknown as string,
                timeWithCapitalisedMidday: undefined as unknown as string,
                facilitators: undefined as unknown as string[],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithMissingFields)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).not.toContain('undefined')
      expect(content).toContain('<tr class="govuk-table__row">')
    })

    it('handles mixed case and special formatting in table headers', () => {
      const presenter = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const accordionItems = presenter.getAccordionItems()
      const content = accordionItems[0].content.html

      expect(content).toContain('Session name')
      expect(content).toContain('Session type')
      expect(content).toContain('Participants')
      expect(content).toContain('Date of session')
      expect(content).toContain('Time')
      expect(content).toContain('Facilitators')
    })

    it('renders all actual programme module headings correctly', () => {
      const actualModuleNames = [
        'Pre-group one-to-ones',
        'Getting started',
        'Managing myself',
        "Managing life's problems",
        'People around me',
        'Bringing it all together',
        'Post-programme reviews',
      ]

      const dataWithActualModules = {
        ...mockGroupSessionsData,
        modules: actualModuleNames.map((name, index) => {
          const module: NonNullable<ProgrammeGroupModuleSessionsResponse['modules']>[number] = {
            id: `module-${index}`,
            number: index + 1,
            name,
            scheduleButtonText: `Schedule ${name}`,
            startDateText: {
              estimatedStartDateText: 'Estimated start date',
              sessionStartDate: '15 March 2025',
            },
            sessions: [],
          }
          return module
        }),
      }

      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithActualModules)
      const accordionItems = presenter.getAccordionItems()

      // Rigid check: fail if modules are added, removed, or reordered
      const extractedHeadings = accordionItems.map(item => item.heading.text)
      expect(extractedHeadings).toEqual(actualModuleNames)
    })
  })

  describe('new modules detection', () => {
    it('detects when a new module is added to existing modules', () => {
      const initialData = mockGroupSessionsData
      const presenter1 = new SessionScheduleAttendancePresenter(groupId, initialData)
      const initialCount = presenter1.getAccordionItems().length

      const dataWithNewModule = {
        ...initialData,
        modules: [
          ...initialData.modules!,
          {
            id: 'module-3',
            number: 3,
            name: 'Module 3: New Content',
            scheduleButtonText: 'Schedule Module 3 session',
            startDateText: {
              estimatedStartDateText: 'Expected to start',
              sessionStartDate: '15 May 2025',
            },
            sessions: [] as NonNullable<ProgrammeGroupModuleSessionsResponse['modules']>[number]['sessions'],
          },
        ],
      }
      const presenter2 = new SessionScheduleAttendancePresenter(groupId, dataWithNewModule)
      const newCount = presenter2.getAccordionItems().length

      expect(newCount).toBe(initialCount + 1)
      expect(newCount).toBe(3)
    })

    it('detects new module with sessions', () => {
      const dataWithNewModuleAndSessions = {
        ...mockGroupSessionsData,
        modules: [
          ...mockGroupSessionsData.modules!,
          {
            id: 'module-4',
            number: 4,
            name: 'Module 4: Advanced Skills',
            scheduleButtonText: 'Schedule Module 4 session',
            startDateText: {
              estimatedStartDateText: 'Estimated to start',
              sessionStartDate: '1 June 2025',
            },
            sessions: [
              {
                id: 'session-4',
                number: 1,
                name: 'Session 1: Advanced Techniques',
                type: 'Workshop',
                isCatchup: false,
                participants: [
                  { name: { forename: 'John', surname: 'Doe' } },
                  { name: { forename: 'Jane', surname: 'Smith' } },
                  { name: { forename: 'Bob', surname: 'Brown' } },
                ],
                dateOfSession: '1 June 2025',
                timeOfSession: '10:00am to 12:00pm',
                timeWithCapitalisedMidday: '10:00am to midday',
                facilitators: ['Facilitator 3'],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithNewModuleAndSessions)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems).toHaveLength(3)
      expect(accordionItems[2].heading.text).toBe('Module 4: Advanced Skills')
      expect(accordionItems[2].content.html).toContain('Session 1: Advanced Techniques')
      expect(accordionItems[2].content.html).toContain('Workshop')
    })

    it('includes new module in correct order', () => {
      const dataWithNewModuleAtStart = {
        ...mockGroupSessionsData,
        modules: [
          {
            id: 'module-0',
            number: 0,
            name: 'Module 0: Foundations',
            scheduleButtonText: 'Schedule Module 0 session',
            startDateText: {
              estimatedStartDateText: 'Starting',
              sessionStartDate: '1 March 2025',
            },
            sessions: [] as NonNullable<ProgrammeGroupModuleSessionsResponse['modules']>[number]['sessions'],
          },
          ...mockGroupSessionsData.modules!,
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithNewModuleAtStart)
      const accordionItems = presenter.getAccordionItems()

      expect(accordionItems).toHaveLength(3)
      expect(accordionItems[0].heading.text).toBe('Module 0: Foundations')
      expect(accordionItems[1].heading.text).toBe('Module 1: Getting Started')
      expect(accordionItems[2].heading.text).toBe('Module 2: Skills Development')
    })

    it('renders all sessions in new module', () => {
      const dataWithMultiSessionNewModule = {
        ...mockGroupSessionsData,
        modules: [
          ...mockGroupSessionsData.modules!,
          {
            id: 'module-5',
            number: 5,
            name: 'Module 5: Assessment',
            scheduleButtonText: 'Schedule Module 5 session',
            startDateText: {
              estimatedStartDateText: 'Scheduled for',
              sessionStartDate: '15 June 2025',
            },
            sessions: [
              {
                id: 'session-5a',
                number: 1,
                name: 'Session 1: Written Assessment',
                type: 'Assessment',
                isCatchup: false,
                participants: [{ name: { forename: 'John', surname: 'Doe' } }],
                dateOfSession: '15 June 2025',
                timeOfSession: '9:00am to 10:00am',
                timeWithCapitalisedMidday: '9:00am to 10:00am',
                facilitators: ['Invigilator 1'],
              },
              {
                id: 'session-5b',
                number: 2,
                name: 'Session 2: Practical Assessment',
                type: 'Assessment',
                isCatchup: false,
                participants: [{ name: { forename: 'John', surname: 'Doe' } }],
                dateOfSession: '22 June 2025',
                timeOfSession: '2:00pm to 3:30pm',
                timeWithCapitalisedMidday: '2:00pm to 3:30pm',
                facilitators: ['Invigilator 2'],
              },
            ],
          },
        ],
      }
      const presenter = new SessionScheduleAttendancePresenter(groupId, dataWithMultiSessionNewModule)
      const accordionItems = presenter.getAccordionItems()
      const newModuleContent = accordionItems[2].content.html

      expect(newModuleContent).toContain('Session 1: Written Assessment')
      expect(newModuleContent).toContain('Session 2: Practical Assessment')
      expect(newModuleContent).toContain('15 June 2025')
      expect(newModuleContent).toContain('22 June 2025')
    })

    it('detects removal of existing module', () => {
      const presenter1 = new SessionScheduleAttendancePresenter(groupId, mockGroupSessionsData)
      const initialCount = presenter1.getAccordionItems().length

      const dataWithRemovedModule = {
        ...mockGroupSessionsData,
        modules: [mockGroupSessionsData.modules![0]],
      }
      const presenter2 = new SessionScheduleAttendancePresenter(groupId, dataWithRemovedModule)
      const reducedCount = presenter2.getAccordionItems().length

      expect(reducedCount).toBe(initialCount - 1)
      expect(reducedCount).toBe(1)
    })
  })
})
