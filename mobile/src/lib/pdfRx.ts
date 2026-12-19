import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { Prescription } from '@/src/types';
import { formatDateNice } from './format';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrescriptionHtml(rx: Prescription): string {
  const clinic = rx.clinic_snapshot || {};
  const doctor = rx.doctor_snapshot || {};
  const patient = rx.patient_snapshot || {};
  const accent = clinic.rx_accent_color || '#2563eb';
  const vitalsEntries = Object.entries(rx.vitals || {}).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim() !== ''
  );

  const medsRows = (rx.medications || [])
    .map(
      (m, idx) => `
      <tr>
        <td style="font-weight:600;">${idx + 1}. ${escapeHtml(m.name)}</td>
        <td>${escapeHtml(m.dosage || '—')}</td>
        <td>${escapeHtml(m.frequency || '—')}</td>
        <td>${escapeHtml(m.duration || '—')}</td>
        <td>${escapeHtml(m.timing || m.instructions || '—')}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 28px;
      background: #ffffff;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      border-bottom: 3px solid ${escapeHtml(accent)};
      padding-bottom: 14px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .clinic-name { font-size: 22px; font-weight: 800; color: ${escapeHtml(accent)}; margin: 0 0 4px; }
    .muted { color: #475569; font-size: 12px; margin: 2px 0; }
    .rx-badge {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: ${escapeHtml(accent)};
      padding: 6px 12px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 12px;
      text-align: right;
    }
    .grid {
      display: flex;
      justify-content: space-between;
      gap: 14px;
      background: #f8fbff;
      border: 1px solid #dbeafe;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 16px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
      margin: 14px 0 6px;
    }
    .vitals {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }
    .vital-chip {
      background: #eff6ff;
      border: 1px solid #dbeafe;
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
    }
    th {
      background: #eff6ff;
      color: #1e3a8a;
      text-align: left;
      padding: 9px 10px;
      font-size: 11.5px;
      border-bottom: 1.5px solid #bfdbfe;
    }
    td {
      padding: 9px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    .box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      margin-top: 6px;
    }
    .followup {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      padding: 10px 12px;
      margin-top: 14px;
      color: #92400e;
    }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="clinic-name">${escapeHtml(clinic.name || 'CarePulse Clinic')}</h1>
      ${clinic.rx_tagline ? `<div class="muted">${escapeHtml(clinic.rx_tagline)}</div>` : ''}
      <div class="muted">${escapeHtml(clinic.address || '')}${clinic.city ? `, ${escapeHtml(clinic.city)}` : ''}</div>
      <div class="muted">Phone: ${escapeHtml(clinic.phone || '—')}${clinic.license_no ? ` · Reg: ${escapeHtml(clinic.license_no)}` : ''}</div>
    </div>
    <div class="rx-badge">
      <div>${escapeHtml(rx.rx_number)}</div>
      <div style="font-weight:500;color:#475569;margin-top:2px;">Date: ${escapeHtml(
        formatDateNice(patient.visit_date || rx.created_at?.slice(0, 10))
      )}</div>
    </div>
  </div>

  <div class="grid">
    <div>
      <div style="font-weight:700;font-size:14px;">Dr. ${escapeHtml(doctor.name || 'Doctor')}</div>
      <div class="muted">${escapeHtml(doctor.qualification || '')} · ${escapeHtml(doctor.specialization || '')}</div>
      ${doctor.registration_no ? `<div class="muted">Reg. No: ${escapeHtml(doctor.registration_no)}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="font-weight:700;font-size:14px;">${escapeHtml(patient.name || 'Patient')}</div>
      <div class="muted">
        ${patient.age ? `${escapeHtml(patient.age)} yrs` : ''}${patient.gender ? ` · ${escapeHtml(patient.gender)}` : ''}
      </div>
      <div class="muted">Phone: ${escapeHtml(patient.phone || '—')}${
        patient.token_number ? ` · Token #${escapeHtml(patient.token_number)}` : ''
      }</div>
    </div>
  </div>

  ${
    vitalsEntries.length > 0
      ? `<div class="section-title">Vitals</div>
         <div class="vitals">
           ${vitalsEntries
             .map(
               ([k, v]) =>
                 `<span class="vital-chip"><strong>${escapeHtml(k.toUpperCase())}:</strong> ${escapeHtml(v)}</span>`
             )
             .join('')}
         </div>`
      : ''
  }

  ${
    rx.symptoms || rx.diagnosis
      ? `<div class="box">
          ${rx.symptoms ? `<div><strong>Symptoms:</strong> ${escapeHtml(rx.symptoms)}</div>` : ''}
          ${rx.diagnosis ? `<div style="margin-top:4px;"><strong>Diagnosis:</strong> ${escapeHtml(rx.diagnosis)}</div>` : ''}
         </div>`
      : ''
  }

  <div class="section-title">Rx · Prescribed Medicines</div>
  <table>
    <thead>
      <tr>
        <th>Medicine</th>
        <th>Dosage</th>
        <th>Frequency</th>
        <th>Duration</th>
        <th>Instructions</th>
      </tr>
    </thead>
    <tbody>
      ${medsRows || '<tr><td colspan="5">No medicines listed.</td></tr>'}
    </tbody>
  </table>

  ${rx.lab_tests ? `<div class="section-title">Recommended Lab Tests</div><div class="box">${escapeHtml(rx.lab_tests)}</div>` : ''}
  ${rx.advice ? `<div class="section-title">Doctor Advice</div><div class="box">${escapeHtml(rx.advice)}</div>` : ''}

  ${
    rx.follow_up_date
      ? `<div class="followup">
           <strong>Next Follow-Up Visit:</strong> ${escapeHtml(formatDateNice(rx.follow_up_date))}
           ${rx.follow_up_note ? ` — ${escapeHtml(rx.follow_up_note)}` : ''}
         </div>`
      : ''
  }

  <div class="footer">
    <div>${escapeHtml(clinic.rx_footer_note || 'Generated digitally via CarePulse Health Platform')}</div>
    <div style="text-align:right;">
      <div style="font-weight:700;color:#0f172a;">Dr. ${escapeHtml(doctor.name || '')}</div>
      <div>Digitally Signed</div>
    </div>
  </div>
</body>
</html>`;
}

export async function sharePrescriptionPdf(rx: Prescription): Promise<void> {
  const html = buildPrescriptionHtml(rx);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `CarePulse Prescription ${rx.rx_number}`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ html });
  }
}

export async function printPrescriptionDirect(rx: Prescription): Promise<void> {
  const html = buildPrescriptionHtml(rx);
  await Print.printAsync({ html });
}
