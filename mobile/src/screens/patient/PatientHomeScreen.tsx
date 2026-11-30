import React, { useCallback, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Text } from '../../components/common/AppText';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { loadPatientAppointments } from '../../store/slices/appointmentSlice';
import type { Appointment, AppointmentStatus } from '../../types/appointment';
import { colors, spacing, typography } from '../../theme';
import {
  ScreenHeader,
  Card,
  AppIcon,
  Badge,
  ErrorView,
  LoadingIndicator,
} from '../../components/common';
import { PatientPrescriptionHistoryModal } from '../../components/prescription';

function appointmentDateTime(appointment: Appointment): Date {
  return new Date(`${appointment.date}T${appointment.startTime}`);
}

function statusBadge(status: AppointmentStatus): { label: string; variant: 'success' | 'info' | 'warning' | 'neutral' } {
  if (status === 'confirmed') return { label: 'Confirmed', variant: 'success' };
  if (status === 'in_progress') return { label: 'In progress', variant: 'info' };
  if (status === 'completed') return { label: 'Completed', variant: 'neutral' };
  return { label: 'Pending', variant: 'warning' };
}

export default function PatientHomeScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { patientAppointments, isLoadingPatient, error } = useAppSelector((state) => state.appointment);
  const [prescriptionModalVisible, setPrescriptionModalVisible] = useState(false);
  const load = useCallback(() => dispatch(loadPatientAppointments('all')), [dispatch]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const now = new Date();
  const upcoming = patientAppointments
    .filter((appointment) =>
      ['booked', 'confirmed', 'in_progress'].includes(appointment.status) &&
      (appointment.status === 'in_progress' || appointmentDateTime(appointment) >= now)
    )
    .sort((a, b) => appointmentDateTime(a).getTime() - appointmentDateTime(b).getTime());
  const completedCount = patientAppointments.filter((appointment) => appointment.status === 'completed').length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader
        title={`Hello, ${user?.firstName ?? 'there'}`}
        subtitle="Manage your personal health and upcoming consultations"
        badgeLabel="Patient"
        badgeVariant="patient"
      />

      <View style={styles.metricsRow}>
        <Card variant="default" padding="md" style={styles.metricCard}>
          <Text style={styles.metricValue}>{upcoming.length}</Text>
          <Text style={styles.metricLabel}>Upcoming visits</Text>
        </Card>
        <Card variant="default" padding="md" style={styles.metricCard}>
          <Text style={styles.metricValue}>{completedCount}</Text>
          <Text style={styles.metricLabel}>Completed visits</Text>
        </Card>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionHeading}>Upcoming visits</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Appointments')} accessibilityRole="button">
          <Text style={styles.viewAll}>View all</Text>
        </TouchableOpacity>
      </View>
      {isLoadingPatient && patientAppointments.length === 0 ? (
        <LoadingIndicator message="Loading your visits…" />
      ) : error && patientAppointments.length === 0 ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : upcoming.length === 0 ? (
        <Card variant="default" padding="lg" style={styles.upcomingCard}>
          <Text style={styles.emptyUpcoming}>No upcoming visits. Browse doctors to book a consultation.</Text>
        </Card>
      ) : upcoming.slice(0, 3).map((appointment) => {
        const badge = statusBadge(appointment.status);
        const visitDate = appointmentDateTime(appointment);
        return (
          <Card key={appointment.id} variant="default" padding="md" style={styles.upcomingCard}>
            <View style={styles.visitHeader}>
              <View style={styles.visitInfo}>
                <Text style={styles.visitDoctor}>{appointment.doctorFullName}</Text>
                <Text style={styles.visitSpecialty}>{appointment.specializationName}</Text>
              </View>
              <Badge label={badge.label} variant={badge.variant} size="sm" />
            </View>
            <Text style={styles.visitDate}>
              {visitDate.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {appointment.startTime.slice(0, 5)}
            </Text>
            {appointment.reasonForVisit ? <Text style={styles.visitReason}>{appointment.reasonForVisit}</Text> : null}
          </Card>
        );
      })}

      {/* Quick Action Navigation Grid */}
      <Text style={styles.sectionHeading}>Quick Services</Text>

      <View style={styles.servicesGrid}>
        <Card
          variant="default"
          padding="lg"
          onPress={() => navigation.navigate('Doctors')}
          style={styles.serviceCard}
        >
          <View style={styles.iconCircle}>
            <AppIcon name="doctors" size={20} color={colors.primary} />
          </View>
          <Text style={styles.serviceTitle}>Find Doctors</Text>
          <Text style={styles.serviceDesc}>
            Search verified specialists and check fees
          </Text>
        </Card>

        <Card
          variant="default"
          padding="lg"
          onPress={() => navigation.navigate('Appointments')}
          style={styles.serviceCard}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.doctorRole.badgeBg }]}>
            <AppIcon name="calendar" size={20} color={colors.secondary} />
          </View>
          <Text style={styles.serviceTitle}>My Visits</Text>
          <Text style={styles.serviceDesc}>
            Scheduled teleconsultations and records
          </Text>
        </Card>
      </View>

      {/* Prescriptions Quick Access */}
      <Card
        variant="elevated"
        padding="lg"
        onPress={() => setPrescriptionModalVisible(true)}
        style={styles.prescriptionCard}
      >
        <View style={styles.prescriptionCardInner}>
          <View style={[styles.iconCircle, styles.rxIconCircle]}>
            <Text style={styles.rxSymbolLarge}>℞</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.prescriptionCardTitle}>My Prescriptions</Text>
            <Text style={styles.prescriptionCardDesc}>
              View all official digital prescriptions from your doctors
            </Text>
          </View>
          <AppIcon name="chevron" size={16} color={colors.primary} />
        </View>
      </Card>

      {/* Prescription History Modal */}
      <PatientPrescriptionHistoryModal
        visible={prescriptionModalVisible}
        onClose={() => setPrescriptionModalVisible(false)}
      />

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingTop: spacing.section,
    paddingBottom: spacing.xxxl,
  },
  sectionHeading: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  metricsRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
  metricCard: { flex: 1 },
  metricValue: { fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, color: colors.primary },
  metricLabel: { fontSize: typography.sizes.xs, color: colors.text.secondary, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  viewAll: { color: colors.primary, fontSize: typography.sizes.xs, fontWeight: typography.weights.semiBold, marginBottom: spacing.md },
  upcomingCard: { marginBottom: spacing.sm },
  visitHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  visitInfo: { flex: 1 },
  visitDoctor: { color: colors.text.primary, fontSize: typography.sizes.sm, fontWeight: typography.weights.bold },
  visitSpecialty: { color: colors.text.secondary, fontSize: typography.sizes.xs, marginTop: 2 },
  visitDate: { color: colors.text.secondary, fontSize: typography.sizes.xs, marginTop: spacing.sm },
  visitReason: { color: colors.text.muted, fontSize: typography.sizes.xs, marginTop: spacing.xs },
  emptyUpcoming: { color: colors.text.secondary, fontSize: typography.sizes.sm },
  servicesGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  serviceCard: {
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  serviceTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 2,
  },
  serviceDesc: {
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 16,
  },
  // Prescription quick-access card
  prescriptionCard: {
    marginBottom: spacing.xl,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  prescriptionCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rxIconCircle: {
    backgroundColor: colors.primarySubtle,
  },
  rxSymbolLarge: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
  },
  prescriptionCardTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 2,
  },
  prescriptionCardDesc: {
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 16,
  },
});
