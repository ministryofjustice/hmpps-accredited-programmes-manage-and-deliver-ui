import express from 'express'

import createError from 'http-errors'

import {
  CreateDeliveryLocationPreferences,
  CreateGroupRequest,
  DeliveryLocationPreferencesFormData,
  EditSessionFacilitatorsRequest,
  RescheduleSessionRequest,
  ScheduleSessionRequest,
  SessionNotes,
  SessionAttendance,
  CreateGroupSessionSlot,
} from '@manage-and-deliver-api'
import { setupExpressErrorHandler } from '@sentry/node'
import { telemetryMiddleware } from '@ministryofjustice/hmpps-azure-telemetry'
import errorHandler from './errorHandler'
import authorisationMiddleware from './middleware/authorisationMiddleware'
import nunjucksSetup from './utils/nunjucksSetup'

import setUpAuthentication from './middleware/setUpAuthentication'
import setUpCsrf from './middleware/setUpCsrf'
import setUpCurrentUser from './middleware/setUpCurrentUser'
import setUpFrontendComponents from './middleware/setUpFrontendComponents'
import setUpHealthChecks from './middleware/setUpHealthChecks'
import setUpWebRequestParsing from './middleware/setupRequestParsing'
import setUpStaticResources from './middleware/setUpStaticResources'
import setUpWebSecurity from './middleware/setUpWebSecurity'
import setUpWebSession from './middleware/setUpWebSession'
import setUpUserLocation from './middleware/setUpUserLocation'

import config from './config'
import './sentry'
import sentryMiddleware from './middleware/sentryMiddleware'
import routes from './routes'
import type { Services } from './services'
import type { RetainedFilterPage, RetainedFilterState } from './shared/filters/retainedFilters'

declare module 'express-session' {
  export interface SessionData {
    originPage: string
    referralOriginPages?: Record<string, string>
    userRegion?: {
      regionCode: string
      regionDescription: string
    }
    locationPreferenceFormData?: {
      updatePreferredLocationData?: CreateDeliveryLocationPreferences
      preferredLocationReferenceData?: DeliveryLocationPreferencesFormData
      hasUpdatedAdditionalLocationData?: boolean
    }
    groupManagementData?: {
      groupCode?: string
      personName?: string
      removeFromGroup?: boolean
      addToGroupOnProgramme?: boolean
    }
    createGroupFormData?: Partial<CreateGroupRequest> & {
      previousDate?: string
      previousSessions?: CreateGroupSessionSlot[]
    }
    sessionScheduleData?: Partial<ScheduleSessionRequest> & {
      headingText?: string
      sessionName?: string
      referralName?: string
      referralNames?: string[]
      referralNamesSorted?: boolean
      selectedSession?: string
      groupOrOneToOne?: string
    }
    editSessionDateAndTime?: Partial<RescheduleSessionRequest>
    sessionFacilitators?: Partial<EditSessionFacilitatorsRequest[]>
    editSessionAttendance?: Partial<SessionAttendance> & {
      referralIds?: string[]
      source?: 'edit-session' | 'session-notes'
      sessionId?: string
    }
    sessionNotesCache?: {
      sessionId: string
      referralId: string
      data: SessionNotes
    }
    // Retained list-page filter selections, kept for the rest of the working day and keyed by page
    // so each list (caselist, groups, waitlist) retains its own selections independently.
    retainedFilters?: Partial<Record<RetainedFilterPage, RetainedFilterState>>
  }
}

export default function createApp(services: Services): express.Application {
  const app = express()

  app.set('json spaces', 2)
  app.set('trust proxy', true)
  app.set('port', process.env.PORT || 3000)

  app.use(sentryMiddleware())
  app.use(setUpHealthChecks(services.applicationInfo))
  app.use(setUpWebSecurity())
  app.use(setUpWebSession())
  app.use(setUpWebRequestParsing())
  app.use(setUpStaticResources())
  nunjucksSetup(app)
  app.use(setUpAuthentication())
  app.use(authorisationMiddleware(config.allowedRoles))
  app.use(setUpCsrf())
  app.use(setUpCurrentUser())
  app.use(setUpFrontendComponents())
  app.use(setUpUserLocation(services))
  // Registered after setUpUserLocation so the region is available. userId and userUuid are added by default.
  app.use(
    telemetryMiddleware.addUserMetadataToTelemetry({
      getAttributes: (req: express.Request, res: express.Response) => ({
        username: res.locals.user?.username || 'Unknown',
        userRegionDescription: req.session?.userRegion?.regionDescription || 'Unknown',
      }),
    }),
  )

  app.use(routes(services))

  if (config.sentry.dsn) setupExpressErrorHandler(app)
  app.use((req, res, next) => next(createError(404, 'Not found')))
  app.use(errorHandler(process.env.NODE_ENV === 'production'))

  return app
}
