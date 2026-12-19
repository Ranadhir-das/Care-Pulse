const { z } = require('zod');

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID must be a positive integer'),
});

// Auth
const signupSchema = z.object({
  name: z.string().trim().min(2).max(255),
  email: z.email('Enter a valid email address').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().min(7).max(25).optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  dob: z.string().regex(dateRegex).optional().or(z.literal('')),
  blood_group: z.string().trim().max(10).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
});

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1).max(128),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(255),
  phone: z.string().trim().min(7).max(25).optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  dob: z.string().regex(dateRegex).optional().or(z.literal('')),
  blood_group: z.string().trim().max(10).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
});

// Public E-Commerce Doctor Discovery
const discoverQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  specialty: z.string().trim().max(100).optional(),
  timeOfDay: z.enum(['', 'all', 'morning', 'afternoon', 'evening']).optional(),
  day: z.string().trim().max(20).optional(),
  clinicId: z.coerce.number().int().positive().optional(),
  maxFee: z.coerce.number().min(0).optional(),
  maxDistanceKm: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  sort: z.enum(['recommended', 'distance', 'rating', 'fee_asc', 'fee_desc', 'soonest']).optional(),
});

const slotDateQuerySchema = z.object({
  date: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD'),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(255),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  topic: z.string().trim().min(2).max(60),
  message: z.string().trim().min(10).max(1500),
});

// Clinic creation (1-step atomic clinic + owner account) & profile update
const adminCreateClinicSchema = z.object({
  name: z.string().trim().min(2, 'Clinic/Pharmacy name is required').max(255),
  clinic_type: z.enum(['pharmacy', 'clinic', 'polyclinic']).default('pharmacy'),
  license_no: z.string().trim().max(100).optional().or(z.literal('')),
  owner_name: z.string().trim().min(2).max(255).optional().or(z.literal('')),
  email: z.email('Clinic login email is required').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().min(7, 'Phone number is required').max(30),
  address: z.string().trim().min(4, 'Address is required').max(500),
  city: z.string().trim().max(120).optional().or(z.literal('')),
  pincode: z.string().trim().max(20).optional().or(z.literal('')),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  opening_hours: z.string().trim().max(120).optional().or(z.literal('')),
});

const clinicProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(255),
  clinic_type: z.enum(['pharmacy', 'clinic', 'polyclinic']).optional(),
  license_no: z.string().trim().max(100).optional().or(z.literal('')),
  phone: z.string().trim().min(7).max(30),
  address: z.string().trim().min(4).max(500),
  city: z.string().trim().max(120).optional().or(z.literal('')),
  pincode: z.string().trim().max(20).optional().or(z.literal('')),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  opening_hours: z.string().trim().max(120).optional().or(z.literal('')),
  rx_tagline: z.string().trim().max(255).optional().or(z.literal('')),
  rx_header_note: z.string().trim().max(255).optional().or(z.literal('')),
  rx_footer_note: z.string().trim().max(500).optional().or(z.literal('')),
  rx_accent_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .or(z.literal('')),
});

const clinicStatusSchema = z.object({
  status: z.enum(['active', 'pending', 'suspended']),
});

// Doctor + Schedule (supports multiple simultaneous doctors per clinic via room_label)
const specificDateSchema = z.object({
  date: z.string().regex(dateRegex),
  is_cancelled: z.boolean().optional().default(false),
  note: z.string().trim().max(200).optional().or(z.literal('')),
});

