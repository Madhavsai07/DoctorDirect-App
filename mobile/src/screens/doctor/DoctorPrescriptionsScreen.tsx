import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/common/AppText';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DoctorAppointmentStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { loadDoctorAppointments } from '../../store/slices/appointmentSlice';
import { Badge, Card, EmptyState, ErrorView, LoadingIndicator, ScreenHeader, AppIcon } from '../../components/common';
import { colors, spacing, typography } from '../../theme';
import { formatTime } from '../../types/doctor';
import { fetchConsultationByAppointmentApi } from '../../services/consultations/consultationService';
import { fetchPrescriptionByConsultationApi } from '../../services/prescription/prescriptionService';
import { normalizePrescription, type Prescription } from '../../types/prescription';
import { normalizeConsultation, type Consultation, type RawConsultation } from '../../types/consultation';
import { getApiErrorMessage } from '../../utils/apiError';

type Props = NativeStackScreenProps<DoctorAppointmentStackParamList, 'DoctorPrescriptionsList'>;

type PrescriptionSummary =
  | { kind: 'ready'; prescription: Prescription }
  | { kind: 'none' }
  | { kind: 'consultation-unavailable' }
  | { kind: 'error'; message: string };

function responseStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = error.response;
    if (typeof response === 'object' && response !== null && 'status' in response) {
      return typeof response.status === 'number' ? response.status : undefined;
    }
  }
  return undefined;
}

