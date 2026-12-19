export type UserRole = 'admin' | 'clinic' | 'patient';

export interface ClinicSummary {
  id: number;
  name: string;
  clinic_type: 'pharmacy' | 'clinic' | 'polyclinic' | string;
  license_no?: string | null;
  phone: string;
  address: string;
  city?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  opening_hours?: string | null;
  rx_tagline?: string | null;
  rx_header_note?: string | null;
  rx_footer_note?: string | null;
  rx_accent_color?: string | null;
  status?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  gender?: 'male' | 'female' | 'other' | string | null;
  dob?: string | null;
  blood_group?: string | null;
  address?: string | null;
  clinic?: ClinicSummary | null;
}

export interface UpcomingDate {
  date: string;
  day_label?: string;
  day_name?: string;
  start_time: string;
  end_time: string;
  time_range: string;
  note?: string;
}

export interface DoctorCardItem {
  id: number;
  clinic_id: number;
  name: string;
  qualification: string;
  registration_no?: string | null;
  specialization: string;
  diseases: string[];
  experience_years: number;
  room_label: string;
  consultation_fee: number;
  booking_fee: number;
  due_at_clinic: number;
  weekdays: number[];
  start_time: string;
  end_time: string;
  time_range: string;
  time_buckets: string[];
  slot_duration_mins: number;
  max_patients: number;
  available_days: string;
  rating_avg: number;
  rating_count: number;
  clinic_name: string;
  clinic_type: string;
  clinic_phone: string;
  clinic_address: string;
  city?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  opening_hours?: string | null;
  distance_km: number | null;
  directions_url: string;
  next_available_date: UpcomingDate | null;
  upcoming_dates: UpcomingDate[];
}

export interface ReviewItem {
  id: number;
  rating: number;
  comment?: string | null;
  created_at: string;
  patient_name: string;
}

export interface DoctorDetail extends Omit<DoctorCardItem, 'time_buckets' | 'distance_km' | 'next_available_date'> {
  reviews: ReviewItem[];
}

export interface TimeSlot {
  start_time: string;
  end_time: string;
  label: string;
  token_preview: number;
  available: boolean;
  reason: 'booked' | 'past' | null;
}

export interface SlotsResponse {
  date: string;
  is_visiting_day: boolean;
  time_range?: string;
  total_slots?: number;
  available_count?: number;
  slots: TimeSlot[];
  message?: string;
}

export interface PublicClinic {
  id: number;
  name: string;
  clinic_type: string;
  phone: string;
  address: string;
  city?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  opening_hours?: string | null;
  rx_tagline?: string | null;
  directions_url: string;
  doctors: {
    id: number;
    clinic_id: number;
    name: string;
    qualification: string;
    specialization: string;
    room_label: string;
    consultation_fee: number;
    booking_fee: number;
    available_days: string;
    start_time: string;
    end_time: string;
    time_range: string;
    rating_avg: number;
    rating_count: number;
  }[];
}

export interface OverviewStats {
  counts: {
    clinics: number;
    doctors: number;
    bookings: number;
    reviews: number;
  };
  specialties: {
    specialization: string;
    doctor_count: number;
  }[];
}

export type AppointmentStatus = 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';

export interface Appointment {
  id: number;
  booking_code: string;
  patient_id: number;
  clinic_id: number;
  doctor_id: number;
  appointment_date: string;
  slot_start_time: string;
  slot_end_time: string;
  slot_label: string;
  token_number: number;
  patient_name: string;
  patient_phone: string;
  patient_age?: number | null;
  patient_gender?: string | null;
  symptoms_note?: string | null;
  consultation_fee: number;
  booking_fee_paid: number;
  due_at_clinic: number;
  payment_status: string;
  payment_method: string;
  payment_ref?: string | null;
  status: AppointmentStatus;
  doctor_name: string;
  qualification?: string;
  specialization: string;
  room_label: string;
  clinic_name: string;
  clinic_address: string;
  city?: string | null;
  clinic_phone: string;
  latitude?: number | null;
  longitude?: number | null;
  directions_url: string;
  prescription_id?: number | null;
  rx_number?: string | null;
  review_id?: number | null;
  my_rating?: number | null;
  my_review?: string | null;
}

export interface PrescriptionMedication {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  timing?: string;
  instructions?: string;
}

export interface Prescription {
  id: number;
  rx_number: string;
  appointment_id: number;
  patient_id: number;
  clinic_id: number;
  doctor_id: number;
  booking_code?: string;
  token_number?: number;
  clinic_snapshot: {
    name?: string;
    address?: string;
    city?: string;
    pincode?: string;
    phone?: string;
    license_no?: string;
    rx_tagline?: string;
    rx_header_note?: string;
    rx_footer_note?: string;
    rx_accent_color?: string;
  };
  doctor_snapshot: {
    name?: string;
    qualification?: string;
    registration_no?: string;
    specialization?: string;
    room_label?: string;
  };
  patient_snapshot: {
    name?: string;
    phone?: string;
    age?: number | string | null;
    gender?: string | null;
    visit_date?: string;
    booking_code?: string;
    token_number?: number;
  };
  vitals?: Record<string, string | number | null>;
  symptoms?: string | null;
  diagnosis?: string | null;
  medications: PrescriptionMedication[];
  lab_tests?: string | null;
  advice?: string | null;
  follow_up_date?: string | null;
  follow_up_note?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface FollowUp {
  id: number;
  appointment_id: number;
  patient_id: number;
  clinic_id: number;
  doctor_id: number;
  follow_up_date: string;
  previous_visit_date?: string;
  days_until: number | null;
  reason: string;
  status: 'upcoming' | 'booked' | 'completed' | 'dismissed' | string;
  doctor_name: string;
  specialization: string;
  room_label?: string;
  consultation_fee: number;
  clinic_name: string;
  clinic_address: string;
  clinic_phone?: string;
  latitude?: number | null;
  longitude?: number | null;
  directions_url: string;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ClinicBooking {
  id: number;
  booking_code: string;
  appointment_date: string;
  slot_start_time: string;
  slot_end_time: string;
  slot_label: string;
  token_number: number;
  patient_name: string;
  patient_phone: string;
  patient_age?: number | null;
  patient_gender?: string | null;
  patient_email?: string | null;
  symptoms_note?: string | null;
  status: AppointmentStatus;
  consultation_fee: number;
  booking_fee_paid: number;
  due_at_clinic: number;
  doctor_id: number;
  doctor_name: string;
  doctor_qualification?: string;
  doctor_specialization?: string;
  room_label: string;
  prescription_id?: number | null;
  rx_number?: string | null;
  follow_up_id?: number | null;
  follow_up_date?: string | null;
  follow_up_reason?: string | null;
  follow_up_status?: string | null;
}

export interface ClinicDoctor {
  id: number;
  clinic_id: number;
  name: string;
  qualification: string;
  registration_no?: string | null;
  specialization: string;
  diseases?: string[];
  experience_years?: number;
  room_label: string;
  consultation_fee: number;
  booking_fee: number;
  weekdays: number[];
  start_time: string;
  end_time: string;
  time_range: string;
  available_days: string;
  rating_avg: number;
  rating_count: number;
  is_active: boolean;
  active_bookings?: number;
}

export interface ClinicDashboardResponse {
  clinic: ClinicSummary;
  stats: {
    doctors: number;
    todayBookings: number;
    upcomingBookings: number;
    prescriptions: number;
    upcomingFollowUps: number;
    revenue: number;
  };
  queue: ClinicBooking[];
  doctors: ClinicDoctor[];
}
