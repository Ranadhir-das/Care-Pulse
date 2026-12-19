const { z } = require('zod');

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID must be a positive integer'),
});

const scheduleIdParamSchema = z.object({
  scheduleId: z.coerce.number().int().positive('Schedule ID must be a positive integer'),
});

// Auth schemas
const signupBodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(255),
  email: z.email('Please enter a valid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  phone: z.string().trim().min(7, 'Phone number must be at least 7 characters').max(20).optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  dob: z.string().regex(dateRegex, 'Date of birth must be YYYY-MM-DD').optional().or(z.literal('')),
  blood_group: z.string().trim().max(10).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
});

const loginBodySchema = z.object({
  email: z.email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

const updateProfileBodySchema = z.object({
  name: z.string().trim().min(2).max(255),
  phone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  dob: z.string().regex(dateRegex).optional().or(z.literal('')),
  blood_group: z.string().trim().max(10).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
});

const patientsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

// Legacy + public search schemas
const doctorSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
});

const chamberSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  specialty: z.string().trim().max(100).optional(),
  day: z.string().trim().max(20).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  maxDistanceKm: z.coerce.number().min(0).optional(),
  sort: z.enum(['distance', 'fee_asc', 'fee_desc', 'soonest', 'name']).optional(),
});

const slotDateQuerySchema = z.object({
  date: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD'),
});

// Pharmacy profile, GPS location & PDF Rx branding
const pharmacyProfileSchema = z.object({
  store_name: z.string().trim().min(2, 'Pharmacy name must be at least 2 characters').max(255),
  license_no: z.string().trim().max(100).optional().or(z.literal('')),
  address: z.string().trim().min(4, 'Address must be at least 4 characters').max(500),
  city: z.string().trim().max(120).optional().or(z.literal('')),
  pincode: z.string().trim().max(20).optional().or(z.literal('')),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  contact_info: z.string().trim().min(5, 'Contact number is required').max(50),
  opening_hours: z.string().trim().max(120).optional().or(z.literal('')),
  rx_tagline: z.string().trim().max(255).optional().or(z.literal('')),
  rx_header_note: z.string().trim().max(255).optional().or(z.literal('')),
  rx_footer_note: z.string().trim().max(500).optional().or(z.literal('')),
  rx_accent_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Accent color must be a valid hex code')
    .optional()
    .or(z.literal('')),
});

// Specific visit dates or holiday cancellations
const specificDateEntrySchema = z.object({
  visit_date: z.string().regex(dateRegex, 'Visit date must be YYYY-MM-DD'),
  start_time: z.string().regex(timeRegex).optional().or(z.literal('')).nullable(),
  end_time: z.string().regex(timeRegex).optional().or(z.literal('')).nullable(),
  max_patients: z.coerce.number().int().min(1).max(200).optional().nullable(),
  is_cancelled: z.boolean().optional().default(false),
  note: z.string().trim().max(255).optional().or(z.literal('')).nullable(),
});

// Pharmacy adds or updates a Doctor + Schedule atomically
const pharmacyDoctorScheduleSchema = z
  .object({
    name: z.string().trim().min(2, 'Doctor name is required').max(255),
    qualification: z.string().trim().max(255).optional().or(z.literal('')),
    registration_no: z.string().trim().max(100).optional().or(z.literal('')),
    specialization: z.string().trim().min(2, 'Specialization is required').max(255),
    disease_expertise: z
      .array(z.string().trim().min(1).max(100))
      .min(1, 'Add at least one disease or symptom treated')
      .max(25),
    experience_years: z.coerce.number().int().min(0).max(70).optional().default(5),
    bio: z.string().trim().max(1000).optional().or(z.literal('')),
    consultation_fee: z.coerce.number().finite().min(0).max(100000),
    booking_fee: z.coerce.number().finite().min(0).max(100000),
    schedule_type: z.enum(['weekly', 'specific_dates', 'both']).default('weekly'),
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7).default([]),
    start_time: z.string().regex(timeRegex, 'Start time must be HH:MM'),
    end_time: z.string().regex(timeRegex, 'End time must be HH:MM'),
    slot_duration_mins: z.coerce.number().int().min(5).max(120).default(15),
    max_patients: z.coerce.number().int().min(1).max(200).default(16),
    is_active: z.boolean().optional().default(true),
    specific_dates: z.array(specificDateEntrySchema).max(60).optional().default([]),
  })
  .refine((data) => data.booking_fee <= data.consultation_fee, {
    message: 'Booking fee cannot exceed the total consultation fee',
    path: ['booking_fee'],
  })
  .refine((data) => data.end_time > data.start_time, {
    message: 'End time must be after start time',
    path: ['end_time'],
  })
  .refine(
    (data) =>
      (data.schedule_type !== 'weekly' || data.weekdays.length > 0) &&
      (data.schedule_type !== 'specific_dates' || data.specific_dates.some((d) => !d.is_cancelled)) &&
      (data.schedule_type !== 'both' ||
        data.weekdays.length > 0 ||
        data.specific_dates.some((d) => !d.is_cancelled)),
    {
      message: 'Select at least one visiting weekday or add at least one available visit date',
      path: ['weekdays'],
    }
  );

