import DeleteSessionPresenter from './deleteSessionPresenter'
import { RadiosArgs, WarningTextArgs } from '../../utils/govukFrontendTypes'
import ViewUtils from '../../utils/viewUtils'

export default class DeleteSessionView {
  constructor(private readonly presenter: DeleteSessionPresenter) {}

  get radioArgs(): RadiosArgs {
    return {
      name: 'delete-session',
      fieldset: {
        legend: {
          text: 'Are you sure you want to delete this session?',
          isPageHeading: true,
          classes: 'govuk-fieldset__legend--l',
        },
      },
      hint: {
        text: 'Any attendance record and session notes will also be deleted.',
      },
      items: [
        {
          text: 'Yes, delete session',
          value: 'yes',
        },
        {
          text: 'No, return to session details',
          value: 'no',
        },
      ],
      errorMessage: ViewUtils.govukErrorMessage(this.presenter.fields.delete.errorMessage),
    }
  }

  get attendanceWarning(): WarningTextArgs | null {
    if (!this.presenter.showAttendanceWarning) return null

    return {
      text: 'This session has an attendance record or notes. If you delete it, this information cannot be recovered.',
      iconFallbackText: 'Warning',
    }
  }

  get renderArgs(): [string, Record<string, unknown>] {
    return [
      'editSession/deleteSession/deleteSession',
      {
        presenter: this.presenter,
        pageTitle: this.presenter.pageTitle,
        backLinkArgs: this.presenter.backLinkArgs,
        radioArgs: this.radioArgs,
        attendanceWarning: this.attendanceWarning,
        text: this.presenter.text,
        errorSummary: ViewUtils.govukErrorSummaryArgs(this.presenter.errorSummary),
      },
    ]
  }
}
