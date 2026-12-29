import path from 'path'
import fs from 'fs'
import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'

const environment = nunjucks.configure(
  [path.join(__dirname, '..'), 'node_modules/govuk-frontend/dist/', 'node_modules/@ministryofjustice/frontend/'],
  { autoescape: true },
)

environment.addFilter('assetMap', (url: string) => url)

describe('layout main content', () => {
  const templates = [
    'partials/layout.njk',
    'referralDetails/referralDetails.njk',
    'attendanceHistory/attendanceHistory.njk',
    'availabilityAndMotivation/addAvailability/addAvailability.njk',
    'updateReferralStatus/updateReferralStatus.njk',
    'createGroup/createGroupCode.njk',
  ]

  it.each(templates)('renders a full-width banner inside the single main landmark in %s', template => {
    const { document } = new JSDOM(
      environment.render(template, {
        primaryNavigationArgs: {},
        radioArgs: () => ({}),
        getCurrentStatusTimelineOptions: () => ({}),
        presenter: {
          getHorizontalSubNavArgs: () => ({ items: [{ text: 'Referral details', href: '/referral-details' }] }),
          getVerticalSubNavArgs: () => ({}),
        },
        serviceUserBannerPresenter: {
          name: 'Test Person',
          crn: 'X123456',
          crnForScreenReader: 'X 1 2 3 4 5 6',
          dateOfBirth: '1 January 1980',
        },
      }),
    ).window

    expect(document.querySelectorAll('main')).toHaveLength(1)
    expect(document.querySelectorAll('#main-content')).toHaveLength(1)
    expect(document.querySelector('.govuk-skip-link')?.getAttribute('href')).toBe('#main-content')
    expect(document.querySelector('#main-content')?.matches('main')).toBe(true)
    expect(document.querySelectorAll('#main-content > .key-details-bar')).toHaveLength(1)
    expect(document.querySelector('.key-details-bar')?.parentElement?.closest('.govuk-width-container')).toBeNull()
    expect(document.querySelector('.key-details-bar__key-details')?.classList.contains('govuk-width-container')).toBe(
      true,
    )
    expect(document.querySelector('.key-details-bar__name')?.textContent).toContain('Test Person')
    expect(document.querySelectorAll('#main-content > .service-user-banner__sub-nav')).toHaveLength(1)
    expect(
      document
        .querySelector('.service-user-banner__sub-nav')
        ?.nextElementSibling?.classList.contains('govuk-width-container'),
    ).toBe(true)
    expect(document.querySelector('.govuk-main-wrapper')?.closest('main')?.getAttribute('id')).toBe('main-content')
    expect(document.querySelectorAll('.govuk-template__header .key-details-bar')).toHaveLength(0)
  })

  it.each([...templates, 'home/home.njk'])('preserves a single main landmark without a banner in %s', template => {
    const { document } = new JSDOM(
      environment.render(template, {
        primaryNavigationArgs: {},
        radioArgs: () => ({}),
        getCurrentStatusTimelineOptions: () => ({}),
        presenter: { getVerticalSubNavArgs: () => ({}) },
      }),
    ).window

    expect(document.querySelectorAll('main')).toHaveLength(1)
    expect(document.querySelectorAll('#main-content')).toHaveLength(1)
    expect(document.querySelectorAll('.govuk-main-wrapper')).toHaveLength(1)
    expect(document.querySelectorAll('.key-details-bar')).toHaveLength(0)
    expect(document.querySelectorAll('.service-user-banner__sub-nav')).toHaveLength(0)
  })

  it('renders the banner and page content without referral sub-navigation', () => {
    const { document } = new JSDOM(
      environment.render('partials/layout.njk', {
        primaryNavigationArgs: {},
        serviceUserBannerPresenter: { name: 'Test Person' },
      }),
    ).window

    expect(document.querySelectorAll('#main-content > .key-details-bar')).toHaveLength(1)
    expect(document.querySelectorAll('#main-content > .govuk-width-container > .govuk-main-wrapper')).toHaveLength(1)
    expect(document.querySelectorAll('.service-user-banner__sub-nav')).toHaveLength(0)
  })

  it('preserves GOV.UK container and main attributes', () => {
    const { document } = new JSDOM(
      environment.render('partials/layout.njk', {
        primaryNavigationArgs: {},
        mainClasses: 'app-container govuk-body',
        mainLang: 'cy',
        mainAttributes: { 'data-main': 'test' },
        containerClasses: 'custom-container',
        containerAttributes: { 'data-container': 'test' },
      }),
    ).window

    expect(document.querySelector('#main-content')?.getAttribute('lang')).toBe('cy')
    expect(document.querySelector('#main-content')?.getAttribute('data-main')).toBe('test')
    expect(
      document.querySelector('#main-content > .govuk-width-container')?.classList.contains('custom-container'),
    ).toBe(true)
    expect(document.querySelector('#main-content > .govuk-width-container')?.getAttribute('data-container')).toBe(
      'test',
    )
    expect(document.querySelector('.govuk-main-wrapper')?.classList.contains('app-container')).toBe(true)
    expect(document.querySelector('.govuk-main-wrapper')?.classList.contains('govuk-body')).toBe(true)
  })
})

