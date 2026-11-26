import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { Prescription } from '../../types/prescription';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

export async function exportPrescriptionPdf(prescription: Prescription): Promise<void> {
  const date = prescription.slotDate
    ? new Date(`${prescription.slotDate}T12:00:00`).toLocaleDateString()
    : '';
  const medicines = prescription.medicines.map((medicine, index) => `
    <tr>
      <td>${index + 1}. ${escapeHtml(medicine.name)}</td>
      <td>${escapeHtml(medicine.dosage)}</td>
      <td>${escapeHtml(medicine.frequency)}</td>
      <td>${escapeHtml(medicine.duration)}</td>
      <td>${escapeHtml(medicine.instructions)}</td>
    </tr>
  `).join('');
  const html = `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>DoctorDirect prescription</title>
        <style>
          body { margin: 0; padding: 32px; color: #172033; font: 14px/1.5 Arial, sans-serif; }
          main { max-width: 800px; margin: auto; }
          header { border-bottom: 2px solid #1e40af; padding-bottom: 16px; }
          h1 { margin: 0 0 4px; color: #1e40af; font-size: 24px; }
          h2 { margin: 24px 0 8px; font-size: 16px; }
          p { margin: 5px 0; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 8px 6px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; }
          th { background: #eff6ff; }
          footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #cbd5e1; color: #64748b; font-size: 12px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body><main>
        <header><h1>Digital Prescription</h1><p>DoctorDirect · Digitally signed medical record</p></header>
        <h2>Doctor and consultation</h2>
        <p><strong>Doctor:</strong> ${escapeHtml(prescription.doctorFullName)}</p>
        <p><strong>Specialization:</strong> ${escapeHtml(prescription.specializationName)}</p>
        ${date ? `<p><strong>Consultation date:</strong> ${escapeHtml(date)}</p>` : ''}
        <h2>Diagnosis</h2><p>${escapeHtml(prescription.diagnosis)}</p>
        <h2>Prescribed medicines</h2>
        <table>
          <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead>
          <tbody>${medicines || '<tr><td colspan="5">No medicines listed.</td></tr>'}</tbody>
        </table>
        ${prescription.generalAdvice ? `<h2>Doctor's advice</h2><p>${escapeHtml(prescription.generalAdvice)}</p>` : ''}
        <footer>${prescription.signedAt ? `Signed on ${escapeHtml(new Date(prescription.signedAt).toLocaleString())}. ` : ''}Verified by DoctorDirect.</footer>
      </main></body>
    </html>`;

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('PDF created, but file sharing is unavailable on this device.');
  }
  await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
}
