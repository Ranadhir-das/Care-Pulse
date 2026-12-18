const { z } = require('zod');

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID must be a positive integer'),
});

const signupBodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(255),
  email: z.email('Please enter a valid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number must be at least 7 characters')
    .max(20)
    .optional()
    .or(z.literal('')),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
});

const loginBodySchema = z.object({
  email: z.email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

const patientsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

const doctorSearchQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
});

const doctorBodySchema = z.object({
  name: z.string().trim().min(2, 'Doctor name must be at least 2 characters').max(255),
  specialization: z
    .string()
    .trim()
    .min(2, 'Specialization must be at least 2 characters')
    .max(255),
  disease_expertise: z
    .array(z.string().trim().min(1).max(100))
    .min(1, 'Provide at least one area of expertise')
    .max(20),
});

const storeBodySchema = z.object({
  store_name: z.string().trim().min(2, 'Store name must be at least 2 characters').max(255),
  address: z.string().trim().min(4, 'Address must be at least 4 characters').max(500),
  contact_info: z.string().trim().min(5, 'Contact info must be at least 5 characters').max(50),
  owner_id: z.coerce.number().int().positive('Please select a valid store owner'),
});

const linkDoctorBodySchema = z.object({
  doctor_id: z.coerce.number().int().positive('Please select a valid doctor'),
  store_id: z.coerce.number().int().positive('Please select a valid medical store'),
  consultation_fee: z.coerce
    .number()
    .finite()
    .min(0, 'Consultation fee cannot be negative')
    .max(100000, 'Consultation fee exceeds limit'),
  available_days: z
    .string()
    .trim()
    .min(2, 'Available days are required')
    .max(100),
});

module.exports = {
  idParamSchema,
  signupBodySchema,
  loginBodySchema,
  patientsQuerySchema,
  doctorSearchQuerySchema,
  doctorBodySchema,
  storeBodySchema,
  linkDoctorBodySchema,
};
