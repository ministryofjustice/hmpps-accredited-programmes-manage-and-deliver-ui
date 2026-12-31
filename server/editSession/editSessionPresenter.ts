import { AttendanceAndSessionNotes, GroupSessionResponse } from '@manage-and-deliver-api'
import { MultiSelectTableArgs } from '@manage-and-deliver-ui'
import attendanceOptionText, { attendanceOptionTextTags } from '../utils/attendanceUtils'
import { FormValidationError } from '../utils/formValidationError'
import { TableArgs } from '../utils/govukFrontendTypes'
import PresenterUtils from '../utils/presenterUtils'
import DateFormatUtils from '../utils/dateFormatUtils'
import {
  convertToUrlFriendlyKebabCase,
  formatPersonName,
  formatPersonNameSurnameForename,
  getEditSessionRouteTitle,
} from '../utils/utils'
import ViewUtils from '../utils/viewUtils'
import logger from '../../logger'

const restrictedAccessBadgeHtml = ' <br><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span>'

export function hasRecordedAttendance(sessionDetails: GroupSessionResponse): boolean {
  return Boolean(
    sessionDetails.attendanceAndSessionNotes?.some(
      attendanceRecord =>
        attendanceRecord.attendance && attendanceRecord.attendance.toLowerCase() !== 'to be confirmed',
    ),
  )
}

export function canDeleteSession(sessionDetails: GroupSessionResponse, isContactAdmin: boolean): boolean {
  if (!sessionDetails.unformattedEndDate || !Number.isFinite(new Date(sessionDetails.unformattedEndDate).getTime())) {
    logger.error('Cannot determine whether a session can be deleted: invalid end date')
    return false
  }

  if (DateFormatUtils.isDateTimeInPast(sessionDetails.unformattedEndDate)) {
    return isContactAdmin
  }

  return !hasRecordedAttendance(sessionDetails)
}

export default class EditSessionPresenter {
  readonly canBeDeleted: boolean

  constructor(
    readonly groupId: string,
    readonly sessionDetails: GroupSessionResponse,
    readonly sessionId: string,
    readonly deleteUrl: string,
    readonly successMessage: string | null = null,
    readonly editSessionSuccessMessage: string | null = null,
    readonly isAttendanceHistory: boolean = false,
    private readonly validationError: FormValidationError | null = null,
    private readonly attendanceHistoryReferralId: string | null = null,
    private readonly hasGroupMembers: boolean = false,
    isContactAdmin: boolean = false,
  ) {
    this.canBeDeleted = canDeleteSession(sessionDetails, isContactAdmin)
  }

  get pageTitle(): string {
    if (this.isOneToOneSession) {
      return `${this.sessionTitle}`
    }

    return this.sessionDetails.pageTitle
  }

  private get sessionTitle(): string {
    return getEditSessionRouteTitle(this.sessionDetails.pageTitle, this.sessionDetails.sessionType)
  }

  get text() {
    return {
      pageHeading: `${this.sessionDetails.pageTitle}`,
      pageCaption: `${this.sessionDetails.code}`,
    }
  }

  private get isOneToOneSession(): boolean {
    const sessionType = this.sessionDetails.sessionType.toLowerCase()
    return sessionType === 'individual' || sessionType === 'one-to-one' || sessionType === 'one_to_one'
  }

  get canChangeAttendees(): boolean {
    return this.hasGroupMembers && !this.isOneToOneSession
  }

  get backLinkArgs() {
    return {
      text: this.isAttendanceHistory ? 'Back to Attendance history' : 'Back to Sessions and attendance',
      href: this.isAttendanceHistory
        ? `/referral/${this.attendanceHistoryReferralId}/attendance-history`
        : `/group/${this.groupId}/sessions-and-attendance`,
    }
  }

  get dateErrorSummary() {
    const summary = PresenterUtils.errorSummary(this.validationError)
    if (!summary) return null

    const dateErrors = summary.filter(item => item.field === 'session-details-date')
    return dateErrors.length > 0 ? dateErrors : null
  }

  get attendanceErrorSummary() {
    const summary = PresenterUtils.errorSummary(this.validationError)
    if (!summary) return null

    const attendanceErrors = summary.filter(item => item.field !== 'session-details-date')
    if (attendanceErrors.length === 0) return null

    const multiSelectError = attendanceErrors.find(item => item.field === 'multi-select-selected')
    if (multiSelectError) {
      const tableArgs = this.attendanceTableArgs as MultiSelectTableArgs
      const firstRowId = tableArgs.rows?.[0]?.id
      if (firstRowId) {
        // Map to the first checkbox so the error link points to an actual form control
        return attendanceErrors.map(item =>
          item.field === 'multi-select-selected' ? { ...item, field: `multi-select-${firstRowId}` } : item,
        )
      }
    }

    return attendanceErrors
  }

  private isExcludedAttendee(it: AttendanceAndSessionNotes): boolean {
    return Boolean(it.isExcluded)
  }

  // Attendees the current user is authorised to view - shown in the standard attendance table.
  get authorisedAttendees(): AttendanceAndSessionNotes[] {
    return (this.sessionDetails.attendanceAndSessionNotes || [])
      .filter(it => !this.isExcludedAttendee(it))
      .sort((a, b) => {
        const surnameOrder = a.name.surname.localeCompare(b.name.surname, undefined, { sensitivity: 'base' })
        if (surnameOrder !== 0) return surnameOrder
        return a.name.forename.localeCompare(b.name.forename, undefined, { sensitivity: 'base' })
      })
  }

