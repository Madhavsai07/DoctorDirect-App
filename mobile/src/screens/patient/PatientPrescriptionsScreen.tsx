import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/common/AppText';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { loadPatientPrescriptions } from '../../store/slices/prescriptionSlice';
import type { Prescription } from '../../types/prescription';
import { Badge, Card, EmptyState, ErrorView, LoadingIndicator, ScreenHeader, AppIcon } from '../../components/common';
import PatientPrescriptionView from '../../components/prescription/PatientPrescriptionView';
import { colors, spacing, typography } from '../../theme';

export default function PatientPrescriptionsScreen() {
  const dispatch = useAppDispatch();
  const { patientPrescriptions, isLoading, error } = useAppSelector((state) => state.prescription);
  const [selected, setSelected] = useState<Prescription | null>(null);
  const load = useCallback(() => dispatch(loadPatientPrescriptions()), [dispatch]);

  useEffect(() => {
    void load();
  }, [load]);

  if (selected) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <TouchableOpacity style={styles.backButton} onPress={() => setSelected(null)} accessibilityRole="button">
          <AppIcon name="back" size={18} color={colors.primary} />
          <Text style={styles.backText}>All prescriptions</Text>
        </TouchableOpacity>
        <ScreenHeader title="Prescription details" subtitle="Official signed medical record" />
        <PatientPrescriptionView prescription={selected} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader title="Prescriptions" subtitle="Signed prescriptions from your completed consultations" />
      {error ? <ErrorView message={error} onRetry={() => void load()} /> : null}
      {isLoading && patientPrescriptions.length === 0 ? (
        <LoadingIndicator message="Loading prescription records…" />
      ) : patientPrescriptions.length === 0 ? (
        <EmptyState
          title="No signed prescriptions"
          message="Prescriptions issued after completed consultations will appear here."
          icon="medical"
        />
      ) : patientPrescriptions.map((prescription) => (
        <TouchableOpacity
          key={prescription.id}
          activeOpacity={0.85}
          onPress={() => setSelected(prescription)}
          accessibilityRole="button"
          accessibilityLabel={`View prescription for ${prescription.diagnosis}`}
        >
          <Card variant="default" padding="lg" style={styles.card}>
            <View style={styles.header}>
              <View style={styles.iconBox}><Text style={styles.rx}>℞</Text></View>
              <View style={styles.details}>
                <Text style={styles.diagnosis}>{prescription.diagnosis}</Text>
                <Text style={styles.doctor}>{prescription.doctorFullName} · {prescription.specializationName}</Text>
              </View>
              <Badge label="Signed" variant="success" size="sm" />
            </View>
            <Text style={styles.medicineList} numberOfLines={2}>
              {prescription.medicines.map((medicine) => medicine.name).filter(Boolean).join(', ') || 'No medicines listed'}
            </Text>
            <Text style={styles.date}>
              {prescription.slotDate || new Date(prescription.createdAt).toLocaleDateString()}
            </Text>
          </Card>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingTop: spacing.section, paddingBottom: spacing.xxxl },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.md },
  backText: { color: colors.primary, fontSize: typography.sizes.sm, fontWeight: typography.weights.semiBold },
  card: { marginBottom: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySubtle, alignItems: 'center', justifyContent: 'center' },
  rx: { color: colors.primary, fontSize: 20, fontWeight: typography.weights.bold },
  details: { flex: 1 },
  diagnosis: { color: colors.text.primary, fontSize: typography.sizes.md, fontWeight: typography.weights.bold },
  doctor: { color: colors.text.secondary, fontSize: typography.sizes.xs, marginTop: 2 },
  medicineList: { color: colors.text.secondary, fontSize: typography.sizes.sm, marginTop: spacing.md },
  date: { color: colors.text.muted, fontSize: typography.sizes.xs, marginTop: spacing.sm },
});