describe('layout footer', () => {
  it.each([
    ['DEV', 'https://probation-frontend-components-dev.hmpps.service.justice.gov.uk'],
    ['preprod', 'https://probation-frontend-components-preprod.hmpps.service.justice.gov.uk'],
    ['prod', 'https://probation-frontend-components.hmpps.service.justice.gov.uk'],
  ])('renders the %s PDS footer and its assets', (environmentName, componentApiUrl) => {
    const deploymentValues = fs.readFileSync(
      path.join(__dirname, '../../../helm_deploy', `values-${environmentName.toLowerCase()}.yaml`),
      'utf8',
    )
    expect(deploymentValues).toMatch(
      new RegExp(`^\\s+COMPONENT_API_URL: "${componentApiUrl.replace(/\./g, '\\.')}"\\s*$`, 'm'),
    )

    const footer = `<footer class="probation-common-footer"><a href="${componentApiUrl}/accessibility-statement">Accessibility</a><a href="${componentApiUrl}/cookies-policy">Cookies policy</a><a href="${componentApiUrl}/privacy-policy">Privacy policy</a></footer>`
    const html = environment.render('partials/layout.njk', {
      applicationName: 'Accredited Programmes',
      environmentName,
      pageTitle: 'Test page',
      primaryNavigationArgs: {},
      presenter: {},
      sentry: {},
      cspNonce: 'test-nonce',
      feComponents: {
        header: '<header id="pds-header">PDS header</header>',
        footer,
        cssIncludes: [`${componentApiUrl}/assets/css/footer.css`],
        jsIncludes: [`${componentApiUrl}/assets/js/footer.js`],
      },
    })
    const { document } = new JSDOM(html).window

    expect(html).toContain(footer)
    expect(document.querySelectorAll('footer')).toHaveLength(1)
    expect(Array.from(document.querySelectorAll('footer a'), element => element.getAttribute('href'))).toEqual([
      `${componentApiUrl}/accessibility-statement`,
      `${componentApiUrl}/cookies-policy`,
      `${componentApiUrl}/privacy-policy`,
    ])
    expect(document.querySelectorAll('#pds-header')).toHaveLength(0)
    expect(document.querySelectorAll('.govuk-template__header')).toHaveLength(1)
    expect(
      document.querySelector(`head link[href="${componentApiUrl}/assets/css/footer.css"]`)?.getAttribute('nonce'),
    ).toBe('test-nonce')
    expect(
      document.querySelector(`body script[src="${componentApiUrl}/assets/js/footer.js"]`)?.getAttribute('nonce'),
    ).toBe('test-nonce')
  })

  it('renders without component assets when no components are available', () => {
    const html = environment.render('partials/layout.njk', {
      primaryNavigationArgs: {},
      presenter: {},
      sentry: {},
    })

    const { document } = new JSDOM(html).window
    expect(document.querySelectorAll('head link[rel="stylesheet"]')).toHaveLength(1)
    expect(document.querySelectorAll('footer')).toHaveLength(0)
    expect(document.querySelector('script[type="module"]')?.getAttribute('src')).toBe('/assets/js/index.js')
  })
})
