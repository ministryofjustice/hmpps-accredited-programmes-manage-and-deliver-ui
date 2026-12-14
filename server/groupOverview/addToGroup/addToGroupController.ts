import { Request, Response } from 'express'
import { ReferralStatusHistory, ReferralWithStatusHistory } from '@manage-and-deliver-api'
import AddToGroupPresenter from './addToGroupPresenter'
import AddToGroupView from './addToGroupView'
import AddToGroupMoreDetailsPresenter from './addToGroupMoreDetailsPresenter'
import AddToGroupMoreDetailsView from './addToGroupMoreDetailsView'
import { FormValidationError } from '../../utils/formValidationError'
import AddToGroupForm from './addToGroupForm'
import AccreditedProgrammesManageAndDeliverService from '../../services/accreditedProgrammesManageAndDeliverService'
import BaseController from '../../shared/baseController'
import { PrimaryNavigationTab } from '../../shared/routes/layoutPresenter'
import logger from '../../../logger'
import sendAuditEvent from '../../services/auditService'
import { formatPersonName } from '../../utils/utils'

export default class AddToGroupController extends BaseController {
  protected readonly primaryNavigationTab = PrimaryNavigationTab.Groups

  private static readonly THIRTEEN_WEEKS_IN_MILLISECONDS = 13 * 7 * 24 * 60 * 60 * 1000

  constructor(
    private readonly accreditedProgrammesManageAndDeliverService: AccreditedProgrammesManageAndDeliverService,
  ) {
    super()
  }

  private hasMovedOnFromOnProgrammeWithinThirteenWeeks(statusHistoryForCrn: ReferralWithStatusHistory[]): boolean {
    const flattenedStatusHistory = statusHistoryForCrn
      .flatMap(referral =>
        referral.statusHistory.map((status, index, history): [ReferralStatusHistory, ReferralStatusHistory | null] => [
          status,
          history[index + 1] ?? null,
        ]),
      )
      .sort((a, b) => new Date(a[0].updatedAt).getTime() - new Date(b[0].updatedAt).getTime())

    const thirteenWeeksAgo = Date.now() - AddToGroupController.THIRTEEN_WEEKS_IN_MILLISECONDS

    return flattenedStatusHistory.some(([status, nextStatus]) => {
      if (status.referralStatusDescriptionName !== 'On programme' || !nextStatus) {
        return false
      }

      const nextStatusDate = new Date(nextStatus.updatedAt).getTime()
      return (
        nextStatus.referralStatusDescriptionName !== 'On programme' &&
        Number.isFinite(nextStatusDate) &&
        nextStatusDate >= thirteenWeeksAgo
      )
    })
  }

  async addToGroup(req: Request, res: Response): Promise<void> {
    let formError: FormValidationError | null = null
    const { groupId, referralId } = req.params as Record<string, string>
    const referralDetails = await this.accreditedProgrammesManageAndDeliverService.getReferralDetails(
      referralId,
      req.user.username,
    )
    const statusHistoryForCrn = await this.accreditedProgrammesManageAndDeliverService.getStatusHistoryByCrn(
      req.user.username,
      referralDetails.crn,
    )
    const hasMovedOnFromOnProgrammeWithinThirteenWeeks =
      this.hasMovedOnFromOnProgrammeWithinThirteenWeeks(statusHistoryForCrn)

    if (req.method === 'POST') {
      const data = await new AddToGroupForm(req).addToGroupData()

      if (data.error) {
        res.status(400)
        formError = data.error
      } else if (data.paramsForUpdate.addToGroup.toLowerCase() === 'yes') {
        if (hasMovedOnFromOnProgrammeWithinThirteenWeeks) {
          req.session.groupManagementData = {
            ...req.session.groupManagementData,
            addToGroupOnProgramme: true,
          }
          return res.redirect(
            `/referral/${referralId}/group/${groupId}/attendance/update-status-on-programme?previouslyOnProgramme=true`,
          )
        }
        req.session.groupManagementData = {
          ...req.session.groupManagementData,
          addToGroupOnProgramme: false,
        }
        return res.redirect(`/${groupId}/${referralId}/scheduled-status-details`)
      } else {
        return res.redirect(req.session.originPage)
      }
    }

    req.session.groupManagementData.personName = formatPersonName(referralDetails.personName)

    const presenter = new AddToGroupPresenter(
      groupId,
      req.session.groupManagementData,
      req.session.originPage,
      formError,
      hasMovedOnFromOnProgrammeWithinThirteenWeeks,
    )
    const view = new AddToGroupView(presenter)
    return this.renderPage(res, view)
  }

  async addToGroupMoreDetails(req: Request, res: Response): Promise<void> {
    let formError: FormValidationError | null = null
    let userInputData = null
    const { groupId, referralId } = req.params as Record<string, string>
    const { username } = req.user

    if (req.method === 'POST') {
      const data = await new AddToGroupForm(req).addToGroupMoreDetailsData()

      if (data.error) {
        res.status(400)
        formError = data.error
        userInputData = req.body
      } else {
        const response = await this.accreditedProgrammesManageAndDeliverService.addToGroup(
          username,
          referralId,
          groupId,
          data.paramsForUpdate.additionalDetails,
        )
        const referralDetails = await this.accreditedProgrammesManageAndDeliverService.getReferralDetails(
          referralId,
          username,
        )
        await sendAuditEvent('EDIT_ASSIGN_REFERRAL_TO_GROUP', username, referralDetails?.crn, 'CRN', {
          referralId,
          groupId,
          ...(data.paramsForUpdate.additionalDetails === undefined
            ? {}
            : { additionalDetails: data.paramsForUpdate.additionalDetails }),
        })

        logger.info(
          {
            event: 'ASSIGN_REFERRAL_TO_GROUP',
            referralId,
            groupId,
            pdu: referralDetails?.pdu,
            user: username,
            userRegion: req.session.userRegion?.regionDescription ?? '',
          },
          'Referral added to group',
        )
        const { message } = response
        return res.redirect(`/group/${groupId}/allocations?message=${encodeURIComponent(message)}`)
      }
    }

    const presenter = new AddToGroupMoreDetailsPresenter(
      groupId,
      req.session.groupManagementData,
      req.session.originPage,
      formError,
      userInputData,
    )
    const view = new AddToGroupMoreDetailsView(presenter)
    return this.renderPage(res, view)
  }
}
