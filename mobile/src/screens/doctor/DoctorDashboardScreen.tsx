import React, { useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Text } from '../../components/common/AppText';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { loadDoctorAppointments } from '../../store/slices/appointmentSlice';
import type { Appointment } from '../../types/appointment';
import { colors, spacing, typography } from '../../theme';
import {
  ScreenHeader,
  Card,
  AppIcon,
  Badge,
  ErrorView,
  LoadingIndicator,
} from '../../components/common';

function appointmentDateTime(appointment: Appointment): Date {
  return new Date(`${appointment.date}T${appointment.startTime}`);
}

export default function DoctorDashboardScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { doctorAppointments, isLoadingDoctor, error } = useAppSelector((state) => state.appointment);
  const load = useCallback(() => dispatch(loadDoctorAppointments('all')), [dispatch]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const rawFirst = user?.firstName ?? 'Doctor';
  const rawLast = user?.lastName ?? '';
  const cleanFirst = rawFirst.replace(/^Dr\.?\s*/i, '');
  const doctorDisplayName = `Dr. ${cleanFirst} ${rawLast}`.trim();

  const specialtySubtitle = user?.specialization
    ? `${user.specialization} • Clinical Workspace`
    : 'Clinical Workspace';
  const now = new Date();
  const upcoming = doctorAppointments
    .filter((appointment) =>
      ['booked', 'confirmed', 'in_progress'].includes(appointment.status) &&
      (appointment.status === 'in_progress' || appointmentDateTime(appointment) >= now)
    )
    .sort((a, b) => appointmentDateTime(a).getTime() - appointmentDateTime(b).getTime());
  const completedCount = doctorAppointments.filter((appointment) => appointment.status === 'completed').length;
  const recentCompleted = doctorAppointments
    .filter((appointment) => appointment.status === 'completed')
    .sort((a, b) => appointmentDateTime(b).getTime() - appointmentDateTime(a).getTime())
    .slice(0, 3);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader
        title={doctorDisplayName}
        subtitle={specialtySubtitle}
        badgeLabel="Doctor"
        badgeVariant="doctor"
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
        <TouchableOpacity onPress={() => navigation.navigate('DoctorAppointments')} accessibilityRole="button">
          <Text style={styles.viewAll}>View queue</Text>
        </TouchableOpacity>
      </View>
      {isLoadingDoctor && doctorAppointments.length === 0 ? (
        <LoadingIndicator message="Loading your appointments…" />
      ) : error && doctorAppointments.length === 0 ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : upcoming.length === 0 ? (
        <Card variant="default" padding="lg" style={styles.upcomingCard}>
          <Text style={styles.emptyUpcoming}>No upcoming visits are scheduled.</Text>
        </Card>
      ) : upcoming.slice(0, 3).map((appointment) => (
        <Card key={appointment.id} variant="default" padding="md" style={styles.upcomingCard}>
          <View style={styles.visitHeader}>
            <View style={styles.visitInfo}>
              <Text style={styles.visitPatient}>{appointment.patientFullName}</Text>
              <Text style={styles.visitDate}>
                {appointmentDateTime(appointment).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {appointment.startTime.slice(0, 5)}
              </Text>
            </View>
            <Badge
              label={appointment.status === 'confirmed' ? 'Confirmed' : appointment.status === 'in_progress' ? 'In progress' : 'Pending'}
              variant={appointment.status === 'confirmed' ? 'success' : appointment.status === 'in_progress' ? 'info' : 'warning'}
              size="sm"
            />
          </View>
          {appointment.reasonForVisit ? <Text style={styles.visitReason}>{appointment.reasonForVisit}</Text> : null}
        </Card>
      ))}

      <View style={[styles.sectionHeader, styles.completedHeader]}>
        <Text style={styles.sectionHeading}>Recently completed</Text>
        <TouchableOpacity onPress={() => navigation.navigate('DoctorPrescriptions')} accessibilityRole="button">
          <Text style={styles.viewAll}>Prescriptions</Text>
        </TouchableOpacity>
      </View>
      {recentCompleted.length === 0 ? (
        <Card variant="default" padding="lg" style={styles.upcomingCard}>
          <Text style={styles.emptyUpcoming}>Completed visits will appear here.</Text>
        </Card>
      ) : recentCompleted.map((appointment) => (
        <Card
          key={appointment.id}
          variant="default"
          padding="md"
          style={styles.upcomingCard}
          onPress={() => navigation.navigate('DoctorPrescriptions')}
        >
          <View style={styles.visitHeader}>
            <View style={styles.visitInfo}>
              <Text style={styles.visitPatient}>{appointment.patientFullName}</Text>
              <Text style={styles.visitDate}>
                {appointmentDateTime(appointment).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {appointment.startTime.slice(0, 5)}
              </Text>
            </View>
            <Badge label="Completed" variant="success" size="sm" />
          </View>
          {appointment.reasonForVisit ? <Text style={styles.visitReason}>{appointment.reasonForVisit}</Text> : null}
        </Card>
      ))}

      {/* Quick Navigation Cards */}
      <Text style={styles.sectionHeading}>Clinic Actions</Text>
      <View style={styles.cardList}>
        <Card
          variant="default"
          padding="lg"
          onPress={() => navigation.navigate('DoctorAppointments')}
          style={styles.actionCard}
        >
          <View style={styles.actionIconRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.doctorRole.badgeBg }]}>
              <AppIcon name="calendar" size={20} color={colors.secondary} />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionTitle}>Consultation Queue</Text>
              <Text style={styles.actionSubtitle}>
                Review and manage your patient appointments
              </Text>
            </View>
            <AppIcon name="chevron" size={16} color={colors.text.muted} />
          </View>
        </Card>

        <Card
          variant="default"
          padding="lg"
          onPress={() => navigation.navigate('DoctorAvailability')}
          style={styles.actionCard}
        >
          <View style={styles.actionIconRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primarySubtle }]}>
              <AppIcon name="clock" size={20} color={colors.primary} />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionTitle}>Availability & Slots</Text>
              <Text style={styles.actionSubtitle}>
                Manage weekly hours, date overrides, and booking slots
              </Text>
            </View>
            <AppIcon name="chevron" size={16} color={colors.text.muted} />
          </View>
        </Card>
      </View>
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
  completedHeader: { marginTop: spacing.lg },
  viewAll: { color: colors.primary, fontSize: typography.sizes.xs, fontWeight: typography.weights.semiBold, marginBottom: spacing.md },
  upcomingCard: { marginBottom: spacing.sm },
  visitHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  visitInfo: { flex: 1 },
  visitPatient: { color: colors.text.primary, fontSize: typography.sizes.sm, fontWeight: typography.weights.bold },
  visitDate: { color: colors.text.secondary, fontSize: typography.sizes.xs, marginTop: 3 },
  visitReason: { color: colors.text.muted, fontSize: typography.sizes.xs, marginTop: spacing.xs },
  emptyUpcoming: { color: colors.text.secondary, fontSize: typography.sizes.sm },
  cardList: {
    gap: spacing.md,
  },
  actionCard: {
    marginBottom: spacing.xs,
  },
  actionIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  actionTextCol: {
    flex: 1,
  },
  actionTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 2,
  },
  actionSubtitle: {
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 16,
  },
});
