import type { components } from './imported'

type AlcoholMisuseDetails = components['schemas']['AlcoholMisuseDetails']
type Attitude = components['schemas']['Attitude']
type AttendanceAndSessionNotes = components['schemas']['AttendanceAndSessionNotes']
type SessionAttendee = components['schemas']['SessionAttendee']
type Availability = components['schemas']['Availability']
type CohortEnum = components['schemas']['ReferralDetails']['cohort']
type CreateAvailability = components['schemas']['CreateAvailability']
type DailyAvailabilityModel = components['schemas']['DailyAvailabilityModel']
type DeliveryLocationPreferencesFormData = components['schemas']['DeliveryLocationPreferencesFormData']
type DrugDetails = components['schemas']['DrugDetails']
type EmotionalWellbeing = components['schemas']['EmotionalWellbeing']
type FetchPersonalDetailsRequest = components['schemas']['FetchPersonalDetailsRequest']
type FetchPersonalDetailsResponse = components['schemas']['FetchPersonalDetailsResponse']
type Health = components['schemas']['Health']
type LearningNeeds = components['schemas']['LearningNeeds']
type LifestyleAndAssociates = components['schemas']['LifestyleAndAssociates']
type OffenceAnalysis = components['schemas']['OffenceAnalysis']
type OffenceHistory = components['schemas']['OffenceHistory']
type PersonalDetails = components['schemas']['PersonalDetails']
type PniScore = components['schemas']['PniScore']
type ProgrammeGroupAllocations = components['schemas']['ProgrammeGroupAllocations']
type ReferralCaseListItem = components['schemas']['ReferralCaseListItem']
type ReferralDetails = components['schemas']['ReferralDetails']
type RemoveFromGroupRequest = components['schemas']['RemoveFromGroupRequest']
type RemoveFromGroupResponse = components['schemas']['RemoveFromGroupResponse']
type PageGroupItem = components['schemas']['PageGroupItem']
type GroupItem = components['schemas']['GroupItem']
type Relationships = components['schemas']['Relationships']
type Risks = components['schemas']['Risks']
type RoshAnalysis = components['schemas']['RoshAnalysis']
type ReferralMotivationBackgroundAndNonAssociations =
  components['schemas']['ReferralMotivationBackgroundAndNonAssociations']
type CreateOrUpdateReferralMotivationBackgroundAndNonAssociations =
  components['schemas']['CreateOrUpdateReferralMotivationBackgroundAndNonAssociations']
type SentenceInformation = components['schemas']['SentenceInformation']
type ThinkingAndBehaviour = components['schemas']['ThinkingAndBehaviour']
type UpdateAvailability = components['schemas']['UpdateAvailability']
type CreateDeliveryLocationPreferences = components['schemas']['CreateDeliveryLocationPreferences']
type DeliveryLocationPreferences = components['schemas']['DeliveryLocationPreferences']
type PreferredDeliveryLocation = components['schemas']['PreferredDeliveryLocation']
type ExistingDeliveryLocationPreferences = components['schemas']['ExistingDeliveryLocationPreferences']
type UpdateCohort = components['schemas']['UpdateCohort']
type UpdateLdc = components['schemas']['UpdateLdc']
type ReferralStatusTransitions = components['schemas']['ReferralStatusTransitions']
type RemoveFromGroupReferralStatusTransitions = components['schemas']['RemoveReferralFromGroupStatusTransitions']
type CreateReferralStatusHistory = components['schemas']['CreateReferralStatusHistory']
type ReferralStatus = components['schemas']['ReferralStatus']
type CaseListFilterValues = components['schemas']['CaseListFilterValues']
type ReferralStatusHistory = components['schemas']['ReferralStatusHistory']
type LocationFilterValues = components['schemas']['LocationFilterValues']
type CaseListReferrals = components['schemas']['CaseListReferrals']
type CreateGroupRequest = {
  groupCode: string
  cohort: components['schemas']['ProgrammeGroupCohort']
  sex: components['schemas']['ProgrammeGroupSexEnum']
  earliestStartDate: string
  createGroupSessionSlot: CreateGroupSessionSlot[]
  pduName: string
  pduCode: string
  deliveryLocationName: string
  deliveryLocationCode: string
  teamMembers: CreateGroupTeamMember[]
}
type CreateGroupResponse = components['schemas']['CreateGroupResponse']
type CreateGroupSessionSlot = components['schemas']['CreateGroupSessionSlot']
type Group = components['schemas']['Group']
type ProgrammeGroupCohortEnum = components['schemas']['ProgrammeGroupCohort']
type ProgrammeGroupDate = string
type ProgrammeGroupSexEnum = components['schemas']['ProgrammeGroupSexEnum']
type ProgrammeGroupWhen = CreateGroupSessionSlot[]
type ProgrammeGroupEntity = components['schemas']['ProgrammeGroupEntity']
type AllocateToGroupRequest = components['schemas']['AllocateToGroupRequest']
type AllocateToGroupResponse = components['schemas']['AllocateToGroupResponse']
type GroupsByRegion = components['schemas']['GroupsByRegion']
type PageGroup = components['schemas']['PageGroup']
type CodeDescription = components['schemas']['CodeDescription']
type UserTeamMember = components['schemas']['UserTeamMember']
type CreateGroupTeamMember = {
  facilitator?: string
  facilitatorForename?: string
  facilitatorSurname?: string
  facilitatorCode: string
  teamName: string
  teamCode: string
  teamMemberType: 'TREATMENT_MANAGER' | 'REGULAR_FACILITATOR' | 'COVER_FACILITATOR'
}
type SessionScheduleResponse = components['schemas']['ScheduleSessionTypeResponse']
type ProgrammeGroupModuleSessionsResponse = components['schemas']['ProgrammeGroupModuleSessionsResponse']
type ProgrammeGroupModuleSessionsResponseGroupModule =
  components['schemas']['ProgrammeGroupModuleSessionsResponseGroupModule']