export default function DoctorPrescriptionsScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { doctorAppointments, isLoadingDoctor, error } = useAppSelector((state) => state.appointment);
  const [summaries, setSummaries] = useState<Record<string, PrescriptionSummary>>({});
  const [loadingSummaries, setLoadingSummaries] = useState(false);

  const load = useCallback(async () => {
    const result = await dispatch(loadDoctorAppointments('all'));
    if (!loadDoctorAppointments.fulfilled.match(result)) return;

    const completedVisits = result.payload.filter((appointment) => appointment.status === 'completed');
    setLoadingSummaries(true);
    try {
      const entries = await Promise.all(completedVisits.map(async (appointment) => {
        let consultation: Consultation;
        try {
          const consultationResponse = await fetchConsultationByAppointmentApi(appointment.id);
          consultation = normalizeConsultation(consultationResponse.consultation as RawConsultation);
        } catch (requestError) {
          if (responseStatus(requestError) === 404) {
            return [appointment.id, { kind: 'consultation-unavailable' } as const] as const;
          }
          return [
            appointment.id,
            {
              kind: 'error',
              message: getApiErrorMessage(requestError, 'Could not load consultation details. Pull to refresh and try again.'),
            } as const,
          ] as const;
        }

        try {
          const prescriptionResponse = await fetchPrescriptionByConsultationApi(consultation.id);
          if (!prescriptionResponse.prescription) {
            return [appointment.id, { kind: 'none' } as const] as const;
          }
          return [
            appointment.id,
            { kind: 'ready', prescription: normalizePrescription(prescriptionResponse.prescription) } as const,
          ] as const;
        } catch (requestError) {
          if (responseStatus(requestError) === 404) {
            return [appointment.id, { kind: 'none' } as const] as const;
          }
          return [
            appointment.id,
            {
              kind: 'error',
              message: getApiErrorMessage(requestError, 'Could not load prescription details. Pull to refresh and try again.'),
            } as const,
          ] as const;
        }
      }));
      setSummaries(Object.fromEntries(entries));
    } finally {
      setLoadingSummaries(false);
    }
  }, [dispatch]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const completed = doctorAppointments.filter((appointment) => appointment.status === 'completed');

  if ((isLoadingDoctor || loadingSummaries) && doctorAppointments.length === 0) {
    return <LoadingIndicator fullScreen message="Loading completed consultations…" />;
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isLoadingDoctor || loadingSummaries} onRefresh={() => void load()} />}
    >
      <ScreenHeader title="Prescriptions" subtitle="Review completed visits and manage their prescriptions" />
      {error ? <ErrorView message={error} onRetry={() => void load()} /> : null}
      {completed.length === 0 ? (
        <EmptyState
          title="No completed consultations"
          message="Prescriptions become available here after you complete a consultation."
          icon="medical"
        />
      ) : completed.map((appointment) => {
        const summary = summaries[appointment.id];
        return (
          <Card key={appointment.id} variant="default" padding="lg" style={styles.card}>
            <View style={styles.header}>
              <View style={styles.iconBox}><AppIcon name="medical" size={18} color={colors.secondary} /></View>
              <View style={styles.patient}>
                <Text style={styles.patientName}>{appointment.patientFullName}</Text>
                <Text style={styles.visitDate}>
                  {new Date(`${appointment.date}T12:00:00`).toLocaleDateString()} · {formatTime(appointment.startTime)}
                </Text>
              </View>
              <Badge label="Completed" variant="success" size="sm" />
            </View>
            {appointment.reasonForVisit ? <Text style={styles.reason}>{appointment.reasonForVisit}</Text> : null}
            {!summary ? (
              <Text style={styles.summaryMessage}>Loading prescription status…</Text>
            ) : summary.kind === 'ready' ? (
              <View style={styles.prescriptionDetails}>
                <View style={styles.prescriptionStatus}>
                  <Text style={styles.prescriptionTitle}>Prescription</Text>
                  <Badge
                    label={summary.prescription.isSigned ? 'Finalized' : 'Draft'}
                    variant={summary.prescription.isSigned ? 'success' : 'warning'}
                    size="sm"
                  />
                </View>
                {summary.prescription.diagnosis ? (
                  <Text style={styles.detailText}>Diagnosis: {summary.prescription.diagnosis}</Text>
                ) : null}
                {summary.prescription.medicines.length > 0 ? (
                  summary.prescription.medicines.map((medicine, index) => (
                    <Text key={`${medicine.name}-${index}`} style={styles.detailText}>
                      • {medicine.name} — {medicine.dosage}, {medicine.frequency}, {medicine.duration}
                    </Text>
                  ))
                ) : (
                  <Text style={styles.detailText}>No medicines listed.</Text>
                )}
                {summary.prescription.generalAdvice ? (
                  <Text style={styles.detailText}>Advice: {summary.prescription.generalAdvice}</Text>
                ) : null}
              </View>
            ) : summary.kind === 'none' ? (
              <View style={styles.prescriptionDetails}>
                <View style={styles.prescriptionStatus}>
                  <Text style={styles.prescriptionTitle}>Prescription</Text>
                  <Badge label="Not created" variant="neutral" size="sm" />
                </View>
                <Text style={styles.detailText}>No prescription is available for this completed visit.</Text>
              </View>
            ) : (
              <Text style={styles.errorMessage}>
                {summary.kind === 'error' ? summary.message : 'Consultation details are unavailable.'}
              </Text>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.openButton}
              onPress={() => navigation.navigate('DoctorConsultation', {
                appointmentId: appointment.id,
                showDocumentation: true,
              })}
            >
              <Text style={styles.openText}>Open visit & prescription</Text>
            </TouchableOpacity>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingTop: spacing.section, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.secondarySubtle, alignItems: 'center', justifyContent: 'center' },
  patient: { flex: 1 },
  patientName: { fontSize: typography.sizes.md, fontWeight: typography.weights.bold, color: colors.text.primary },
  visitDate: { fontSize: typography.sizes.xs, color: colors.text.secondary, marginTop: 3 },
  reason: { color: colors.text.secondary, fontSize: typography.sizes.sm, marginTop: spacing.md },
  prescriptionDetails: { marginTop: spacing.md, padding: spacing.md, borderRadius: spacing.borderRadius.sm, backgroundColor: colors.surfaceSubtle, gap: spacing.xs },
  prescriptionStatus: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  prescriptionTitle: { color: colors.text.primary, fontSize: typography.sizes.sm, fontWeight: typography.weights.bold },
  detailText: { color: colors.text.secondary, fontSize: typography.sizes.xs, lineHeight: 18 },
  summaryMessage: { color: colors.text.muted, fontSize: typography.sizes.xs, marginTop: spacing.md },
  errorMessage: { color: colors.status.errorText, fontSize: typography.sizes.xs, marginTop: spacing.md },
  openButton: { marginTop: spacing.md, borderRadius: spacing.borderRadius.sm, backgroundColor: colors.primary, padding: spacing.md, alignItems: 'center' },
  openText: { color: '#fff', fontSize: typography.sizes.sm, fontWeight: typography.weights.semiBold },
});
