from typing import Literal, Optional, List
from pydantic import BaseModel, Field

EmergencyCategory = Literal[
    "Food shortage",
    "Drinking water shortage",
    "Medical emergency",
    "Rescue required",
    "Shelter required",
    "Missing persons",
    "Road blockage",
    "Other emergencies",
]

UrgencyLevel = Literal["Low", "Medium", "High", "Critical"]
AssignmentStatus = Literal["Unassigned", "Assigned", "In Progress", "Resolved"]
PriorityClassification = Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]


class ReportCreate(BaseModel):
    id: Optional[str] = None
    idempotency_key: str = Field(..., min_length=4, max_length=128)
    reporter_name: str = Field(..., min_length=2, max_length=120)
    reporter_role: str = Field(default="Field Volunteer", max_length=60)
    category: EmergencyCategory
    description: str = Field(..., min_length=5, max_length=2000)
    people_affected: int = Field(..., ge=1, le=100000)
    urgency: UrgencyLevel
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    location_name: str = Field(default="", max_length=200)
    image_data: Optional[str] = None
    original_timestamp: str


class ReportBatchSyncRequest(BaseModel):
    reports: List[ReportCreate]


class ReportUpdate(BaseModel):
    assignment_status: Optional[AssignmentStatus] = None
    assigned_volunteer: Optional[str] = None
    assigned_volunteer_id: Optional[str] = None
    coordinator_notes: Optional[str] = None
    urgency: Optional[UrgencyLevel] = None
    client_updated_at: Optional[str] = None


class PriorityBreakdown(BaseModel):
    urgency_score: float
    people_score: float
    age_score: float
    age_hours: float
    final_score: int
    classification: PriorityClassification


class ReportOut(BaseModel):
    id: str
    idempotency_key: str
    reporter_name: str
    reporter_role: str
    category: str
    description: str
    people_affected: int
    urgency: str
    latitude: float
    longitude: float
    location_name: str
    image_data: Optional[str] = None
    original_timestamp: str
    server_received_timestamp: str
    sync_status: str
    assignment_status: str
    assigned_volunteer: Optional[str] = None
    assigned_volunteer_id: Optional[str] = None
    coordinator_notes: str
    last_updated_timestamp: str
    priority_score: int
    priority_classification: PriorityClassification
    priority_breakdown: PriorityBreakdown
    is_stale: bool = False
    is_out_of_order: bool = False
    arrival_delay_minutes: float = 0.0


class SyncSingleResult(BaseModel):
    id: str
    idempotency_key: str
    status: Literal["created", "duplicate_ignored"]
    duplicate_ignored: bool
    is_out_of_order: bool
    report: ReportOut
    message: str


class VolunteerOut(BaseModel):
    id: str
    name: str
    specialization: str
    phone: str
    zone: str
    status: str
    latitude: float
    longitude: float
    active_assignments: int = 0