// Booking & Payment schemas
const bookingHoldSchema = z.object({
  schedule_id: z.coerce.number().int().positive(),
  appointment_date: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD'),
  slot_start_time: z.string().regex(timeRegex, 'Slot time must be HH:MM'),
  patient_name: z.string().trim().min(2, 'Patient name is required').max(255),
  patient_phone: z.string().trim().min(7, 'Patient phone is required').max(20),
  patient_age: z.coerce.number().int().min(0).max(120).optional().nullable(),
  patient_gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  patient_notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const verifyPaymentSchema = z.object({
  payment_method: z.enum(['upi', 'card', 'netbanking', 'demo']).optional().default('upi'),
  razorpay_order_id: z.string().optional(),
  razorpay_payment_id: z.string().optional(),
  razorpay_signature: z.string().optional(),
});

const updateBookingStatusSchema = z.object({
  status: z.enum(['confirmed', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'no_show']),
});

// Prescription schema (issued from Pharmacy Desk)
const medicationItemSchema = z.object({
  name: z.string().trim().min(1, 'Medicine name is required').max(180),
  dosage: z.string().trim().max(80).optional().default(''),
  frequency: z.string().trim().min(1, 'Frequency is required').max(80),
  duration: z.string().trim().min(1, 'Duration is required').max(80),
  timing: z.string().trim().max(100).optional().default('After food'),
  notes: z.string().trim().max(200).optional().default(''),
});

const prescriptionBodySchema = z.object({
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
  chief_complaints: z.string().trim().max(1000).optional().default(''),
  diagnosis: z.string().trim().min(2, 'Diagnosis is required').max(1000),
  medications: z
    .array(medicationItemSchema)
    .min(1, 'Add at least one medicine to the prescription')
    .max(30),
  lab_tests: z.string().trim().max(1000).optional().default(''),
  advice: z.string().trim().max(1500).optional().default(''),
  follow_up_date: z.string().regex(dateRegex).optional().or(z.literal('')).nullable(),
});

// Super Admin schemas
const superAdminUserUpdateSchema = z.object({
  role: z.enum(['super_admin', 'pharmacy', 'user']).optional(),
  is_active: z.boolean().optional(),
});

const superAdminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(255),
  email: z.email().max(255),
  password: z.string().min(8).max(128),
  phone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
  role: z.enum(['super_admin', 'pharmacy', 'user']),
  store_name: z.string().trim().min(2).max(255).optional(),
  address: z.string().trim().min(4).max(500).optional(),
  city: z.string().trim().max(120).optional(),
  pincode: z.string().trim().max(20).optional(),
  contact_info: z.string().trim().min(5).max(50).optional(),
});

const superAdminPharmacyStatusSchema = z.object({
  approval_status: z.enum(['pending', 'approved', 'suspended']),
});

const inquiryStatusSchema = z.object({
  status: z.enum(['open', 'reviewed', 'resolved']),
});

// Admin doctor & chamber schedule schemas
const doctorBodySchema = z.object({
  name: z.string().trim().min(2, 'Doctor name must be at least 2 characters').max(255),
  specialization: z.string().trim().min(2, 'Specialization must be at least 2 characters').max(255),
  disease_expertise: z.array(z.string().trim().min(1).max(100)).min(1).max(25),
  qualification: z.string().trim().max(255).optional().or(z.literal('')),
  registration_no: z.string().trim().max(100).optional().or(z.literal('')),
  experience_years: z.coerce.number().int().min(0).max(70).optional(),
});

const storeBodySchema = z.object({
  store_name: z.string().trim().min(2).max(255),
  address: z.string().trim().min(4).max(500),
  contact_info: z.string().trim().min(5).max(50),
  owner_id: z.coerce.number().int().positive(),
  city: z.string().trim().max(120).optional(),
  pincode: z.string().trim().max(20).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
});

const linkDoctorBodySchema = z
  .object({
    doctor_id: z.coerce.number().int().positive(),
    store_id: z.coerce.number().int().positive(),
    consultation_fee: z.coerce.number().finite().min(0).max(100000),
    booking_fee: z.coerce.number().finite().min(0).max(100000).optional(),
    available_days: z.string().trim().min(2).max(100).optional(),
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7).optional(),
    start_time: z.string().regex(timeRegex, 'Start time must be HH:MM').optional(),
    end_time: z.string().regex(timeRegex, 'End time must be HH:MM').optional(),
    slot_duration_mins: z.coerce.number().int().min(5).max(120).optional(),
    max_patients: z.coerce.number().int().min(1).max(200).optional(),
  })
  .refine((d) => d.booking_fee === undefined || d.booking_fee <= d.consultation_fee, {
    message: 'Booking fee cannot exceed consultation fee',
    path: ['booking_fee'],
  })
  .refine((d) => !d.start_time || !d.end_time || d.end_time > d.start_time, {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

module.exports = {
  idParamSchema,
  scheduleIdParamSchema,
  signupBodySchema,
  loginBodySchema,
  updateProfileBodySchema,
  patientsQuerySchema,
  doctorSearchQuerySchema,
  chamberSearchQuerySchema,
  slotDateQuerySchema,
  pharmacyProfileSchema,
  pharmacyDoctorScheduleSchema,
  bookingHoldSchema,
  verifyPaymentSchema,
  updateBookingStatusSchema,
  prescriptionBodySchema,
  superAdminUserUpdateSchema,
  superAdminCreateUserSchema,
  superAdminPharmacyStatusSchema,
  inquiryStatusSchema,
  doctorBodySchema,
  storeBodySchema,
  linkDoctorBodySchema,
};
