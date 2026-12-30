import { RescheduleSessionRequest } from '@manage-and-deliver-api'
import { Request, Response } from 'express'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import sendAuditEvent from '../services/auditService'
import BaseController from '../shared/baseController'
import { PrimaryNavigationTab } from '../shared/routes/layoutPresenter'
import DateFormatUtils from '../utils/dateFormatUtils'
import errorMessages from '../utils/errorMessages'
import { FormValidationError } from '../utils/formValidationError'
import { convertToUrlFriendlyKebabCase, getEditSessionRouteTitle } from '../utils/utils'
import EditSessionDateAndTimeFormForm from './dateAndTime/editSessionDateAndTimeForm'
import EditSessionDateAndTimePresenter from './dateAndTime/editSessionDateAndTimePresenter'
import EditSessionDateAndTimeView from './dateAndTime/editSessionDateAndTimeView'
import OtherSessionsPresenter from './dateAndTime/otherSessionsPresenter'
import OtherSessionsView from './dateAndTime/otherSessionsView'
import RescheduleOtherSessionsForm from './dateAndTime/rescheduleOtherSessionsForm'
import DeleteSessionPresenter from './deleteSession/deleteSessionPresenter'
import DeleteSessionView from './deleteSession/deleteSessionView'
import EditSessionAttendeesPresenter from './editSessionAttendees/editSessionAttendeesPresenter'
import EditSessionAttendeesView from './editSessionAttendees/editSessionAttendeesView'
import EditSessionForm from './editSessionForm'
import EditSessionPresenter, { canDeleteSession, hasRecordedAttendance } from './editSessionPresenter'
import EditSessionView from './editSessionView'
import EditSessionFacilitatorsForm from './facilitators/editSessionFacilitatorsForm'
import EditSessionFacilitatorsPresenter from './facilitators/editSessionFacilitatorsPresenter'
import EditSessionFacilitatorsView from './facilitators/editSessionFacilitatorsView'

const contactAdminRole = 'ACCREDITED_PROGRAMMES_MANAGE_AND_DELIVER_CONTACT_ADMIN'

export default class EditSessionController extends BaseController {
  protected readonly primaryNavigationTab = PrimaryNavigationTab.Groups

  constructor(
    private readonly accreditedProgrammesManageAndDeliverService: AccreditedProgrammesManageAndDeliverService,
  ) {
    super()
  }

  /**
   * Convert a date string to YYYY-MM-DD (date-only format).
   * Accepts ISO with or without time, or UK format (DD/MM/YYYY).
   */
  private static toDateOnlyString(dateStr: string): string | null {
    return DateFormatUtils.toDateOnlyISO(dateStr)
  }

  private static hasSessionDateAndTimeChanged(
    sessionDetails: {
      sessionDate: string
      sessionStartTime: { hour: number; minutes: number; amOrPm: 'AM' | 'PM' }
      sessionEndTime: { hour: number; minutes: number; amOrPm: 'AM' | 'PM' }
    },
    submitted: {
      sessionStartDate: string // DD/MM/YYYY
      sessionStartTime: { hour: number; minutes: number; amOrPm: 'AM' | 'PM' }
      sessionEndTime: { hour: number; minutes: number; amOrPm: 'AM' | 'PM' }
    },
  ): boolean {
    const sessionDateForComparison = EditSessionController.toDateOnlyString(sessionDetails.sessionDate)
    const submittedDateForComparison = EditSessionController.toDateOnlyString(submitted.sessionStartDate)
    if (sessionDateForComparison !== submittedDateForComparison) return true

    const origStart = sessionDetails.sessionStartTime
    const subStart = submitted.sessionStartTime
    if (
      origStart.hour !== subStart.hour ||
      origStart.minutes !== subStart.minutes ||
      origStart.amOrPm !== subStart.amOrPm
    )
      return true

    const origEnd = sessionDetails.sessionEndTime
    const subEnd = submitted.sessionEndTime
    if (origEnd.hour !== subEnd.hour || origEnd.minutes !== subEnd.minutes || origEnd.amOrPm !== subEnd.amOrPm)
      return true

    return false
  }

