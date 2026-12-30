import { EditSessionAttendee, EditSessionAttendeesResponse } from '@manage-and-deliver-api'
import { FormValidationError } from '../../utils/formValidationError'
import PresenterUtils from '../../utils/presenterUtils'
import { CheckboxesArgsItem, RadiosArgsItem } from '../../utils/govukFrontendTypes'
import ViewUtils from '../../utils/viewUtils'
import { formatPersonNameSurnameForename } from '../../utils/utils'

export default class EditSessionAttendeesPresenter {
  constructor(
    readonly groupId: string,
    readonly backUrl: string,
    readonly sessionAttendees: EditSessionAttendeesResponse,
    private readonly validationError: FormValidationError | null = null,
    private readonly isSessionInPast: boolean = false,
    readonly canRemovePastAttendees: boolean = false,
  ) {}

  private get currentlyAttending(): EditSessionAttendee | null {
    return this.sessionAttendees.attendees.find(attendee => attendee.currentlyAttending) || null
  }

  get pageTitle(): string {
    return 'Edit who should attend the session'
  }

  get text() {
    return {
      headingText: 'Edit who should attend the session',
      pageHeading: `${this.sessionAttendees.sessionName}`,
    }
  }

  get errorSummary() {
    return PresenterUtils.errorSummary(this.validationError)
  }

  get backLinkArgs() {
    return {
      text: 'Back',
      href: this.backUrl,
    }
  }

  generateAttendeeRadioOptions(): RadiosArgsItem[] {
    return this.sortGroupMembersByExcluded().map(attendee => ({
      html: this.attendeeOptionHtml(attendee),
      value: attendee.referralId,
      checked: attendee.currentlyAttending === true,
      disabled: this.isAttendeeDisabled(attendee),
    }))
  }

  generateAttendeeCheckboxOptions(): CheckboxesArgsItem[] {
    return this.sortGroupMembersByExcluded().map(attendee => ({
      html: this.attendeeOptionHtml(attendee),
      value: `${attendee.referralId} + ${this.isExcludedMember(attendee) ? attendee.crn : formatPersonNameSurnameForename(attendee.name)}`,
      checked: attendee.currentlyAttending === true,
      disabled: this.isAttendeeDisabled(attendee),
    }))
  }

  // Keeps excluded/restricted members visible but always last, with visible members ordered by surname
  private sortGroupMembersByExcluded() {
    return [...this.sessionAttendees.attendees].sort((a, b) => {
      const excludedOrder = Number(this.isExcludedMember(a)) - Number(this.isExcludedMember(b))
      if (excludedOrder !== 0) return excludedOrder

      const surnameOrder = a.name.surname.localeCompare(b.name.surname, undefined, { sensitivity: 'base' })
      if (surnameOrder !== 0) return surnameOrder

      return a.name.forename.localeCompare(b.name.forename, undefined, { sensitivity: 'base' })
    })
  }

  private isExcludedMember(member: EditSessionAttendee): boolean {
    return member.isExcluded === true
  }

  private isAttendeeDisabled(attendee: EditSessionAttendee): boolean {
    return (
      this.isExcludedMember(attendee) ||
      (this.isSessionInPast && !this.canRemovePastAttendees && attendee.currentlyAttending)
    )
  }

  private attendeeOptionHtml(attendee: EditSessionAttendee): string {
    if (this.isExcludedMember(attendee)) {
      return `${ViewUtils.crnHtml(attendee.crn)}<br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span><p class="govuk-!-margin-bottom-0">You cannot edit whether a restricted participant should attend the session.</p>`
    }

    const attendeeHtml = `${ViewUtils.escape(formatPersonNameSurnameForename(attendee.name))} (${ViewUtils.crnHtml(attendee.crn)})`
    if (this.isSessionInPast && !this.canRemovePastAttendees && attendee.currentlyAttending) {
      return `${attendeeHtml}<p class="govuk-!-margin-bottom-0">You cannot remove someone from a session that has already taken place.</p>`
    }

    return attendeeHtml
  }

  get isGroupSession(): boolean {
    return this.sessionAttendees.sessionType.toUpperCase() === 'GROUP'
  }

  get fields() {
    return {
      'edit-session-attendees': {
        errorMessage: PresenterUtils.errorMessage(this.validationError, 'edit-session-attendees'),
      },
    }
  }
}
