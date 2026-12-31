import { ScheduleSessionRequest } from '@manage-and-deliver-api'
import { Request, Response } from 'express'
import AccreditedProgrammesManageAndDeliverService from '../services/accreditedProgrammesManageAndDeliverService'
import sendAuditEvent from '../services/auditService'
import { FormValidationError } from '../utils/formValidationError'
import { comparePersonNamesSurnameForename, formatPersonNameSurnameForename } from '../utils/utils'

import SessionScheduleAttendancePresenter from './sessionAttendance/sessionScheduleAttendancePresenter'
import SessionScheduleAttendanceView from './sessionAttendance/sessionScheduleAttendanceView'
import SessionScheduleCyaPresenter from './sessionCya/SessionScheduleCyaPresenter'
import SessionScheduleCyaView from './sessionCya/sessionScheduleCyaView'
import AddSessionDetailsPresenter from './sessionDetails/addSessionDetailsPresenter'
import AddSessionDetailsView from './sessionDetails/addSessionDetailsView'
import CreateSessionScheduleForm from './sessionScheduleForm'
import SessionScheduleWhichPresenter from './sessionWhich/sessionScheduleWhichPresenter'
import SessionScheduleWhichView from './sessionWhich/sessionScheduleWhichView'
import { PrimaryNavigationTab } from '../shared/routes/layoutPresenter'
import BaseController from '../shared/baseController'
import hasSessionTypeChoice from './hasSessionTypeChoice'

export default class SessionScheduleController extends BaseController {
  protected readonly primaryNavigationTab = PrimaryNavigationTab.Groups

  constructor(
    private readonly accreditedProgrammesManageAndDeliverService: AccreditedProgrammesManageAndDeliverService,
  ) {
    super()
  }

  async showSessionSchedule(req: Request, res: Response): Promise<void> {
    const { groupId, moduleId } = req.params as Record<string, string>
    const { username } = req.user
    const { sessionScheduleData } = req.session
    let formError: FormValidationError | null = null
    let selectedSessionScheduleType: string | undefined

    if (req.method === 'GET') {
      await sendAuditEvent('VIEW_SCHEDULE_SESSION_TYPE', username, groupId, 'SEARCH_TERM')
    }
    const scheduleSessionTypeResponse = await this.accreditedProgrammesManageAndDeliverService.getSessionTemplates(
      username,
      groupId,
      moduleId,
    )

    if (req.method === 'POST') {
      const selectedSession = req.body['session-template']
      const [selectedSessionTemplateId, selectedSessionTemplateType] =
        typeof selectedSession === 'string' ? selectedSession.split('+') : []
      const selectedTemplate = scheduleSessionTypeResponse.sessionTemplates.find(
        template =>
          template.id === selectedSessionTemplateId && template.sessionScheduleType === selectedSessionTemplateType,
      )
      if (selectedTemplate && !hasSessionTypeChoice(selectedTemplate)) {
        selectedSessionScheduleType = selectedTemplate.sessionScheduleType
      } else {
        selectedSessionScheduleType = selectedSessionTemplateId
          ? req.body[`session-schedule-type-${selectedSessionTemplateId}`]
          : undefined
      }

      if (typeof selectedSession !== 'string' || !selectedSession) {
        res.status(400)
        formError = {
          errors: [
            {
              formFields: ['session-template'],
              errorSummaryLinkedField: 'session-template',
              message: 'Select a session',
            },
          ],
        }
      } else if (
        typeof selectedSessionScheduleType !== 'string' ||
        (selectedSessionScheduleType !== 'SCHEDULED' && selectedSessionScheduleType !== 'CATCH_UP')
      ) {
        res.status(400)
        const hasScheduledOption = scheduleSessionTypeResponse.sessionTemplates.some(
          template => template.id === selectedSessionTemplateId && template.sessionScheduleType === 'SCHEDULED',
        )
        formError = {
          errors: [
            {
              formFields: ['session-schedule-type'],
              errorSummaryLinkedField: `session-schedule-type-${hasScheduledOption ? 'main' : 'catch-up'}-${selectedSessionTemplateId}`,
              message: 'Select a session type',
            },
          ],
        }
      } else {
        const [, , sessionName, groupOrOneToOne] = selectedSession.split('+')
        req.session.sessionScheduleData = {
          ...sessionScheduleData,
          sessionTemplateId: selectedSessionTemplateId,
          headingText: scheduleSessionTypeResponse.pageHeading,
          sessionScheduleType: selectedSessionScheduleType,
          sessionName,
          selectedSession,
          groupOrOneToOne,
        }
        return res.redirect(`/${groupId}/${moduleId}/schedule-session-details`)
      }
    }
    const presenter = new SessionScheduleWhichPresenter(
      groupId,
      scheduleSessionTypeResponse,
      formError,
      req.method === 'POST' ? req.body['session-template'] : req.session.sessionScheduleData?.selectedSession,
      req.method === 'POST' ? selectedSessionScheduleType : req.session.sessionScheduleData?.sessionScheduleType,
    )
    const view = new SessionScheduleWhichView(presenter)
    return this.renderPage(res, view)
  }