  private isGroupSessionInPast(sessionDetails?: { unformattedEndDate?: string }): boolean {
    return DateFormatUtils.isDateTimeInPast(sessionDetails?.unformattedEndDate)
  }

  // Attendance/notes recording should be allowed once the session has started.
  private async hasSessionStarted(username: string, sessionId: string): Promise<boolean> {
    const { sessionDate, sessionStartTime } =
      await this.accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime(username, sessionId)
    return DateFormatUtils.isSessionInPast(
      sessionDate,
      sessionStartTime.hour,
      sessionStartTime.minutes,
      sessionStartTime.amOrPm,
    )
  }

  async editSession(req: Request, res: Response): Promise<void> {
    const { groupId, sessionId } = req.params as Record<string, string>
    const { username } = req.user
    const { message, isAttendanceHistory, referralId, editSessionMessage } = req.query
    let formError: FormValidationError | null = null

    req.session.editSessionDateAndTime = {}

    if (req.method === 'GET') {
      await sendAuditEvent('VIEW_EDIT_SESSION', username, sessionId, 'SEARCH_TERM', { details: { groupId } })
    }

    const sessionDetails = await this.accreditedProgrammesManageAndDeliverService.getGroupSessionDetails(
      username,
      groupId,
      sessionId,
    )
    const groupDetails =
      sessionDetails.sessionType.toLowerCase() === 'group'
        ? await this.accreditedProgrammesManageAndDeliverService.getGroupDetailsById(username, groupId)
        : null

    const successMessage = message ? String(message) : null
    const editSessionSuccessMessage = editSessionMessage ? String(editSessionMessage) : null
    const isAttendanceHistoryFlag = isAttendanceHistory === 'true'
    const attendanceHistoryReferralId = referralId ? String(referralId) : null
    const moduleName = convertToUrlFriendlyKebabCase(
      getEditSessionRouteTitle(sessionDetails.pageTitle, sessionDetails.sessionType),
    )
    const attendanceSlug =
      sessionDetails.isCatchup && !moduleName.endsWith('-catch-up') ? `${moduleName}-catch-up` : moduleName
    req.session.originPage = req.path

    const data = await new EditSessionForm(req).attendanceAndSessionNotesData()
    if (req.method === 'POST') {
      if (data.error) {
        res.status(400)
        formError = data.error
      } else if (!(await this.hasSessionStarted(username, sessionId))) {
        res.status(400)
        formError = {
          errors: [
            {
              errorSummaryLinkedField: 'session-details-date',
              formFields: ['session-details-date'],
              message: errorMessages.recordAttendance.attendanceAndSessionNotesFutureError,
            },
          ],
        }
      } else {
        req.session.editSessionAttendance = {
          referralIds: data.paramsForUpdate.referralIds,
          source: 'edit-session',
        }
        return res.redirect(`/${groupId}/${sessionId}/${attendanceSlug}-attendance`)
      }
    }

    const presenter = new EditSessionPresenter(
      groupId,
      sessionDetails,
      sessionId,
      `/${groupId}/${sessionId}/delete-session`,
      successMessage,
      editSessionSuccessMessage,
      isAttendanceHistoryFlag,
      formError,
      attendanceHistoryReferralId,
      (groupDetails?.currentlyAllocatedNumber ?? 0) > 0,
      res.locals.user.userRoles.includes(contactAdminRole),
    )
    const view = new EditSessionView(presenter)

    return this.renderPage(res, view)
  }

