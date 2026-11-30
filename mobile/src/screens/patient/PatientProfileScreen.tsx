/* eslint-disable react-hooks/set-state-in-effect */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Text } from '../../components/common/AppText';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { logoutUser, updateCurrentUserProfile } from '../../store/slices/authSlice';
import { clearNotifications } from '../../store/slices/notificationSlice';
import { colors, spacing, typography } from '../../theme';
import { ScreenHeader, Card, Badge, Button, ErrorView } from '../../components/common';
import { PatientPrescriptionHistoryModal } from '../../components/prescription';
import ProfileTextField from '../../components/profile/ProfileTextField';
import { fetchPatientProfile, updatePatientProfile } from '../../services/profile/profileService';
import type { PatientProfile, PatientProfileUpdate } from '../../types/profile';
import { getApiErrorMessage } from '../../utils/apiError';

export default function PatientProfileScreen() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const [showPrescriptions, setShowPrescriptions] = useState(false);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [form, setForm] = useState<PatientProfileUpdate>({
    firstName: '',
    lastName: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    medicalHistory: '',
    allergies: '',
  });
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    setProfileError('');
    try {
      const result = await fetchPatientProfile();
      if (!result.profile) throw new Error('No patient profile is linked to this account.');
      setProfile(result.profile);
      setForm({
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        phone: result.user.phone ?? '',
        dateOfBirth: result.profile.date_of_birth?.slice(0, 10) ?? '',
        gender: result.profile.gender ?? '',
        bloodGroup: result.profile.blood_group ?? '',
        emergencyContactName: result.profile.emergency_contact_name ?? '',
        emergencyContactPhone: result.profile.emergency_contact_phone ?? '',
        medicalHistory: result.profile.medical_history ?? '',
        allergies: result.profile.allergies ?? '',
      });
      dispatch(updateCurrentUserProfile(result.user));
    } catch (error) {
      setProfileError(getApiErrorMessage(error, 'Your profile could not be loaded. Check your connection and try again.'));
    } finally {
      setLoadingProfile(false);
    }
  }, [dispatch]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const updateField = (key: keyof PatientProfileUpdate, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSaveError('');
    setSaved(false);
  };

  const cancelEditing = () => {
    if (profile) {
      setForm({
        firstName: user?.firstName ?? '',
        lastName: user?.lastName ?? '',
        phone: user?.phone ?? '',
        dateOfBirth: profile.date_of_birth?.slice(0, 10) ?? '',
        gender: profile.gender ?? '',
        bloodGroup: profile.blood_group ?? '',
        emergencyContactName: profile.emergency_contact_name ?? '',
        emergencyContactPhone: profile.emergency_contact_phone ?? '',
        medicalHistory: profile.medical_history ?? '',
        allergies: profile.allergies ?? '',
      });
    }
    setEditing(false);
    setSaveError('');
  };

  const saveProfile = async () => {
    setSaving(true);
    setSaveError('');
    setSaved(false);
    try {
      const result = await updatePatientProfile(form);
      setProfile(result.profile);
      dispatch(updateCurrentUserProfile(result.user));
      setEditing(false);
      setSaved(true);
    } catch (error) {
      setSaveError(getApiErrorMessage(error, 'Unable to save your profile. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Patient Profile"
        subtitle="Manage personal health details and preferences"
      />

      {/* Identity Card */}
      <Card variant="elevated" padding="lg" style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user?.firstName?.charAt(0) ?? ''}
            {user?.lastName?.charAt(0) ?? ''}
          </Text>
        </View>
        <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">
          {user?.firstName} {user?.lastName}
        </Text>
        <Text style={styles.email} numberOfLines={1} ellipsizeMode="tail">
          {user?.email}
        </Text>
        <Text style={styles.phone} numberOfLines={1} ellipsizeMode="tail">
          {user?.phone?.trim() || 'Phone number not provided'}
        </Text>
        <Badge label="Patient" variant="patient" style={styles.roleBadge} />
      </Card>

      {saved && <Text style={styles.successMessage}>Profile updated successfully.</Text>}
      {profileError ? (
        <ErrorView message={profileError} onRetry={() => void loadProfile()} />
      ) : loadingProfile ? (
        <ActivityIndicator color={colors.primary} style={styles.profileLoading} />
      ) : profile ? (
        <>
          <Text style={styles.sectionTitle}>Personal & Health Details</Text>
          {editing ? (
            <Card variant="default" padding="lg" style={styles.infoCard}>
              <ProfileTextField label="First name" value={form.firstName} onChangeText={(value) => updateField('firstName', value)} maxLength={100} />
              <ProfileTextField label="Last name" value={form.lastName} onChangeText={(value) => updateField('lastName', value)} maxLength={100} />
              <ProfileTextField label="Phone number" value={form.phone} onChangeText={(value) => updateField('phone', value)} keyboardType="phone-pad" maxLength={16} />
              <ProfileTextField label="Date of birth (YYYY-MM-DD)" value={form.dateOfBirth} onChangeText={(value) => updateField('dateOfBirth', value)} placeholder="YYYY-MM-DD" maxLength={10} autoCapitalize="none" />
              <ProfileTextField label="Gender" value={form.gender} onChangeText={(value) => updateField('gender', value)} placeholder="male, female, other, prefer_not_to_say" maxLength={20} autoCapitalize="none" />
              <ProfileTextField label="Blood group" value={form.bloodGroup} onChangeText={(value) => updateField('bloodGroup', value)} placeholder="e.g. O+" maxLength={10} autoCapitalize="characters" />
              <ProfileTextField label="Emergency contact name" value={form.emergencyContactName} onChangeText={(value) => updateField('emergencyContactName', value)} maxLength={100} />
              <ProfileTextField label="Emergency contact phone" value={form.emergencyContactPhone} onChangeText={(value) => updateField('emergencyContactPhone', value)} keyboardType="phone-pad" maxLength={16} />
              <ProfileTextField label="Medical history" value={form.medicalHistory} onChangeText={(value) => updateField('medicalHistory', value)} multiline maxLength={4000} />
              <ProfileTextField label="Allergies" value={form.allergies} onChangeText={(value) => updateField('allergies', value)} multiline maxLength={4000} />
              {saveError ? <Text style={styles.errorMessage}>{saveError}</Text> : null}
              <Button title={saving ? 'Saving…' : 'Save Profile'} onPress={() => void saveProfile()} disabled={saving} size="md" />
              <Button title="Cancel" onPress={cancelEditing} disabled={saving} variant="outline" size="md" style={styles.cancelButton} />
            </Card>
          ) : (
            <Card variant="default" padding="lg" style={styles.infoCard}>
              <ProfileRow label="Date of birth" value={profile.date_of_birth?.slice(0, 10) || 'Not provided'} />
              <ProfileRow label="Gender" value={profile.gender || 'Not provided'} />
              <ProfileRow label="Blood group" value={profile.blood_group || 'Not provided'} />
              <ProfileRow label="Emergency contact" value={profile.emergency_contact_name || 'Not provided'} />
              <ProfileRow label="Emergency phone" value={profile.emergency_contact_phone || 'Not provided'} />
              <ProfileRow label="Medical history" value={profile.medical_history || 'Not provided'} />
              <ProfileRow label="Allergies" value={profile.allergies || 'Not provided'} />
            </Card>
          )}
          {!editing && (
            <Button title="Edit Profile" onPress={() => { setEditing(true); setSaved(false); }} variant="outline" size="md" style={styles.editButton} />
          )}
        </>
      ) : null}

      {/* Digital Prescriptions History */}
      <Text style={styles.sectionTitle}>Medical Records</Text>
      <Card variant="default" padding="lg" style={styles.infoCard}>
        <TouchableOpacity
          style={styles.prescriptionHistoryRow}
          onPress={() => setShowPrescriptions(true)}
          activeOpacity={0.7}
        >
          <View style={styles.rxIconBox}>
            <Text style={styles.rxIconText}>℞</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.recordTitle}>My Prescriptions</Text>
            <Text style={styles.recordSubtitle}>View all signed doctor prescriptions</Text>
          </View>
          <Text style={styles.recordArrow}>→</Text>
        </TouchableOpacity>
      </Card>

      {/* Logout Action */}
      <Button
        title="Sign Out"
        onPress={() => {
          dispatch(clearNotifications());
          dispatch(logoutUser());
        }}
        variant="danger"
        size="md"
        style={styles.logoutButton}
      />

      {/* Prescription History Modal */}
      <PatientPrescriptionHistoryModal
        visible={showPrescriptions}
        onClose={() => setShowPrescriptions(false)}
      />
    </ScrollView>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.profileRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  prescriptionHistoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rxIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primarySubtle,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rxIconText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
  },
  recordTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  recordSubtitle: {
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  recordArrow: {
    fontSize: typography.sizes.md,
    color: colors.text.muted,
    fontWeight: 'bold',
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingTop: spacing.section,
    paddingBottom: spacing.xxxl,
  },
  profileCard: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  name: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  email: {
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  phone: {
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  roleBadge: {
    marginTop: spacing.sm,
  },
  profileLoading: { marginVertical: spacing.xl },
  successMessage: {
    color: colors.status.success,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semiBold,
    marginBottom: spacing.md,
  },
  errorMessage: {
    color: colors.status.error,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  infoCard: {
    marginBottom: spacing.xl,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  editButton: { marginBottom: spacing.xl },
  cancelButton: { marginTop: spacing.sm },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  infoLabel: {
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
  },
  infoValue: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semiBold,
    color: colors.text.primary,
    flexShrink: 1,
    textAlign: 'right',
  },
  logoutButton: {
    marginTop: spacing.xs,
  },
});