type ProgrammeGroupModuleSessionsResponseGroupSession =
  components['schemas']['ProgrammeGroupModuleSessionsResponse']['ProgrammeGroupModuleSessionsResponseGroupModule']['ProgrammeGroupModuleSessionsResponseGroupSession']
type Participant = components['schemas']['Participant']
type ScheduleSessionTypeResponse = components['schemas']['ScheduleSessionTypeResponse']
type ScheduleIndividualSessionDetailsResponse = components['schemas']['ScheduleIndividualSessionDetailsResponse']
type ScheduleSessionRequest = {
  sessionTemplateId: string
  referralIds: string[]
  facilitators: CreateGroupTeamMember[]
  startDate: string
  startTime: components['schemas']['SessionTime']
  endTime: components['schemas']['SessionTime']
  sessionScheduleType: 'SCHEDULED' | 'CATCH_UP'
}
type SessionScheduleType = components['schemas']['ModuleSessionTemplate']['sessionScheduleType']
type GroupSessionResponse = components['schemas']['GroupSessionResponse']
type EditSessionDetails = components['schemas']['EditSessionDetails']
type EditSessionAttendeesResponse = components['schemas']['EditSessionAttendeesResponse']
type EditSessionAttendee = components['schemas']['EditSessionAttendee']
type RescheduleSessionRequest = components['schemas']['RescheduleSessionRequest']
type RescheduleSessionDetails = components['schemas']['RescheduleSessionDetails']
type EditSessionDateAndTimeResponse = components['schemas']['EditSessionDateAndTimeResponse']
type GroupScheduleOverview = components['schemas']['GroupScheduleOverview']
type GroupScheduleSession = components['schemas']['GroupScheduleSession']
type Session = components['schemas']['Session']
type SessionNotes = components['schemas']['SessionNotes']
type EditSessionFacilitatorsResponse = components['schemas']['EditSessionFacilitatorsResponse']
type EditSessionFacilitatorResponse = components['schemas']['EditSessionFacilitatorsResponse']['facilitators']
type EditSessionFacilitatorsRequest = {
  facilitatorName: string | { forename: string; middleNames?: string; surname: string }
  facilitatorCode: string
  teamName: string
  teamCode: string
}
type RecordSessionAttendance = components['schemas']['RecordSessionAttendance']
type SessionAttendance = components['schemas']['SessionAttendance']
type SessionAttendanceOutcomeCode = SessionAttendee['outcomeCode']
type AttendanceHistoryResponse = components['schemas']['AttendanceHistoryResponse']
type EditGroupCohort = components['schemas']['EditGroupCohort']
type EditGroupSex = components['schemas']['EditGroupSex']
type GroupDetailsResponse = {
  id: string
  code: string
  regionName: string
  startDate?: string | null
  pduName: string
  pduCode: string
  deliveryLocation: string
  deliveryLocationCode: string
  cohort: components['schemas']['ProgrammeGroupCohort']
  sex: components['schemas']['ProgrammeGroupSexEnum']
  daysAndTimes: string[]
  currentlyAllocatedNumber: number
  treatmentManager: CreateGroupTeamMember
  facilitators: CreateGroupTeamMember[]
  coverFacilitators?: CreateGroupTeamMember[] | null
}
type UpdateGroupRequest = {
  groupCode?: string | null
  cohort?: components['schemas']['ProgrammeGroupCohort'] | null
  sex?: components['schemas']['ProgrammeGroupSexEnum'] | null
  earliestStartDate?: string | null
  createGroupSessionSlot?: CreateGroupSessionSlot[] | null
  automaticallyRescheduleOtherSessions?: boolean | null
  pduName?: string | null
  pduCode?: string | null
  deliveryLocationName?: string | null
  deliveryLocationCode?: string | null
  teamMembers?: CreateGroupTeamMember[] | null
}
type UpdateGroupResponse = components['schemas']['UpdateGroupResponse']
type EditGroupDaysAndTimes = components['schemas']['EditGroupDaysAndTimes']
type ReferralWithStatusHistory = components['schemas']['ReferralWithStatusHistory']

