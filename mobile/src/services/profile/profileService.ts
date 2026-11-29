import apiClient from '../api/apiClient';
import type {
  DoctorProfile,
  DoctorProfileUpdate,
  PatientProfile,
  PatientProfileUpdate,
  ProfileUser,
} from '../../types/profile';

export async function fetchPatientProfile(): Promise<{
  user: ProfileUser;
  profile: PatientProfile | null;
}> {
  const res = await apiClient.get<{ user: ProfileUser; profile: PatientProfile | null }>('/patient/me');
  return res.data;
}

export async function updatePatientProfile(payload: PatientProfileUpdate): Promise<{
  user: ProfileUser;
  profile: PatientProfile;
}> {
  const res = await apiClient.patch<{ user: ProfileUser; profile: PatientProfile }>('/patient/me', payload);
  return res.data;
}

export async function fetchMyDoctorProfile(): Promise<{
  user: ProfileUser;
  doctorProfile: DoctorProfile;
}> {
  const res = await apiClient.get<{ user: ProfileUser; doctorProfile: DoctorProfile }>('/doctor/me');
  return res.data;
}

export async function updateMyDoctorProfile(payload: DoctorProfileUpdate): Promise<{
  user: ProfileUser;
  doctorProfile: DoctorProfile;
}> {
  const res = await apiClient.patch<{ user: ProfileUser; doctorProfile: DoctorProfile }>('/doctor/me', payload);
  return res.data;
}
