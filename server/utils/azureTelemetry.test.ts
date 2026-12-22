import { initialiseTelemetry, telemetry } from '@ministryofjustice/hmpps-azure-telemetry'
import nock from 'nock'

describe('Azure telemetry compatibility', () => {
  it('exports a recorded span to Azure Monitor', async () => {
    // Statsbeat (the exporter's own usage reporting) runs on a timer that outlives shutdown,
    // so it would fire after this file is torn down and call a real Microsoft endpoint.
    process.env.APPLICATION_INSIGHTS_NO_STATSBEAT = 'true'
    if (!nock.isActive()) nock.activate()
    nock.disableNetConnect()
    const ingestion = nock('https://example.test')
      .post('/v2.1/track', body => JSON.stringify(body).includes('compatibility-test'))
      .reply(200, { itemsReceived: 1, itemsAccepted: 1, errors: [] })

    try {
      const handle = initialiseTelemetry({
        serviceName: 'test',
        connectionString:
          'InstrumentationKey=00000000-0000-0000-0000-000000000001;IngestionEndpoint=https://example.test',
      })
        .setInstrumentations([])
        .startRecording()

      if (!handle) throw new Error('Telemetry did not start')

      await telemetry.withSpan('compatibility-test', async () => {})
      await handle.shutdown()
      expect(ingestion.isDone()).toBe(true)
    } finally {
      nock.cleanAll()
      nock.enableNetConnect()
      nock.restore()
      delete process.env.APPLICATION_INSIGHTS_NO_STATSBEAT
    }
  })
})
