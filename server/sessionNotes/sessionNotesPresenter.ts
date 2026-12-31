import { SessionNotes } from '@manage-and-deliver-api'
import attendanceOptionText from '../utils/attendanceUtils'
import { FormValidationError } from '../utils/formValidationError'
import PresenterUtils from '../utils/presenterUtils'
import {
  convertToUrlFriendlyKebabCase,
  formatPersonName,
  formatPersonNameSurnameForename,
  getEditSessionRouteTitle,
} from '../utils/utils'
import { MojAlertComponentArgs } from '../interfaces/alertComponentArgs'

export type SessionNotesData = SessionNotes & {
  referralId: string
  isAttendanceHistory: boolean
  source?: string
  isSaved?: boolean
  personOnProbationName?: string
  preOrPostProgrammeIsCatchup?: boolean
}

export const isPostProgrammeReview = (moduleName: string): boolean =>
  moduleName.trim().toLowerCase() === 'post-programme reviews'

const isPreGroupOneToOne = (moduleName: string): boolean => moduleName.trim().toLowerCase() === 'pre-group one-to-ones'

export const isPreOrPostProgrammeSession = (moduleName: string): boolean =>
  isPreGroupOneToOne(moduleName) || isPostProgrammeReview(moduleName)

export default class SessionNotesPresenter {
  constructor(
    private readonly data: SessionNotesData,
    private readonly validationError: FormValidationError | null = null,
  ) {}

  get pageTitle(): string {
    const sessionName = isPreGroupOneToOne(this.data.moduleName)
      ? this.preOrPostProgrammeSessionName
      : this.data.sessionName
    return `${sessionName} attendance and session notes`
  }

  get text() {
    const personOnProbationName = this.data.pageTitle.split(':')[0].trim()
    const successMessageName = this.data.personOnProbationName?.trim() || personOnProbationName
    let headingText = this.data.pageTitle
    if (
      isPreGroupOneToOne(this.data.moduleName) &&
      this.data.preOrPostProgrammeIsCatchup &&
      !/catch-up session notes$/i.test(headingText)
    ) {
      headingText = / session notes$/i.test(headingText)
        ? headingText.replace(/ session notes$/i, ' catch-up session notes')
        : `${headingText} catch-up`
    }
    const lastUpdatedText =
      this.data.sessionNotesCreatedByFullName && this.data.lastUpdatedDate
        ? `Last updated by ${this.data.sessionNotesCreatedByFullName} on ${this.data.lastUpdatedDate}.`
        : 'Last updated details unavailable.'

    return {
      headingText,
      personOnProbationName,
      successMessage: `Attendance recorded for ${successMessageName}.`,
      lastUpdatedText,
      updateAttendanceAndNotesButtonText: 'Update attendance and notes',
      attendanceSummaryTitle: 'Attendance summary',
      sessionNotesTitle: 'Session notes',
      sessionName: this.data.sessionName,
    }
  }

  get successMessageSummary(): MojAlertComponentArgs | null {
    if (!this.data.isSaved) return null

    return {
      title: '',
      text: this.text.successMessage,
      variant: 'success',
      dismissible: true,
      showTitleAsHeading: true,
    }
  }

  get sessionNotesData(): SessionNotesData {
    return this.data
  }

  get isReadOnly(): boolean {
    return this.data.source === 'edit-session'
  }

  private get preOrPostProgrammeSessionName(): string {
    const { sessionName, preOrPostProgrammeIsCatchup } = this.data
    if (preOrPostProgrammeIsCatchup === undefined) {
      throw new Error('Pre-group or post-programme catch-up status is missing')
    }

    return preOrPostProgrammeIsCatchup && !sessionName.toLowerCase().endsWith('catch-up')
      ? `${sessionName} catch-up`
      : sessionName
  }

