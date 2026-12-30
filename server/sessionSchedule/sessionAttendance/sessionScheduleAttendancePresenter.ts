import {
  Participant,
  ProgrammeGroupModuleSessionsResponse,
  ProgrammeGroupModuleSessionsResponseGroupModule,
  ProgrammeGroupModuleSessionsResponseGroupSession,
} from '@manage-and-deliver-api'
import { AccordionArgsItem } from '../../utils/govukFrontendTypes'
import { MojAlertComponentArgs } from '../../interfaces/alertComponentArgs'
import {
  convertToUrlFriendlyKebabCase,
  getEditSessionRouteTitle,
  formatPersonName,
  formatPersonNameSurnameForename,
} from '../../utils/utils'
import ViewUtils from '../../utils/viewUtils'
import GroupServiceLayoutPresenter, {
  GroupServiceNavigationValues,
} from '../../shared/groups/groupServiceLayoutPresenter'

const BRINGING_IT_ALL_TOGETHER_MODULE = 'bringing it all together'

export default class SessionScheduleAttendancePresenter extends GroupServiceLayoutPresenter {
  constructor(
    readonly groupId: string,
    private readonly groupSessionsData: ProgrammeGroupModuleSessionsResponse | null = null,
    private readonly successMessage?: string,
  ) {
    super(GroupServiceNavigationValues.sessionsAndAttendanceTab, groupId)
  }

  get pageTitle(): string {
    return 'Sessions and attendance'
  }

  get text() {
    const groupCode = this.groupSessionsData?.group?.code

    return {
      headingCaptionText: groupCode || '',
      headingText: 'Sessions and attendance',
    }
  }

  isCatchupSession(session: ProgrammeGroupModuleSessionsResponseGroupSession): boolean {
    return session.isCatchup ?? false
  }

  get scheduleSessionSuccessMessageArgs(): MojAlertComponentArgs | null {
    if (!this.successMessage) return null

    return {
      variant: 'success',
      title: 'Success',
      text: this.successMessage,
      dismissible: true,
    }
  }

  getAccordionItems(): AccordionArgsItem[] {
    const modules = this.modulesSessions()

    if (!modules.length) {
      return [
        {
          heading: { text: 'No modules available' },
          content: {
            html: '<p class="govuk-body">There are no module details available for this group yet.</p>',
          },
          expanded: true,
        },
      ]
    }

    return modules.map(moduleSession => ({
      heading: { text: this.moduleHeading(moduleSession) },

      content: { html: this.moduleContent(moduleSession) },
      expanded: false,
    }))
  }

  private modulesSessions(): ProgrammeGroupModuleSessionsResponseGroupModule[] {
    const modulesSessions = this.groupSessionsData?.modules
    return Array.isArray(modulesSessions) ? (modulesSessions as ProgrammeGroupModuleSessionsResponseGroupModule[]) : []
  }

  private moduleHeading(moduleSession: ProgrammeGroupModuleSessionsResponseGroupModule) {
    return `${moduleSession.name ?? ''}`.trim()
  }

  private moduleHeadingAppended(moduleSession: ProgrammeGroupModuleSessionsResponseGroupModule): string {
    const heading = this.moduleHeading(moduleSession)
    return heading === 'Pre-group one-to-ones' || heading === 'Post-programme reviews' ? '' : ' sessions'
  }

  private isExcludedSession(session: ProgrammeGroupModuleSessionsResponseGroupSession): boolean {
    return session.participants?.length === 1 && Boolean(session.participants[0].isExcluded)
  }

