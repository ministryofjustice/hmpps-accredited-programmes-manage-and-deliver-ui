import { Request, Response } from 'express'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import { FormValidationError } from '../utils/formValidationError'
import GroupAllocationsFilter from './allocations/groupAllocationsFilter'
import GroupAllocationsPresenter, { GroupAllocationsPageSection } from './allocations/groupAllocationsPresenter'
import GroupAllocationsView from './allocations/groupAllocationsView'
import GroupForm from './groupForm'
import SchedulePresenter from './schedule/schedulePresenter'
import ScheduleView from './schedule/scheduleView'
import { PrimaryNavigationTab } from '../shared/routes/layoutPresenter'
import BaseController from '../shared/baseController'
import sendAuditEvent from '../services/auditService'
import RetainedFilters from '../shared/filters/retainedFilters'

const groupMemberSort = ['personSurname,asc', 'personForename,asc', 'referralId,asc']

export default class GroupOverviewController extends BaseController {
  protected readonly primaryNavigationTab = PrimaryNavigationTab.Groups

  private readonly waitlistRetainedFilters = new RetainedFilters('waitlist')

  constructor(
    private readonly accreditedProgrammesManageAndDeliverService: AccreditedProgrammesManageAndDeliverService,
  ) {
    super()
  }

  async showGroupOverviewAllocated(req: Request, res: Response): Promise<void> {
    const { message } = req.query
    const { username } = req.user
    const { groupId } = req.params as Record<string, string>
    let formError: FormValidationError | null = null
    req.session.groupManagementData = null
    const pageNumber = req.query.page

    if (pageNumber === undefined) {
      req.session.filterParams = req.originalUrl.includes('?') ? req.originalUrl.split('?').pop() : undefined
    }

    const filter = GroupAllocationsFilter.fromRequest(req)
    await sendAuditEvent('SEARCH_GROUP_ALLOCATED', username, undefined, 'NOT_APPLICABLE', {
      groupId,
      filter: filter.params,
    })

    const groupOverview = await this.accreditedProgrammesManageAndDeliverService.getGroupAllocatedMembers(
      username,
      groupId,
      {
        page: pageNumber ? Number(pageNumber) - 1 : 0,
        size: 20,
        sort: groupMemberSort,
      },
      filter.params,
    )

    if (req.method === 'POST') {
      const data = await new GroupForm(req).removeFromGroupData()
      if (data.error) {
        res.status(400)
        formError = data.error
      } else {
        req.session.groupManagementData = {
          groupCode: groupOverview.group.code,
        }
        return res.redirect(`/remove-from-group/${groupId}/${data.paramsForUpdate.removeFromGroup}`)
      }
    }

    const successMessage = message ? String(message) : null

    const presenter = new GroupAllocationsPresenter(
      GroupAllocationsPageSection.Allocated,
      groupOverview,
      groupId,
      filter,
      req.session.groupManagementData?.personName ?? '',
      formError,
      successMessage,
      req.session.filterParams,
    )
    const view = new GroupAllocationsView(presenter)
    req.session.groupManagementData = null
    req.session.originPage = req.originalUrl
    return this.renderPage(res, view)
  }

  async showGroupOverviewWaitlist(req: Request, res: Response): Promise<void> {
    const clearPath = this.waitlistRetainedFilters.clearRedirectPath(req)
    if (clearPath) {
      return res.redirect(clearPath)
    }
    const restoredUrl = this.waitlistRetainedFilters.restoreRedirectUrl(req)
    if (restoredUrl) {
      return res.redirect(restoredUrl)
    }
    this.waitlistRetainedFilters.persist(req)

    const { username } = req.user
    const { groupId } = req.params as Record<string, string>
    let formError: FormValidationError | null = null
    req.session.groupManagementData = null
    const pageNumber = req.query.page

    if (pageNumber === undefined) {
      req.session.filterParams = req.originalUrl.includes('?') ? req.originalUrl.split('?').pop() : undefined
    }

    const filter = GroupAllocationsFilter.fromRequest(req)
    await sendAuditEvent('SEARCH_GROUP_WAITLIST', username, undefined, 'NOT_APPLICABLE', {
      groupId,
      filter: filter.params,
    })

    const groupOverview = await this.accreditedProgrammesManageAndDeliverService.getGroupWaitlistMembers(
      username,
      groupId,
      {
        page: pageNumber ? Number(pageNumber) - 1 : 0,
        size: 20,
        sort: groupMemberSort,
      },
      filter.params,
    )

    if (req.method === 'POST') {
      const data = await new GroupForm(req).addToGroupData()

      if (data.error) {
        res.status(400)
        formError = data.error
      } else {
        req.session.groupManagementData = {
          groupCode: groupOverview.group.code,
        }
        return res.redirect(`/add-to-group/${groupId}/${data.paramsForUpdate.addToGroup}`)
      }
    }

    const presenter = new GroupAllocationsPresenter(
      GroupAllocationsPageSection.Waitlist,
      groupOverview,
      groupId,
      filter,
      '',
      formError,
      null,
      req.session.filterParams,
    )
    const view = new GroupAllocationsView(presenter)
    req.session.originPage = req.originalUrl

    return this.renderPage(res, view)
  }

  async showGroupOverviewSchedule(req: Request, res: Response): Promise<void> {
    const { username } = req.user
    const { groupId } = req.params as Record<string, string>
    const { message } = req.query

    const groupScheduleOverview = await this.accreditedProgrammesManageAndDeliverService.getGroupScheduleOverview(
      username,
      groupId,
    )
    const successMessage = message ? String(message) : null
    const presenter = new SchedulePresenter(groupId, groupScheduleOverview, successMessage)
    const view = new ScheduleView(presenter)
    req.session.originPage = req.originalUrl

    return this.renderPage(res, view)
  }
}