  async deleteSession(req: Request, res: Response): Promise<void> {
    const { groupId, sessionId } = req.params as Record<string, string>
    const { username } = req.user

    const groupSessionDetails = await this.accreditedProgrammesManageAndDeliverService.getGroupSessionDetails(
      username,
      groupId,
      sessionId,
    )
    const isContactAdmin = res.locals.user.userRoles.includes(contactAdminRole)
    if (!canDeleteSession(groupSessionDetails, isContactAdmin)) {
      return res.redirect('/authError')
    }

    let formError: FormValidationError | null = null

    if (req.method === 'POST') {
      const data = await new EditSessionForm(req).deleteData()
      if (data.error) {
        res.status(400)
        formError = data.error
      } else if (data.paramsForUpdate?.delete === 'yes') {
        await sendAuditEvent('REMOVE_SESSION', username, sessionId, 'SEARCH_TERM', { details: { groupId } })
        const response = await this.accreditedProgrammesManageAndDeliverService.deleteSession(username, sessionId)
        return res.redirect(`/group/${groupId}/sessions-and-attendance?editSessionMessage=${response}`)
      } else {
        return res.redirect(req.session.originPage)
      }
    }

    await sendAuditEvent('VIEW_DELETE_SESSION', username, sessionId, 'SEARCH_TERM', { details: { groupId } })

    const sessionDetails = await this.accreditedProgrammesManageAndDeliverService.getSessionDetails(username, sessionId)

    const showAttendanceWarning =
      isContactAdmin &&
      DateFormatUtils.isDateTimeInPast(groupSessionDetails.unformattedEndDate) &&
      hasRecordedAttendance(groupSessionDetails)
    const presenter = new DeleteSessionPresenter(
      groupId,
      req.session.originPage,
      sessionDetails,
      formError,
      showAttendanceWarning,
    )
    const view = new DeleteSessionView(presenter)

    return this.renderPage(res, view)
  }

  async editSessionAttendees(req: Request, res: Response): Promise<void> {
    const { groupId, sessionId } = req.params as Record<string, string>
    const { username } = req.user

    let formError: FormValidationError | null = null

    const sessionAttendees = await this.accreditedProgrammesManageAndDeliverService.getSessionAttendees(
      username,
      sessionId,
    )
    const sessionDetails = await this.accreditedProgrammesManageAndDeliverService.getGroupSessionDetails(
      username,
      groupId,
      sessionId,
    )
    if (
      !sessionDetails?.unformattedEndDate ||
      !Number.isFinite(new Date(sessionDetails.unformattedEndDate).getTime())
    ) {
      throw new Error('Cannot edit session attendees: invalid session end date')
    }
    const isSessionInPast = this.isGroupSessionInPast(sessionDetails)
    const canRemovePastAttendees =
      isSessionInPast &&
      sessionAttendees.sessionType.toUpperCase() === 'GROUP' &&
      res.locals.user.userRoles.includes(contactAdminRole)
    // Restricted attendees are never submitted by the form (their checkbox is disabled), so their
    // existing attendance must be preserved manually rather than relying on what's posted
    const restrictedAttendingReferralIds = sessionAttendees.attendees
      .filter(attendee => attendee.isExcluded === true && attendee.currentlyAttending)
      .map(attendee => attendee.referralId)
    const existingPastAttendingReferralIds =
      isSessionInPast && !canRemovePastAttendees
        ? sessionAttendees.attendees
            .filter(attendee => attendee.currentlyAttending)
            .map(attendee => attendee.referralId)
        : []
    const preservedAttendingReferralIds = Array.from(
      new Set([...restrictedAttendingReferralIds, ...existingPastAttendingReferralIds]),
    )

    if (req.method === 'POST') {
      const data = await new EditSessionForm(req).attendeesData()
      const editableReferralIds = new Set(
        sessionAttendees.attendees
          .filter(attendee => attendee.isExcluded !== true)
          .map(attendee => attendee.referralId),
      )
      const hasInvalidSelection =
        !data.error && data.paramsForUpdate.referralId.some(id => !editableReferralIds.has(id))
      const referralIds = Array.from(
        new Set([
          ...(data.error ? [] : data.paramsForUpdate.referralId.filter(id => editableReferralIds.has(id))),
          ...preservedAttendingReferralIds,
        ]),
      )
      if (hasInvalidSelection || referralIds.length === 0) {
        res.status(400)
        formError = data.error ?? {
          errors: [
            {
              errorSummaryLinkedField: 'edit-session-attendees',
              formFields: ['edit-session-attendees'],
              message: errorMessages.editSession.selectAttendees,
            },
          ],
        }
      } else {
        await sendAuditEvent('EDIT_SESSION_ATTENDEES', username, sessionId, 'SEARCH_TERM', {
          details: { referralId: referralIds, groupId },
        })
        const message = await this.accreditedProgrammesManageAndDeliverService.updateSessionAttendees(
          username,
          sessionId,
          referralIds,
        )
        return res.redirect(`/${groupId}/${sessionId}/edit-session?editSessionMessage=${message}`)
      }
    } else {
      await sendAuditEvent('VIEW_EDIT_SESSION_ATTENDEES', username, sessionId, 'SEARCH_TERM', { details: { groupId } })
    }

    const backUrl = `/${groupId}/${sessionId}/edit-session`
    const presenter = new EditSessionAttendeesPresenter(
      groupId,
      backUrl,
      sessionAttendees,
      formError,
      isSessionInPast,
      canRemovePastAttendees,
    )
    const view = new EditSessionAttendeesView(presenter)

    return this.renderPage(res, view)
  }

