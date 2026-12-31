import {
  ScheduleSessionRequest,
  ScheduleIndividualSessionDetailsResponse,
  CreateGroupTeamMember,
} from '@manage-and-deliver-api'
import { CheckboxesArgsItem, RadiosArgsItem, SelectArgsItem } from '../../utils/govukFrontendTypes'
import { FormValidationError } from '../../utils/formValidationError'
import PresenterUtils from '../../utils/presenterUtils'
import ViewUtils from '../../utils/viewUtils'
import { comparePersonNamesSurnameForename, formatPersonName, formatPersonNameSurnameForename } from '../../utils/utils'

export default class AddSessionDetailsPresenter {
  constructor(
    readonly sessionDetails: ScheduleIndividualSessionDetailsResponse,
    private readonly backLink: string,
    private readonly validationError: FormValidationError | null = null,
    private readonly createSessionDetailsFormData:
      | (Partial<ScheduleSessionRequest> & {
          sessionName?: string
          referralName?: string
          headingText?: string
          groupOrOneToOne?: string
        })
      | null = null,
    private readonly userInputData: Record<string, unknown> | null = null,
  ) {}

  get backLinkUri() {
    return this.backLink
  }

  get pageTitle(): string {
    return 'Add session details'
  }

  get errorSummary() {
    return PresenterUtils.errorSummary(this.validationError)
  }

  get utils() {
    return new PresenterUtils(this.userInputData)
  }

  get isGroupSession(): boolean {
    return this.createSessionDetailsFormData?.groupOrOneToOne.toUpperCase() === 'GROUP'
  }

  get isCatchUpSession(): boolean {
    return this.createSessionDetailsFormData?.sessionScheduleType.toUpperCase() === 'CATCH_UP'
  }

  get text() {
    return {
      headingText: `Add session details`,
      headingCaptionText: this.createSessionDetailsFormData.headingText,
    }
  }

  generateFacilitatorSelectOptions(selectedValue: string = ''): SelectArgsItem[] {
    const pduItems: SelectArgsItem[] = this.sessionDetails.facilitators.map(member => ({
      text: formatPersonName(member.personName),
      value: JSON.stringify({
        facilitatorForename: member.personName.forename,
        facilitatorSurname: member.personName.surname,
        ...(member.personName.middleNames ? { facilitatorMiddleNames: member.personName.middleNames } : {}),
        facilitatorCode: member.personCode,
        teamName: member.teamName,
        teamCode: member.teamCode,
        teamMemberType: 'REGULAR_FACILITATOR',
      }),
      selected: selectedValue === member.personCode,
    }))

    const items: SelectArgsItem[] = [
      {
        text: '',
        value: '',
      },
    ]

    items.push(...pduItems)
    return items
  }

  generateSessionAttendeesRadioOptions(selectedValue: string[]): RadiosArgsItem[] {
    const hasSelectedValues = selectedValue && selectedValue.length > 0

    return this.sortGroupMembersByExcluded().map(member => ({
      html: `${this.isExcludedMember(member) ? `${ViewUtils.crnHtml(member.crn)}<br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span><p class="govuk-!-margin-bottom-0">You cannot add a restricted participant to the session.</p>` : `${ViewUtils.escape(this.formatAttendeeName(member.name))} (${ViewUtils.crnHtml(member.crn)})`}`,
      value: `${member.referralId} + ${this.isExcludedMember(member) ? member.crn : this.formatAttendeeName(member.name)}`,
      checked: hasSelectedValues ? selectedValue.includes(member.referralId) : false,
      disabled: this.isExcludedMember(member),
    }))
  }

  generateSessionAttendeesCheckboxOptions(selectedValue: string[]): CheckboxesArgsItem[] {
    const hasSelectedValues = selectedValue && selectedValue.length > 0

    return this.sortGroupMembersByExcluded().map(member => ({
      html: `${this.isExcludedMember(member) ? `${ViewUtils.crnHtml(member.crn)}<br/><span class="moj-badge moj-badge--red">RESTRICTED ACCESS</span><p class="govuk-!-margin-bottom-0">You cannot add a restricted participant to the session.</p>` : `${ViewUtils.escape(this.formatAttendeeName(member.name))} (${ViewUtils.crnHtml(member.crn)})`}`,
      value: `${member.referralId} + ${this.isExcludedMember(member) ? member.crn : this.formatAttendeeName(member.name)}`,
      checked: hasSelectedValues ? selectedValue.includes(member.referralId) : false,
      disabled: this.isExcludedMember(member),
    }))
  }