  private moduleContent(moduleSession: ProgrammeGroupModuleSessionsResponseGroupModule) {
    const sessions = Array.isArray(moduleSession.sessions)
      ? [...moduleSession.sessions].sort((a, b) => this.compareSessionsForDisplayOrder(a, b))
      : []

    const sessionsHtml =
      sessions.length > 0
        ? `
      <table class="govuk-table" data-module="moj-sortable-table" data-caselist-table="true">
      <caption class="govuk-table__caption--s govuk-!-text-align-left"><strong>Scheduled ${this.moduleHeading(moduleSession)}${this.moduleHeadingAppended(moduleSession)}</strong></caption>
        <thead class="govuk-table__head">
          <tr class="govuk-table__row">
            <th scope="col" class="govuk-table__header">Session name</th>
            <th scope="col" class="govuk-table__header">Session type</th>
            <th scope="col" class="govuk-table__header">Participants</th>
            <th scope="col" class="govuk-table__header" aria-sort="none" data-sortable>Date of session</th>
            <th scope="col" class="govuk-table__header">Time</th>
            <th scope="col" class="govuk-table__header">Facilitators</th>
          </tr>
        </thead>
        <tbody class="govuk-table__body">
          ${sessions.map((session: ProgrammeGroupModuleSessionsResponseGroupSession) => this.sessionTableRow(session)).join('')}
        </tbody>
      </table>
    `
        : ''

    const startDateTextHtml = this.getStartDateText(moduleSession)
    const scheduleButtonText = moduleSession.scheduleButtonText || 'Schedule a session'
    const scheduleButtonHref = this.scheduleSessionHref(moduleSession)

    const scheduleButtonHtml = `
    ${startDateTextHtml}
    <div class="govuk-!-margin-top-4">
      <a class="govuk-button govuk-button--secondary" data-module="govuk-button" href="${scheduleButtonHref}">
        ${scheduleButtonText}
      </a>
    </div>
  `

    return `${sessionsHtml}${scheduleButtonHtml}`
  }

  private getStartDateText(moduleSession: ProgrammeGroupModuleSessionsResponseGroupModule): string {
    const isBringingItAllTogether = moduleSession.name.toLowerCase() === BRINGING_IT_ALL_TOGETHER_MODULE
    const hasStartDateText =
      moduleSession.startDateText?.estimatedStartDateText && moduleSession.startDateText?.sessionStartDate

    if (isBringingItAllTogether || !hasStartDateText) {
      return ''
    }

    return `<p class="govuk-body"><strong>${moduleSession.startDateText.estimatedStartDateText}:</strong> ${moduleSession.startDateText.sessionStartDate}</p>`
  }

  // Group sessions (and their catch-ups, kept together via matching session `number`) are
  // listed first in sequence order, with individual (one-to-one) sessions at the bottom.
  private compareSessionsForDisplayOrder(
    sessionA: ProgrammeGroupModuleSessionsResponseGroupSession,
    sessionB: ProgrammeGroupModuleSessionsResponseGroupSession,
  ): number {
    const sessionTypeDifference = this.sessionTypeRank(sessionA) - this.sessionTypeRank(sessionB)
    if (sessionTypeDifference !== 0) return sessionTypeDifference

    const numberDifference = (sessionA.number ?? 0) - (sessionB.number ?? 0)
    if (numberDifference !== 0) return numberDifference

    const catchupDifference = Number(this.isCatchupSession(sessionA)) - Number(this.isCatchupSession(sessionB))
    if (catchupDifference !== 0) return catchupDifference

    const dateTimeA = Number(this.sortableTableDateIncludingTime(sessionA.dateOfSession, sessionA.timeOfSession))
    const dateTimeB = Number(this.sortableTableDateIncludingTime(sessionB.dateOfSession, sessionB.timeOfSession))
    const dateTimeDifference =
      (Number.isFinite(dateTimeA) ? dateTimeA : Number.POSITIVE_INFINITY) -
      (Number.isFinite(dateTimeB) ? dateTimeB : Number.POSITIVE_INFINITY)
    if (dateTimeDifference !== 0) return dateTimeDifference

    return (sessionA.name || '').localeCompare(sessionB.name || '')
  }

  private sessionTypeRank(session: ProgrammeGroupModuleSessionsResponseGroupSession): number {
    return session.type?.toLowerCase().includes('group') ? 0 : 1
  }

  private sessionNameForDisplay(session: ProgrammeGroupModuleSessionsResponseGroupSession): string {
    const name = session.name || ''
    const type = session.type?.trim().toLowerCase() || ''
    const participant = session.participants?.length === 1 ? session.participants[0] : undefined
    if (
      !['individual', 'one-to-one', 'one_to_one'].includes(type) ||
      !participant ||
      participant.isExcluded ||
      !participant.name.forename ||
      !participant.name.surname
    ) {
      return name
    }

    const originalName = formatPersonName(participant.name)
    if (!name.startsWith(`${originalName}:`) && !name.startsWith(`${originalName} (`)) return name

    return `${formatPersonNameSurnameForename(participant.name)}${name.slice(originalName.length)}`
  }

