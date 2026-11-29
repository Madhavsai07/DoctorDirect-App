export interface ProfileUser {
  id: string;
  email: string;
  role: 'patient' | 'doctor';
  firstName: string;
  lastName: string;
  phone: string | null;
}

export interface PatientProfile {
  id: string;
  user_id: string;
  date_of_birth: string | null;
  gender: string | null;
  blood_group: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  medical_history: string | null;
  allergies: string | null;
}

export interface PatientProfileUpdate {
  firstName: string;
  lastName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalHistory: string;
  allergies: string;
}

export interface DoctorProfile {
  doctor_id: string;
  specialization_name: string;
  qualification: string | null;
  license_number: string;
  verification_status: 'pending' | 'approved' | 'rejected';
  experience_years: number;
  consultation_fee: number;
  bio: string | null;
  is_available: boolean;
}

export interface DoctorProfileUpdate {
  firstName: string;
  lastName: string;
  phone: string;
  specializationName: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  bio: string;
}