  async editSessionDateAndTime(req: Request, res: Response): Promise<void> {
    const { groupId, sessionId } = req.params as Record<string, string>
    const { username } = req.user
    let formError: FormValidationError | null = null
    let userInputData = null

    if (req.method === 'GET') {
      await sendAuditEvent('VIEW_EDIT_SESSION_DATE_AND_TIME', username, sessionId, 'SEARCH_TERM', {
        details: { groupId },
      })
    }
    const sessionDetails = await this.accreditedProgrammesManageAndDeliverService.getSessionEditDateAndTime(
      username,
      sessionId,
    )
    const sessionAttendees = await this.accreditedProgrammesManageAndDeliverService.getSessionAttendees(
      username,
      sessionId,
    )

    if (req.method === 'POST') {
      const data = await new EditSessionDateAndTimeFormForm(req).rescheduleSessionDetailsData()
      if (data.error) {
        res.status(400)
        formError = data.error
        userInputData = req.body
      } else {
        const { sessionStartDate, sessionStartTime, sessionEndTime } = data.paramsForUpdate
        const isSubmittedDateInPast = DateFormatUtils.isDateInPast(sessionStartDate)

        const hasChanged = EditSessionController.hasSessionDateAndTimeChanged(sessionDetails, {
          sessionStartDate,
          sessionStartTime,
          sessionEndTime,
        })

        if (!hasChanged) {
          return res.redirect(`/${groupId}/${sessionId}/edit-session`)
        }
        req.session.editSessionDateAndTime = {
          sessionStartDate: data.paramsForUpdate.sessionStartDate,
          sessionStartTime: data.paramsForUpdate.sessionStartTime,
          sessionEndTime: data.paramsForUpdate.sessionEndTime,
        }

        // GROUP sessions scheduled to a future date go to the reschedule page.
        // Sessions moved to a past date submit directly so users are not asked to reschedule later sessions.
        // Empty groups are allowed to reschedule group sessions freely
        if (
          sessionAttendees.sessionType === 'GROUP' &&
          !sessionAttendees.isCatchup &&
          (sessionDetails.isEmptyGroup || !isSubmittedDateInPast)
        ) {
          return res.redirect(`/${groupId}/${sessionId}/edit-group-days-and-times/reschedule`)
        }

        // For ONE_TO_ONE sessions, submit directly to API
        const [day, month, year] = data.paramsForUpdate.sessionStartDate.split('/')
        const formattedDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`

        const rescheduleRequest: RescheduleSessionRequest = {
          sessionStartDate: formattedDate,
          sessionStartTime: data.paramsForUpdate.sessionStartTime,
          sessionEndTime: data.paramsForUpdate.sessionEndTime,
          rescheduleOtherSessions: false,
        }

        await sendAuditEvent('EDIT_SESSION_DATE_AND_TIME', username, sessionId, 'SEARCH_TERM', {
          details: { rescheduleRequest, groupId },
        })
        const response = await this.accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime(
          username,
          sessionId,
          rescheduleRequest,
        )

        delete req.session.editSessionDateAndTime

        return res.redirect(`/${groupId}/${sessionId}/edit-session?editSessionMessage=${response.message}`)
      }
    }
    const presenter = new EditSessionDateAndTimePresenter(
      groupId,
      sessionDetails,
      sessionAttendees.sessionType,
      req.session.editSessionDateAndTime,
      formError,
      userInputData,
    )
    const view = new EditSessionDateAndTimeView(presenter)

    return this.renderPage(res, view)
  }

  async submitEditSessionDateAndTime(req: Request, res: Response): Promise<void> {
    const { groupId, sessionId } = req.params as Record<string, string>
    const { username } = req.user
    let formError: FormValidationError | null = null

    if (req.method === 'GET') {
      await sendAuditEvent('VIEW_SUBMIT_EDIT_SESSION_DATE_AND_TIME', username, sessionId, 'SEARCH_TERM', {
        details: { groupId },
      })
    }
    const sessionDetails = await this.accreditedProgrammesManageAndDeliverService.getRescheduleSessionDetails(
      username,
      sessionId,
    )

    if (req.method === 'POST') {
      const data = await new RescheduleOtherSessionsForm(req).rescheduleSessionDetailsData()
      if (data.error) {
        res.status(400)
        formError = data.error
      } else {
        const sessionDateAndTime = req.session.editSessionDateAndTime
        const sessionStartDate = sessionDateAndTime?.sessionStartDate
          ? EditSessionController.toDateOnlyString(sessionDateAndTime.sessionStartDate)
          : null

        if (!sessionDateAndTime?.sessionStartTime || !sessionStartDate) {
          return res.redirect(`/${groupId}/${sessionId}/edit-session-date-and-time`)
        }

        await sendAuditEvent('EDIT_SESSION_DATE_AND_TIME', username, sessionDetails.sessionId, 'SEARCH_TERM', {
          details: { groupId },
        })
        const message = await this.accreditedProgrammesManageAndDeliverService.updateSessionDateAndTime(
          username,
          sessionDetails.sessionId,
          {
            sessionStartDate,
            sessionStartTime: sessionDateAndTime.sessionStartTime,
            sessionEndTime: sessionDateAndTime.sessionEndTime,
            rescheduleOtherSessions: data.paramsForUpdate.rescheduleOtherSessions,
          },
        )

        return res.redirect(`/${groupId}/${sessionId}/edit-session?editSessionMessage=${message.message}`)
      }
    }

    const presenter = new OtherSessionsPresenter(groupId, sessionDetails, req.session.editSessionDateAndTime, formError)
    const view = new OtherSessionsView(presenter)

    return this.renderPage(res, view)
  }

  async editSessionFacilitators(req: Request, res: Response): Promise<void> {
    const { groupId, sessionId } = req.params as Record<string, string>
    const { username } = req.user
    let formError: FormValidationError | null = null
    let userInputData = null

    if (req.method === 'GET') {
      await sendAuditEvent('VIEW_EDIT_SESSION_FACILITATORS', username, sessionId, 'SEARCH_TERM', {
        details: { groupId },
      })
    }
    const editSessionFacilitators = await this.accreditedProgrammesManageAndDeliverService.getEditSessionFacilitators(
      username,
      sessionId,
    )

    if (req.method === 'POST') {
      const data = await new EditSessionFacilitatorsForm(req).editSessionFacilitatorsData()
      if (data.error) {
        res.status(400)
        formError = data.error
        userInputData = req.body
      } else {
        req.session.sessionFacilitators = data.paramsForUpdate
        await sendAuditEvent('EDIT_SESSION_FACILITATORS', username, sessionId, 'SEARCH_TERM', {
          details: { sessionFacilitators: req.session.sessionFacilitators, groupId },
        })
        await this.accreditedProgrammesManageAndDeliverService.updateSessionFacilitators(
          username,
          sessionId,
          req.session.sessionFacilitators,
        )
        const message = 'The people responsible for this session have been updated.'
        return res.redirect(`/${groupId}/${sessionId}/edit-session?editSessionMessage=${encodeURIComponent(message)}`)
      }
    }
    const presenter = new EditSessionFacilitatorsPresenter(
      req.session.originPage,
      groupId,
      editSessionFacilitators,
      formError,
      userInputData,
    )
    const view = new EditSessionFacilitatorsView(presenter)

    return this.renderPage(res, view)
  }
}
