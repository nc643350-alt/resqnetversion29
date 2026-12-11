export type UserRole = 'Administrator' | 'Coordinator' | 'Field Volunteer';

export type PageId =
  | 'login'
  | 'dashboard'
  | 'volunteer-portal'
  | 'submit-report'
  | 'sync-queue'
  | 'reports'
  | 'map'
  | 'assignments'
  | 'analytics'
  | 'network-simulator'
  | 'settings';

export type EmergencyCategory =
  | 'Food shortage'
  | 'Drinking water shortage'
  | 'Medical emergency'
  | 'Rescue required'
  | 'Shelter required'
  | 'Missing persons'
  | 'Road blockage'
  | 'Other emergencies';

export const EMERGENCY_CATEGORIES: EmergencyCategory[] = [
  'Food shortage',
  'Drinking water shortage',
  'Medical emergency',
  'Rescue required',
  'Shelter required',
  'Missing persons',
  'Road blockage',
  'Other emergencies',
];

export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type AssignmentStatus = 'Unassigned' | 'Assigned' | 'In Progress' | 'Resolved';
export type PriorityClassification = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type QueueSyncStatus = 'Pending' | 'Sent' | 'Failed';
export type NetworkMode = 'online' | 'offline' | 'weak' | 'unstable';

export interface PriorityBreakdown {
  urgency_score: number;
  people_score: number;
  age_score: number;
  age_hours: number;
  final_score: number;
  classification: PriorityClassification;
}

export interface Report {
  id: string;
  idempotency_key: string;
  reporter_name: string;
  reporter_role: string;
  category: EmergencyCategory;
  description: string;
  people_affected: number;
  urgency: UrgencyLevel;
  latitude: number;
  longitude: number;
  location_name: string;
  image_data?: string | null;
  original_timestamp: string;
  server_received_timestamp: string;
  sync_status: string;
  assignment_status: AssignmentStatus;
  assigned_volunteer?: string | null;
  assigned_volunteer_id?: string | null;
  coordinator_notes: string;
  last_updated_timestamp: string;
  priority_score: number;
  priority_classification: PriorityClassification;
  priority_breakdown: PriorityBreakdown;
  is_stale?: boolean;
  is_out_of_order?: boolean;
  arrival_delay_minutes?: number;
}

export interface LocalQueuedReport {
  id: string;
  idempotency_key: string;
  reporter_name: string;
  reporter_role: string;
  category: EmergencyCategory;
  description: string;
  people_affected: number;
  urgency: UrgencyLevel;
  latitude: number;
  longitude: number;
  location_name: string;
  image_data?: string | null;
  original_timestamp: string;
  sync_status: QueueSyncStatus;
  attempts: number;
  last_error?: string;
  last_attempt_at?: string;
  server_received_timestamp?: string;
  duplicate_ignored?: boolean;
  is_out_of_order?: boolean;
}

export interface Volunteer {
  id: string;
  name: string;
  specialization: string;
  phone: string;
  zone: string;
  status: 'Available' | 'Deployed' | 'On Break' | string;
  latitude: number;
  longitude: number;
  active_assignments: number;
}

export interface DashboardSummary {
  total_reports: number;
  critical_emergencies: number;
  critical_unresolved_count: number;
  assigned_count: number;
  unassigned_count: number;
  resolved_count: number;
  stale_count: number;
  old_unassigned_count: number;
  total_people_affected: number;
  attention_required: Array<{
    report: Report;
    attention_reasons: string[];
  }>;
}

export interface AnalyticsData {
  by_category: Array<{ category: string; count: number; people_affected: number; critical: number }>;
  priority_distribution: Array<{ name: string; value: number; color: string }>;
  timeline: Array<{ time: string; reports: number; critical: number; people: number }>;
  resolution_breakdown: Array<{ status: string; count: number; fill: string }>;
  resolved_vs_unresolved: Array<{ name: string; value: number; color: string }>;
  assignment_performance: Array<{
    volunteer: string;
    full_name: string;
    active: number;
    resolved: number;
    people_helped: number;
  }>;
  total_people_affected: number;
}

export interface PredictedZone {
  zone_id: string;
  zone_name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  risk_score: number;
  risk_level: 'CRITICAL' | 'HIGH' | 'ELEVATED';
  confidence: number;
  predicted_surge_pct: number;
  dominant_threat: string;
  active_reports_in_zone: number;
  unresolved_reports_in_zone: number;
  people_at_risk_estimate: number;
  reasons: string[];
  is_prediction: true;
  badge: string;
}

export interface ResourceForecast {
  resource: string;
  unit_name: string;
  current_demand: number;
  predicted_24h_demand: number;
  predicted_increase_pct: number;
  trend: string;
  confidence: number;
  active_incidents: number;
  people_impacted: number;
  reasons: string[];
  is_prediction: true;
}

export interface PreparationRecommendation {
  id: string;
  resource: string;
  priority: string;
  confidence: number;
  target_zone: string;
  recommended_quantity: string;
  action: string;
  rationale: string;
  is_prediction: true;
}

export interface PredictionsResponse {
  generated_at: string;
  disclaimer: string;
  model_summary: {
    confirmed_reports_analyzed: number;
    historical_snapshots_analyzed: number;
    prediction_horizon: string;
    methodology: string;
  };
  predicted_high_risk_zones: PredictedZone[];
  resource_demand_forecasts: ResourceForecast[];
  preparation_recommendations: PreparationRecommendation[];
}

export interface SyncEventLog {
  id: number;
  report_id: string;
  idempotency_key: string;
  event_type: string;
  detail: string;
  created_at: string;
}

export interface NetworkConfig {
  mode: NetworkMode;
  minLatencyMs: number;
  maxLatencyMs: number;
  packetLossPct: number;
  failureRatePct: number;
}

export interface NetworkLogEntry {
  id: string;
  timestamp: string;
  method: string;
  endpoint: string;
  mode: NetworkMode;
  latencyMs: number;
  outcome: 'DELIVERED' | 'DROPPED_OFFLINE' | 'PACKET_LOSS' | 'FAILED_REQUEST' | 'DEDUPLICATED';
  detail: string;
}

export interface UserSession {
  name: string;
  role: UserRole;
  badgeId: string;
  sector: string;
}

export const SAMPLE_COORDINATE_PRESETS = [
  { label: 'Velachery Lowlands (Ward 9)', lat: 12.9784, lng: 80.2219 },
  { label: 'Kotturpuram Riverfront Basin', lat: 13.0161, lng: 80.2408 },
  { label: 'Pallikaranai South Relief Hall', lat: 12.9445, lng: 80.2138 },
  { label: 'Ennore Coastal Colony', lat: 13.2165, lng: 80.3201 },
  { label: 'Saidapet Bridge Corridor', lat: 13.0229, lng: 80.2248 },
  { label: 'Adyar Estuary East Bank', lat: 13.0085, lng: 80.2521 },
];
