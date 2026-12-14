import { CohortEnum, ReferralDetails } from '@manage-and-deliver-api'
import { Factory } from 'fishery'
import { now } from 'moment'

class ReferralDetailsFactory extends Factory<ReferralDetails> {}

export default ReferralDetailsFactory.define(({ sequence }) => ({
  id: sequence.toString(),
  crn: 'X933590',
  personName: { forename: 'Alex', surname: 'River' },
  interventionName: 'Building Choices',
  createdAt: now().toString(),
  dateOfBirth: '15 March 1985',
  probationPractitionerName: 'Prob Officer',
  probationPractitionerEmail: 'prob.officer@example.com',
  cohort: 'SEXUAL_OFFENCE' as CohortEnum,
  isLAO: false,
  hasLdc: false,
  hasLdcDisplayText: 'Does not need an LDC-adapted programme',
  hasLdcSuccessMessageText: 'does not need an LDC-adapted programme.',
  currentStatusDescription: 'Awaiting assessment',
  currentlyAllocatedGroupId: null as string | null,
  currentlyAllocatedGroupCode: null as string | null,
  pdu: 'London',
  reportingTeam: 'team A',
  _personName: 'Alex River',
}))