  async scheduleGroupSessionDetails(req: Request, res: Response): Promise<void> {
    const { username } = req.user
    const { groupId, moduleId } = req.params as Record<string, string>
    const { sessionScheduleData } = req.session
    let formError: FormValidationError | null = null
    let userInputData = null

    if (req.method === 'POST') {
      const data = await new CreateSessionScheduleForm(req).sessionDetailsData()
      if (data.error) {
        res.status(400)
        formError = data.error
        userInputData = req.body
      } else {
        const whoValue = req.body['session-details-who']
        const selectedAttendees: string[] = Array.isArray(whoValue) ? whoValue : [whoValue]
        const isGroupSession = sessionScheduleData.groupOrOneToOne?.toUpperCase() === 'GROUP'
        let referralName: string | undefined
        let referralNames: string[] | undefined
        if (isGroupSession) {
          const details = await this.accreditedProgrammesManageAndDeliverService.getIndividualSessionDetails(
            username,
            groupId,
            moduleId,
          )
          referralNames = data.paramsForUpdate.referralIds
            .map(referralId => {
              const attendee = details.groupMembers.find(member => member.referralId === referralId)
              if (!attendee || attendee.isExcluded) {
                throw new Error('Selected attendee is no longer available for this session')
              }
              return attendee.name
            })
            .sort(comparePersonNamesSurnameForename)
            .map(formatPersonNameSurnameForename)
        } else {
          const separator = selectedAttendees[0].indexOf('+')
          if (separator < 0) throw new Error('Selected attendee is missing a name separator')
          referralName = selectedAttendees[0].slice(separator + 1).trim()
        }

        req.session.sessionScheduleData = {
          ...sessionScheduleData,
          referralIds: data.paramsForUpdate.referralIds,
          facilitators: data.paramsForUpdate.facilitators,
          startDate: data.paramsForUpdate.startDate,
          startTime: data.paramsForUpdate.startTime,
          endTime: data.paramsForUpdate.endTime,
          referralName,
          referralNames,
          referralNamesSorted: isGroupSession,
        }
        return res.redirect(`/${groupId}/${moduleId}/session-review-details`)
      }
    }

    await sendAuditEvent('VIEW_SCHEDULE_SESSION_DETAILS', username, groupId, 'SEARCH_TERM')
    const sessionDetails = await this.accreditedProgrammesManageAndDeliverService.getIndividualSessionDetails(
      username,
      groupId,
      moduleId,
    )
    const backLink = `/${groupId}/${moduleId}/schedule-session-type`
    const presenter = new AddSessionDetailsPresenter(
      sessionDetails,
      backLink,
      formError,
      sessionScheduleData,
      userInputData,
    )
    const view = new AddSessionDetailsView(presenter)
    return this.renderPage(res, view)
  }

  async scheduleGroupSessionCya(req: Request, res: Response): Promise<void> {
    const { username } = req.user
    const { groupId, moduleId } = req.params as Record<string, string>
    const { sessionScheduleData } = req.session

    if (req.method === 'POST') {
      const {
        sessionName,
        referralName,
        referralNames,
        referralNamesSorted,
        selectedSession,
        headingText,
        groupOrOneToOne,
        ...sessionDataForApi
      } = sessionScheduleData
      sessionDataForApi.startDate = (() => {
        const [day, month, year] = sessionScheduleData.startDate.split('/')
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
      })()
      await sendAuditEvent('CREATE_SCHEDULE_SESSION', username, groupId, 'GROUP', {
        details: sessionDataForApi,
      })
      const response = await this.accreditedProgrammesManageAndDeliverService.createSessionSchedule(
        username,
        groupId,
        sessionDataForApi as ScheduleSessionRequest,
      )

      const successMessage = response || 'Session has been added.'

      req.session.sessionScheduleData = {}
      return res.redirect(
        `/group/${groupId}/sessions-and-attendance?successMessage=${encodeURIComponent(successMessage)}`,
      )
    }

    const presenter = new SessionScheduleCyaPresenter(`/${groupId}/${moduleId}`, sessionScheduleData)
    const view = new SessionScheduleCyaView(presenter)
    return this.renderPage(res, view)
  }

  async showSessionAttendance(req: Request, res: Response): Promise<void> {
    const { username } = req.user
    const { groupId } = req.params as Record<string, string>
    const { successMessage } = req.query as {
      successMessage?: string
    }

    // Clear session data before starting journeys
    req.session.sessionScheduleData = {}
    await sendAuditEvent('VIEW_SESSIONS_AND_ATTENDANCE', username, groupId, 'SEARCH_TERM')

    const sessionAttendanceData = await this.accreditedProgrammesManageAndDeliverService.getGroupSessionsAndAttendance(
      username,
      groupId,
    )

    const presenter = new SessionScheduleAttendancePresenter(groupId, sessionAttendanceData, successMessage)
    const view = new SessionScheduleAttendanceView(presenter)
    return this.renderPage(res, view)
  }
}
