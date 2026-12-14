import { FormValidationError } from '../../utils/formValidationError'
import PresenterUtils from '../../utils/presenterUtils'

export default class AddToGroupPresenter {
  constructor(
    readonly groupId: string,
    private readonly groupManagementData: {
      groupCode?: string
      personName?: string
    },
    private readonly backLink: string,
    private readonly validationError: FormValidationError | null = null,
    private readonly hasMovedOnFromOnProgrammeWithinThirteenWeeks?: boolean,
  ) {}

  get pageTitle(): string {
    return 'Add person to group'
  }

  get text() {
    return {
      pageHeading: this.groupManagementData.groupCode,
      questionText: `Add ${this.groupManagementData.personName} to this group?`,
      hintText: this.hasMovedOnFromOnProgrammeWithinThirteenWeeks
        ? 'Once you add someone to a group, their referral status will change to On programme in the case list and in NDelius.'
        : 'Once you add someone to a group, their referral status will change to Scheduled in the case list and in NDelius.',
    }
  }

  get backLinkHref() {
    return this.backLink
  }

  get errorSummary() {
    return PresenterUtils.errorSummary(this.validationError)
  }

  get fields() {
    return {
      addToGroup: {
        errorMessage: PresenterUtils.errorMessage(this.validationError, 'add-to-group'),
      },
    }
  }
}