  private formatAttendeeName(name: { forename: string; surname: string }): string {
    return formatPersonNameSurnameForename(name)
  }

  // Keeps excluded/restricted members visible but always last in the list
  private sortGroupMembersByExcluded() {
    return [...this.sessionDetails.groupMembers].sort((a, b) => {
      const excludedOrder = Number(this.isExcludedMember(a)) - Number(this.isExcludedMember(b))
      const isScheduledGroupSession =
        this.createSessionDetailsFormData?.groupOrOneToOne?.toUpperCase() === 'GROUP' &&
        this.createSessionDetailsFormData?.sessionScheduleType?.toUpperCase() === 'SCHEDULED'
      if (excludedOrder !== 0 || this.isExcludedMember(a) || !isScheduledGroupSession) return excludedOrder
      return comparePersonNamesSurnameForename(a.name, b.name)
    })
  }

  private isExcludedMember(member: ScheduleIndividualSessionDetailsResponse['groupMembers'][number]): boolean {
    return member.isExcluded === true
  }

  selectedAttendeeValues(): string[] {
    const whoValueInput = this.userInputData?.['session-details-who']

    if (whoValueInput) {
      // Ensure it's always an array
      const values = Array.isArray(whoValueInput) ? whoValueInput : [whoValueInput]
      return values.map(item => (item.includes('+') ? item.split('+')[0].trim() : item))
    }
    return this.createSessionDetailsFormData?.referralIds ?? []
  }

  generateSelectedFacilitators(): CreateGroupTeamMember[] | [] {
    let parsedMembers: CreateGroupTeamMember[] = []
    if (this.userInputData) {
      const facilitatorKeys = Object.keys(this.userInputData).filter(key =>
        key.startsWith('session-details-facilitator'),
      )
      facilitatorKeys.forEach(key => {
        const value = this.userInputData[key]
        if (value) {
          const parsedValue = JSON.parse(value as string)
          const facilitatorValue = Array.isArray(parsedValue) ? parsedValue : [parsedValue as string]
          parsedMembers.push(...facilitatorValue)
        }
      })
    } else {
      parsedMembers = this.createSessionDetailsFormData?.facilitators ?? []
    }
    if (!parsedMembers) {
      return []
    }
    return parsedMembers
  }

  get generatePlaceholderSessionDate(): string {
    return this.isGroupSession || this.isCatchUpSession
      ? this.createSessionDetailsFormData?.startDate
      : this.createSessionDetailsFormData?.startDate || this.sessionDetails.suggestedDate || ''
  }

  get fields() {
    return {
      sessionDate: {
        value: this.utils.stringValue(this.generatePlaceholderSessionDate, 'session-details-date'),
        errorMessage: PresenterUtils.errorMessage(this.validationError, 'session-details-date'),
      },
      who: {
        errorMessage: PresenterUtils.errorMessage(this.validationError, 'session-details-who'),
      },
      startTime: this.utils.twelveHourTimeValue(
        {
          hour: this.createSessionDetailsFormData.startTime?.hour,
          minutes:
            this.createSessionDetailsFormData.startTime?.minutes === 0
              ? undefined
              : this.createSessionDetailsFormData.startTime?.minutes,
          amOrPm: this.createSessionDetailsFormData.startTime?.amOrPm,
        },
        'session-details-start-time',
        this.validationError,
      ),
      endTime: this.utils.twelveHourTimeValue(
        {
          hour: this.createSessionDetailsFormData.endTime?.hour,
          minutes:
            this.createSessionDetailsFormData.endTime?.minutes === 0
              ? undefined
              : this.createSessionDetailsFormData.endTime?.minutes,
          amOrPm: this.createSessionDetailsFormData.endTime?.amOrPm,
        },
        'session-details-end-time',
        this.validationError,
      ),
    }
  }

  errorMessageForField(field: string): string | null {
    return PresenterUtils.errorMessage(this.validationError, field)
  }
}
