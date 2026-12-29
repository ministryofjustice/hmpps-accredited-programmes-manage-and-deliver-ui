import express from 'express'
import session from 'express-session'
import nock from 'nock'
import passport from 'passport'
import request from 'supertest'
import config from '../config'
import setupAuthentication, { buildSignOutRedirectUri, validatePath } from './setUpAuthentication'

describe('setUpAuthentication helpers', () => {
  describe('check return path is safe', () => {
    it('keeps normal in-app page paths', () => {
      expect(validatePath('/referral/123')).toBe('/referral/123')
      expect(validatePath('/group/1?tab=details')).toBe('/group/1?tab=details')
    })

    describe('authentication with token verification enabled', () => {
      const originalEnabled = config.apis.tokenVerification.enabled

      beforeAll(() => {
        config.apis.tokenVerification.enabled = true
        if (!nock.isActive()) nock.activate()
        nock.disableNetConnect()
        nock.enableNetConnect('127.0.0.1')
      })

      afterEach(() => {
        nock.cleanAll()
      })

      afterAll(() => {
        config.apis.tokenVerification.enabled = originalEnabled
        nock.enableNetConnect()
        nock.restore()
      })

      function authenticatedApp() {
        const app = express()
        app.use(session({ secret: 'test-session-secret', resave: false, saveUninitialized: false }))
        app.use(passport.initialize())
        app.get('/test-login', (req, res, next) => {
          req.login({ username: 'test-user', token: 'test-token', authSource: 'delius' }, error => {
            if (error) return next(error)
            return res.sendStatus(204)
          })
        })
        app.use(setupAuthentication())
        app.get('/protected', (req, res) => res.json({ username: res.locals.user.username }))
        return request.agent(app)
      }

      it('lets an authenticated user through when the verification API returns an active token', async () => {
        const verification = nock(config.apis.tokenVerification.url, {
          reqheaders: { authorization: 'Bearer test-token' },
        })
          .post('/token/verify')
          .reply(200, { active: true })
        const agent = authenticatedApp()

        await agent.get('/test-login').expect(204)
        await agent.get('/protected').expect(200, { username: 'test-user' })
        expect(verification.isDone()).toBe(true)
      })

      it('redirects an authenticated user to sign-in when the token is inactive', async () => {
        const verification = nock(config.apis.tokenVerification.url).post('/token/verify').reply(200, { active: false })
        const agent = authenticatedApp()

        await agent.get('/test-login').expect(204)
        await agent.get('/protected').expect(302).expect('Location', '/sign-in')
        expect(verification.isDone()).toBe(true)
      })

      it('rejects verification redirects without sending the token to the redirect target', async () => {
        const getTarget = nock('http://other.example').get('/collect').reply(200, { active: true })
        const postTarget = nock('http://other.example').post('/collect').reply(200, { active: true })
        const verification = nock(config.apis.tokenVerification.url)
          .post('/token/verify')
          .reply(305, '', { location: 'http://other.example/collect' })
        const agent = authenticatedApp()

        await agent.get('/test-login').expect(204)
        await agent.get('/protected').expect(302).expect('Location', '/sign-in')
        expect(verification.isDone()).toBe(true)
        expect(getTarget.isDone()).toBe(false)
        expect(postTarget.isDone()).toBe(false)
      })
    })

    it('blocks full website links and protocol-style links', () => {
      expect(validatePath('//evil.com/path')).toBe('')
      expect(validatePath('https://example.com/path')).toBe('')
    })

    it('blocks paths that do not start with a slash', () => {
      expect(validatePath('referral/123')).toBe('')
    })
  })

  describe('build sign-out return URL', () => {
    const ingressUrl = 'http://localhost:3000'

    it('adds a safe return page to the app URL', () => {
      expect(buildSignOutRedirectUri(ingressUrl, '/referral/123?tab=notes')).toBe(
        'http://localhost:3000?returnTo=%2Freferral%2F123%3Ftab%3Dnotes',
      )
    })

    it('uses the app home URL when return page is unsafe', () => {
      expect(buildSignOutRedirectUri(ingressUrl, '//evil.com')).toBe('http://localhost:3000')
      expect(buildSignOutRedirectUri(ingressUrl, 'https://example.com/path')).toBe('http://localhost:3000')
      expect(buildSignOutRedirectUri(ingressUrl, 'group/1')).toBe('http://localhost:3000')
    })
  })
})
