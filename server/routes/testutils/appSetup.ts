import express, { Express } from 'express'
import { NotFound } from 'http-errors'
import type { HTTPError } from 'superagent'

import { randomUUID } from 'crypto'
import { Session, SessionData } from 'express-session'
import errorHandler from '../../errorHandler'
import { HmppsUser } from '../../interfaces/hmppsUser'
import setUpWebSession from '../../middleware/setUpWebSession'
import setUpCurrentUser from '../../middleware/setUpCurrentUser'
import type { Services } from '../../services'
import AccreditedProgrammesManageAndDeliverService from '../../services/accreditedProgrammesManageAndDeliverService'
import nunjucksSetup from '../../utils/nunjucksSetup'
import routes from '../index'

jest.mock('../../services/auditService')

export const user: HmppsUser = {
  name: 'FIRST LAST',
  userId: 'id',
  userUuid: '11111111-1111-1111-1111-111111111111',
  token: 'token',
  username: 'user1',
  displayName: 'First Last',
  authSource: 'nomis',
  staffId: 1234,
  userRoles: [],
}

export const flashProvider = jest.fn()

function appSetup(
  services: Services,
  production: boolean,
  userSupplier: () => HmppsUser,
  sessionData: SessionData,
  populateCurrentUser: boolean,
): Express {
  const app = express()

  app.set('view engine', 'njk')

  app.use((req, res, next) => {
    req.session = sessionData as Session & Partial<SessionData>

    next()
  })

  nunjucksSetup(app)
  app.use(setUpWebSession())
  app.use((req, res, next) => {
    req.user = userSupplier() as Express.User
    req.flash = flashProvider
    res.locals = {
      user: { ...req.user } as HmppsUser,
    }
    next()
  })
  app.use((req, res, next) => {
    req.id = randomUUID()
    next()
  })
  if (populateCurrentUser) app.use(setUpCurrentUser())
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))

  // Test routes for error handler testing
  app.get('/route-that-throws-500', (req, res, next) => {
    next(new Error('Test 500 error'))
  })
  app.get('/route-that-returns-401', (req, res, next) => {
    const error = Object.assign(new Error('Unauthorized'), { status: 401 }) as HTTPError
    next(error)
  })
  app.get('/route-that-returns-403', (req, res, next) => {
    const error = Object.assign(new Error('Forbidden'), { status: 403 }) as HTTPError
    next(error)
  })
  app.get('/route-that-returns-503', (req, res, next) => {
    const error = Object.assign(new Error('Service Unavailable'), { status: 503 }) as HTTPError
    next(error)
  })

  app.use(routes(services))
  app.use((req, res, next) => next(new NotFound()))
  app.use(errorHandler(production))

  return app
}

export function appWithAllRoutes({
  production = false,
  services = {
    accreditedProgrammesManageAndDeliverService: new AccreditedProgrammesManageAndDeliverService(
      null,
    ) as jest.Mocked<AccreditedProgrammesManageAndDeliverService>,
  },
  userSupplier = () => user,
  sessionData = {} as SessionData,
  populateCurrentUser = false,
}: {
  production?: boolean
  services?: Partial<Services>
  userSupplier?: () => HmppsUser
  sessionData?: SessionData
  populateCurrentUser?: boolean
}): Express {
  return appSetup(services as Services, production, userSupplier, sessionData, populateCurrentUser)
}