  get sessionDetailsHref(): string {
    let sessionRouteTitle = `${this.data.moduleName} ${this.data.sessionNumber}`
    if (isPostProgrammeReview(this.data.moduleName)) {
      sessionRouteTitle = this.preOrPostProgrammeSessionName
    } else if (isPreGroupOneToOne(this.data.moduleName)) {
      sessionRouteTitle = getEditSessionRouteTitle(this.preOrPostProgrammeSessionName)
    } else if (this.data.sessionName.toLowerCase().includes('one-to-one')) {
      sessionRouteTitle = getEditSessionRouteTitle(this.data.sessionName)
    }
    const sessionSlug = convertToUrlFriendlyKebabCase(sessionRouteTitle) || 'session'

    return `/${this.data.groupId}/${this.data.sessionId}/${sessionSlug}`
  }

  get sessionDetailsLinkText(): string {
    const { sessionName, moduleName, personName } = this.data
    if (isPostProgrammeReview(moduleName)) {
      return `${formatPersonNameSurnameForename(personName)}: ${this.preOrPostProgrammeSessionName} notes`
    }
    if (!sessionName.toLowerCase().includes('one-to-one')) return `${moduleName}: ${sessionName}`

    const formattedName = formatPersonNameSurnameForename(personName)
    const displaySessionName = isPreGroupOneToOne(moduleName) ? this.preOrPostProgrammeSessionName : sessionName
    const existingPrefix = [formatPersonName(personName), formattedName].find(name =>
      displaySessionName.startsWith(`${name}: `),
    )
    const title = existingPrefix ? displaySessionName.slice(existingPrefix.length + 2) : displaySessionName
    return `${formattedName}: ${title}`
  }

  get backLinkArgs() {
    if (this.data.source === 'edit-session') {
      return {
        text: `Back to ${this.data.moduleName}`,
        href: this.sessionDetailsHref,
      }
    }

    return {
      text: this.data.isAttendanceHistory ? 'Back to Attendance history' : 'Back to Sessions and attendance',
      href: this.data.isAttendanceHistory
        ? `/referral/${this.data.referralId}/attendance-history`
        : `/group/${this.data.groupId}/sessions-and-attendance`,
    }
  }

  get attendanceOptionText() {
    return attendanceOptionText(this.data.sessionAttendance, { fallbackStatus: 'notAttended' })
  }

  get errorSummary() {
    return PresenterUtils.errorSummary(this.validationError)
  }

  get fields() {
    return {
      sessionNotes: {
        errorMessage: PresenterUtils.errorMessage(this.validationError, 'sessionNotes'),
        value: this.data.sessionNotes ?? '',
      },
    }
  }

  get pageUrl(): string {
    const sessionSlug = convertToUrlFriendlyKebabCase(this.data.sessionName)
    return `/${this.data.groupId}/${this.data.sessionId}/${sessionSlug}-attendance-and-session-notes`
  }

  get recordAttendanceUrl(): string {
    const query = new URLSearchParams({ referralId: this.data.referralId })

    return `/${this.data.groupId}/${this.data.sessionId}/record-attendance?${query.toString()}`
  }

  get pageHeaderActionsArgs() {
    return {
      classes: 'govuk-!-margin-bottom-0',
      heading: {
        text: this.text.headingText,
        classes: 'govuk-heading-l',
      },
      items: [
        this.isReadOnly
          ? {
              text: this.text.updateAttendanceAndNotesButtonText,
              classes: 'govuk-button--primary',
              href: this.recordAttendanceUrl,
            }
          : {
              text: this.text.updateAttendanceAndNotesButtonText,
              classes: 'govuk-button--primary',
              element: 'button',
              type: 'submit',
              attributes: {
                form: 'session-notes-form',
              },
            },
      ],
    }
  }

  getNotesRows(notes: string): number {
    const estimatedRows = notes
      .split(/\r\n|\r|\n/)
      .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 100)), 0)

    return Math.min(Math.max(estimatedRows, 8), 50)
  }
}