  private sessionTableRow(session: ProgrammeGroupModuleSessionsResponseGroupSession): string {
    const participants = session.participants?.length
      ? [...session.participants]
          .sort((a, b) => {
            const excludedOrder = Number(Boolean(a.isExcluded)) - Number(Boolean(b.isExcluded))
            if (excludedOrder !== 0 || a.isExcluded) return excludedOrder

            return (
              a.name.surname.localeCompare(b.name.surname, undefined, { sensitivity: 'base' }) ||
              a.name.forename.localeCompare(b.name.forename, undefined, { sensitivity: 'base' })
            )
          })
          .map((participant: Participant) =>
            participant.isExcluded
              ? ViewUtils.crnHtml(participant.crn ?? '')
              : ViewUtils.escape(formatPersonNameSurnameForename(participant.name)),
          )
          .join('<br/> ')
      : ''
    const facilitators = session.facilitators?.length
      ? session.facilitators.join('<span class="govuk-!-display-block govuk-!-margin-bottom-1"></span>')
      : ''
    const dateSortValue = this.sortableTableDateIncludingTime(session.dateOfSession, session.timeOfSession)
    const sessionTitle = getEditSessionRouteTitle(session.name || '', session.type)
    const baseSlug = convertToUrlFriendlyKebabCase(sessionTitle) || 'session'
    const sessionSlug =
      this.isCatchupSession(session) && !baseSlug.endsWith('-catch-up') ? `${baseSlug}-catch-up` : baseSlug

    if (this.isExcludedSession(session)) {
      const participant = session.participants[0]
      return `
    <tr class="govuk-table__row">
      <td class="govuk-table__cell" data-excluded="true">${ViewUtils.crnHtml(participant.crn ?? '')}<br><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span></td>
      <td class="govuk-table__cell">${this.isCatchupSession(session) ? 'Catch-up' : session.type || ''}</td>
      <td class="govuk-table__cell">${ViewUtils.crnHtml(participant.crn ?? '')}</td>
      <td class="govuk-table__cell" data-sort-value="${dateSortValue}">Restricted</td>
      <td class="govuk-table__cell">Restricted</td>
      <td class="govuk-table__cell">Restricted</td>
    </tr>
  `
    }

    return `
    <tr class="govuk-table__row">
      <td class="govuk-table__cell"><a href="/${this.groupId}/${session.id}/${sessionSlug}">${ViewUtils.escape(this.sessionNameForDisplay(session))}</a></td>
      <td class="govuk-table__cell">${this.isCatchupSession(session) ? 'Catch-up' : session.type || ''}</td>
      <td class="govuk-table__cell">${participants}</td>
      <td class="govuk-table__cell" data-sort-value="${dateSortValue}">${session.dateOfSession || ''}</td>
      <td class="govuk-table__cell">${session.timeWithCapitalisedMidday || ''}</td>
      <td class="govuk-table__cell">${facilitators}</td>
    </tr>
  `
  }

  // End time (total minutes since midnight) is divided by 1440 (mins/day) // to produce a sub-millisecond fractional tie-breaker for sessions sharing // the same date and start time.
  private sortableTableDateIncludingTime(dateString: string | undefined, timeString: string | undefined): string {
    if (!dateString) return ''
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return dateString

    const times = [...(timeString?.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi) ?? [])]
    const [startTime, endTime] = times
    if (!startTime) return date.getTime().toString()

    const [, hours, minutes = '0', meridiem] = startTime
    const hoursIn24HourFormat = (Number(hours) % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0)
    date.setHours(hoursIn24HourFormat, Number(minutes), 0, 0)

    if (!endTime) return date.getTime().toString()
    // End time (total minutes since midnight) is divided by 1440 (mins/day) // to produce a sub-millisecond fractional tie-breaker for sessions sharing // the same date and start time.
    const [, endHours, endMinutes = '0', endMeridiem] = endTime
    const endTimeInMinutes =
      ((Number(endHours) % 12) + (endMeridiem.toLowerCase() === 'pm' ? 12 : 0)) * 60 + Number(endMinutes)
    return (date.getTime() + endTimeInMinutes / 1440).toString()
  }

  private scheduleSessionHref(moduleSession: ProgrammeGroupModuleSessionsResponseGroupModule) {
    return `/${this.groupId}/${moduleSession.id}/schedule-session-type`
  }
}