  // Attendees the current user is not authorised to view - shown, CRN-only, in the Restricted participants table.
  get restrictedAttendees(): AttendanceAndSessionNotes[] {
    return (this.sessionDetails.attendanceAndSessionNotes || [])
      .filter(it => this.isExcludedAttendee(it))
      .sort((a, b) => a.crn.localeCompare(b.crn))
  }

  get hasAnyAttendees(): boolean {
    return (this.sessionDetails.attendanceAndSessionNotes?.length ?? 0) > 0
  }

  get hasRestrictedParticipants(): boolean {
    return this.restrictedAttendees.length > 0
  }

  get noAttendeesMessage(): string {
    return this.hasGroupMembers
      ? 'There are currently no people allocated to this session.'
      : 'There are currently no people allocated to this group.'
  }

  // "Scheduled to attend" names, with restricted participants shown as CRN-only
  get scheduledToAttendDisplay(): string[] {
    return [
      ...this.authorisedAttendees.map(it => ViewUtils.escape(formatPersonNameSurnameForename(it.name))),
      ...this.restrictedAttendees.map(it => ViewUtils.crnHtml(it.crn)),
    ]
  }

  get facilitatorsDisplay(): string[] {
    return this.sessionDetails.facilitators.map(formatPersonName)
  }

  get hasMultipleReferrals() {
    return this.authorisedAttendees.length > 1
  }

  get hasReferral() {
    return this.authorisedAttendees.length > 0
  }

  get sessionType() {
    return this.sessionDetails.isCatchup ? 'Catch-up' : this.sessionDetails.sessionType
  }

  attendanceOptionText(attendance: string | undefined) {
    return attendanceOptionText(attendance, attendanceOptionTextTags.editSession)
  }

  private get sessionNotesSlug() {
    const baseSlug = convertToUrlFriendlyKebabCase(this.sessionTitle) || 'session'
    return this.sessionDetails.isCatchup && !baseSlug.endsWith('-catch-up') ? `${baseSlug}-catch-up` : baseSlug
  }

  private hasSessionNotes(notes: unknown): boolean {
    if (typeof notes !== 'string') {
      return false
    }

    // HTML tags are stripped so validation is based on visible note text only.
    const text = notes.replace(/<[^>]*>/g, '').trim()
    return text.length > 0 && text.toLowerCase() !== 'not added'
  }

  private sessionNotesCell(notes: unknown, referralId: string, personName: string) {
    if (!this.hasSessionNotes(notes)) {
      return { text: 'Not added' }
    }

    const linkText = `${personName}: ${ViewUtils.escape(this.sessionTitle)} notes`
    return { html: `<a href="${this.sessionNotesPagePath(referralId)}">${linkText}</a>` }
  }

  private sessionNotesPagePath(referralId: string): string {
    return `/${this.groupId}/${this.sessionId}/${this.sessionNotesSlug}-attendance-and-session-notes?referralId=${encodeURIComponent(referralId)}&source=edit-session`
  }

  private attendeeCells(it: AttendanceAndSessionNotes) {
    const laoBadge = it.lao ? restrictedAccessBadgeHtml : ''
    const attendeeName = formatPersonNameSurnameForename(it.name)
    return [
      {
        html: `<a href="/referral-details/${it.referralId}/personal-details">${attendeeName}</a> ${ViewUtils.crnHtml(it.crn)}${laoBadge}`,
      },
      { html: this.attendanceOptionText(it.attendance).attendanceState },
      this.sessionNotesCell(it.sessionNotes, it.referralId, attendeeName),
    ]
  }

  get attendanceTableArgs(): MultiSelectTableArgs | TableArgs {
    const attendanceData = this.authorisedAttendees
    const headers = [
      {
        text: 'Name and CRN',
      },
      {
        text: 'Attendance',
      },
      {
        text: 'Session notes',
      },
    ]
    if (this.hasMultipleReferrals) {
      return {
        idPrefix: 'attendance-multi-select',
        caption: 'Attendance record and session notes',
        captionClasses: 'govuk-visually-hidden',
        headers,
        rows: attendanceData.map((it, index) => ({
          id: `attendance-multi-select-row-${index}`,
          value: it.referralId,
          checkBoxLabel: formatPersonNameSurnameForename(it.name),
          cells: this.attendeeCells(it),
        })),
      }
    }
    return {
      head: headers,
      caption: 'Attendance record and session notes',
      captionClasses: 'govuk-visually-hidden',
      rows: attendanceData.length > 0 ? [this.attendeeCells(attendanceData[0])] : [],
    }
  }

  get attendanceHeading() {
    return {
      text: 'Attendance and session notes',
      classes: 'govuk-heading-m',
    }
  }

  get restrictedParticipantsHeading() {
    return {
      text: 'Restricted participants',
      classes: 'govuk-heading-m',
    }
  }

  get restrictedParticipantsText(): string {
    return 'You cannot add attendance or session notes for restricted access participants.'
  }

  get restrictedParticipantsTableArgs(): TableArgs {
    return {
      head: [{ text: 'CRN' }, { text: 'Attendance' }, { text: 'Session notes' }],
      caption: 'Restricted participants',
      captionClasses: 'govuk-visually-hidden',
      rows: this.restrictedAttendees.map(it => [
        { html: `${ViewUtils.crnHtml(it.crn)}${restrictedAccessBadgeHtml}` },
        { text: 'Restricted' },
        { text: 'Restricted' },
      ]),
    }
  }

  get fields() {
    return {
      'multi-select-selected': {
        errorMessage: PresenterUtils.errorMessage(this.validationError, 'multi-select-selected'),
      },
    }
  }
}
