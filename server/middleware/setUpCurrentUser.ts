import { jwtDecode } from 'jwt-decode'
import express from 'express'
import type { UUID } from 'crypto'
import { convertToTitleCase } from '../utils/utils'
import logger from '../../logger'

export default function setUpCurrentUser() {
  const router = express.Router()

  router.use((req, res, next) => {
    try {
      const {
        name,
        user_id: userId,
        user_uuid: userUuid,
        authorities: roles = [],
      } = jwtDecode(res.locals.user.token) as {
        name?: string
        user_id?: string
        user_uuid?: UUID
        authorities?: string[]
      }

      res.locals.user = {
        ...res.locals.user,
        userId,
        userUuid,
        name,
        displayName: convertToTitleCase(name),
        userRoles: roles.filter(role => role.startsWith('ROLE_')).map(role => role.substring(5)),
      }

      // Uncomment for local UI testing with NODE_ENV=local; this does not change the token or API permissions. You may also need to 'NODE_ENV=local npm run start:dev' to start the local server.
      // if (process.env.NODE_ENV === 'local') {
      //   res.locals.user.userRoles.push('ACCREDITED_PROGRAMMES_MANAGE_AND_DELIVER_CONTACT_ADMIN')
      // }

      if (res.locals.user.authSource === 'nomis') {
        res.locals.user.staffId = parseInt(userId, 10) || undefined
      }

      next()
    } catch (error) {
      logger.error(error, `Failed to populate user details for: ${res.locals.user && res.locals.user.username}`)
      next(error)
    }
  })

  return router
}