export type {
  AlcoholMisuseDetails,
  AllocateToGroupRequest,
  AllocateToGroupResponse,
  AttendanceAndSessionNotes,
  AttendanceHistoryResponse,
  Attitude,
  Availability,
  CaseListFilterValues,
  CaseListReferrals,
  CodeDescription,
  CohortEnum,
  CreateAvailability,
  CreateDeliveryLocationPreferences,
  CreateGroupRequest,
  CreateGroupResponse,
  CreateGroupSessionSlot,
  CreateGroupTeamMember,
  CreateOrUpdateReferralMotivationBackgroundAndNonAssociations,
  CreateReferralStatusHistory,
  DailyAvailabilityModel,
  DeliveryLocationPreferences,
  DeliveryLocationPreferencesFormData,
  DrugDetails,
  EditGroupDaysAndTimes,
  EditSessionAttendee,
  EditSessionAttendeesResponse,
  EditSessionDateAndTimeResponse,
  EditSessionDetails,
  EditSessionFacilitatorResponse,
  EditSessionFacilitatorsRequest,
  EditSessionFacilitatorsResponse,
  EditGroupCohort,
  EditGroupSex,
  EmotionalWellbeing,
  ExistingDeliveryLocationPreferences,
  FetchPersonalDetailsRequest,
  FetchPersonalDetailsResponse,
  Group,
  GroupDetailsResponse,
  GroupItem,
  PageGroupItem,
  GroupsByRegion,
  GroupScheduleOverview,
  GroupScheduleSession,
  GroupSessionResponse,
  Health,
  LearningNeeds,
  LifestyleAndAssociates,
  LocationFilterValues,
  OffenceAnalysis,
  OffenceHistory,
  PageGroup,
  Participant,
  PersonalDetails,
  PniScore,
  PreferredDeliveryLocation,
  ProgrammeGroupAllocations,
  ProgrammeGroupCohortEnum,
  ProgrammeGroupDate,
  ProgrammeGroupEntity,
  ProgrammeGroupModuleSessionsResponse,
  ProgrammeGroupModuleSessionsResponseGroupModule,
  ProgrammeGroupModuleSessionsResponseGroupSession,
  ProgrammeGroupSexEnum,
  ProgrammeGroupWhen,
  RecordSessionAttendance,
  ReferralCaseListItem,
  ReferralDetails,
  ReferralMotivationBackgroundAndNonAssociations,
  ReferralStatus,
  ReferralStatusFormData,
  ReferralStatusHistory,
  ReferralStatusTransitions,
  ReferralWithStatusHistory,
  Relationships,
  RemoveFromGroupReferralStatusTransitions,
  RemoveFromGroupRequest,
  RemoveFromGroupResponse,
  RescheduleSessionDetails,
  RescheduleSessionRequest,
  Risks,
  RoshAnalysis,
  ScheduleIndividualSessionDetailsResponse,
  ScheduleSessionRequest,
  ScheduleSessionTypeResponse,
  SentenceInformation,
  Session,
  SessionAttendance,
  SessionAttendee,
  SessionAttendanceOutcomeCode,
  SessionNotes,
  SessionScheduleRequest,
  SessionScheduleResponse,
  SessionScheduleType,
  SessionTime,
  ThinkingAndBehaviour,
  UpdateAvailability,
  UpdateGroupRequest,
  UpdateGroupResponse,
  UpdateCohort,
  UpdateLdc,
  UserTeamMember,
}