const doctorPayloadSchema = z
  .object({
    clinic_id: z.coerce.number().int().positive().optional(), // Required for Admin, ignored for Clinic owner
    name: z.string().trim().min(2, 'Doctor name is required').max(255),
    qualification: z.string().trim().max(255).optional().default('MBBS'),
    registration_no: z.string().trim().max(100).optional().or(z.literal('')),
    specialization: z.string().trim().min(2, 'Specialization is required').max(255),
    diseases: z.array(z.string().trim().min(1).max(100)).min(1, 'Add at least one disease or symptom').max(25),
    experience_years: z.coerce.number().int().min(0).max(70).optional().default(5),
    room_label: z.string().trim().max(80).optional().default('Chamber 1'),
    consultation_fee: z.coerce.number().finite().min(0).max(100000),
    booking_fee: z.coerce.number().finite().min(0).max(100000),
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1, 'Select at least one visiting weekday').max(7),
    start_time: z.string().regex(timeRegex, 'Start time must be HH:MM'),
    end_time: z.string().regex(timeRegex, 'End time must be HH:MM'),
    slot_duration_mins: z.coerce.number().int().min(5).max(120).optional().default(15),
    max_patients: z.coerce.number().int().min(1).max(200).optional().default(16),
    specific_dates: z.array(specificDateSchema).max(60).optional().default([]),
    is_active: z.boolean().optional().default(true),
  })
  .refine((d) => d.booking_fee <= d.consultation_fee, {
    message: 'Booking fee cannot exceed consultation fee',
    path: ['booking_fee'],
  })
  .refine((d) => d.end_time > d.start_time, {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

// Appointment booking + payment (atomic fast booking)
const bookAppointmentSchema = z.object({
  doctor_id: z.coerce.number().int().positive(),
  appointment_date: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD'),
  slot_start_time: z.string().regex(timeRegex, 'Slot time must be HH:MM'),
  patient_name: z.string().trim().min(2).max(255),
  patient_phone: z.string().trim().min(7).max(30),
  patient_age: z.coerce.number().int().min(0).max(120).optional().nullable(),
  patient_gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  symptoms_note: z.string().trim().max(1000).optional().or(z.literal('')),
  payment_method: z.enum(['upi', 'card', 'netbanking', 'counter']).optional().default('upi'),
});

const bookingStatusSchema = z.object({
  status: z.enum(['confirmed', 'checked_in', 'completed', 'cancelled', 'no_show']),
});

// Review
const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(800).optional().or(z.literal('')),
});

// Prescription & Follow-Up
const medItemSchema = z.object({
  name: z.string().trim().min(1).max(180),
  dosage: z.string().trim().max(80).optional().default(''),
  frequency: z.string().trim().min(1).max(80),
  duration: z.string().trim().min(1).max(80),
  timing: z.string().trim().max(100).optional().default('After food'),
});

const prescriptionSchema = z.object({
  appointment_id: z.coerce.number().int().positive(),
  vitals: z
    .object({
      bp: z.string().trim().max(30).optional().default(''),
      pulse: z.string().trim().max(30).optional().default(''),
      temp: z.string().trim().max(30).optional().default(''),
      weight: z.string().trim().max(30).optional().default(''),
      spo2: z.string().trim().max(30).optional().default(''),
    })
    .optional()
    .default({}),
  symptoms: z.string().trim().max(1000).optional().default(''),
  diagnosis: z.string().trim().min(2, 'Diagnosis is required').max(1000),
  medications: z.array(medItemSchema).min(1, 'Add at least one medicine').max(30),
  lab_tests: z.string().trim().max(1000).optional().default(''),
  advice: z.string().trim().max(1500).optional().default(''),
  follow_up_date: z.string().regex(dateRegex).optional().or(z.literal('')).nullable(),
  follow_up_note: z.string().trim().max(500).optional().or(z.literal('')).nullable(),
});

const followUpSchema = z.object({
  appointment_id: z.coerce.number().int().positive(),
  follow_up_date: z.string().regex(dateRegex, 'Follow-up date must be YYYY-MM-DD'),
  reason: z.string().trim().min(2, 'Reason or reminder note is required').max(500),
});

const followUpStatusSchema = z.object({
  status: z.enum(['upcoming', 'booked', 'completed', 'dismissed']),
});

const adminUserUpdateSchema = z.object({
  is_active: z.boolean(),
});

const inquiryStatusSchema = z.object({
  status: z.enum(['open', 'reviewed', 'resolved']),
});

module.exports = {
  idParamSchema,
  signupSchema,
  loginSchema,
  profileUpdateSchema,
  discoverQuerySchema,
  slotDateQuerySchema,
  contactSchema,
  adminCreateClinicSchema,
  clinicProfileUpdateSchema,
  clinicStatusSchema,
  doctorPayloadSchema,
  bookAppointmentSchema,
  bookingStatusSchema,
  reviewSchema,
  prescriptionSchema,
  followUpSchema,
  followUpStatusSchema,
  adminUserUpdateSchema,
  inquiryStatusSchema,
};
