import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const hexToRgb = (hex = '#2563eb') => {
  const clean = String(hex).replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [37, 99, 235];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
};

const formatDateReadable = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export function buildPrescriptionDoc(rx) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const pharmacy = rx.pharmacy_snapshot || {};
  const doctor = rx.doctor_snapshot || {};
  const patient = rx.patient_snapshot || {};
  const vitals = rx.vitals || {};
  const meds = Array.isArray(rx.medications) ? rx.medications : [];

  const accent = hexToRgb(pharmacy.rx_accent_color || '#2563eb');

  // Top pharmacy-branded color strip
  doc.setFillColor(...accent);
  doc.rect(0, 0, pageWidth, 6, 'F');

  // Left: Pharmacy Custom Letterhead
  let y = 16;
  doc.setTextColor(...accent);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(pharmacy.store_name || 'CarePulse Partner Pharmacy', margin, y);

  y += 5.5;
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (pharmacy.rx_tagline) {
    doc.text(pharmacy.rx_tagline, margin, y);
    y += 4.5;
  }

  const addressParts = [pharmacy.address, pharmacy.city, pharmacy.pincode].filter(Boolean).join(', ');
  if (addressParts) {
    doc.text(addressParts, margin, y);
    y += 4.2;
  }

  const contactBits = [
    pharmacy.contact_info ? `Phone: ${pharmacy.contact_info}` : null,
    pharmacy.license_no ? `License: ${pharmacy.license_no}` : null,
  ].filter(Boolean);
  if (contactBits.length > 0) {
    doc.text(contactBits.join('  |  '), margin, y);
    y += 4.2;
  }

  if (pharmacy.rx_header_note) {
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pharmacy.rx_header_note, margin, y);
    y += 4.2;
  }

  // Right: Auto-populated Doctor Block (from Patient's Booking!)
  let docY = 16;
  const rightX = pageWidth - margin;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Dr. ${doctor.name || 'Specialist'}`, rightX, docY, { align: 'right' });

  docY += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(37, 99, 235);
  doc.text(
    [doctor.qualification, doctor.specialization].filter(Boolean).join(' · ') || 'Medical Specialist',
    rightX,
    docY,
    { align: 'right' }
  );

  if (doctor.registration_no) {
    docY += 4.5;
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.5);
    doc.text(`Reg. No: ${doctor.registration_no}`, rightX, docY, { align: 'right' });
  }

  docY += 5;
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8.5);
  doc.text(`Rx No: ${rx.rx_number || '—'}`, rightX, docY, { align: 'right' });

  y = Math.max(y, docY) + 4;

  // Divider line
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Patient Details Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 18, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Patient: ${patient.name || '—'}`, margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const demoLine = [
    patient.age ? `Age: ${patient.age} yrs` : null,
    patient.gender ? `Gender: ${patient.gender}` : null,
    patient.phone ? `Phone: ${patient.phone}` : null,
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(demoLine || 'Patient Profile', margin + 4, y + 13);

  doc.text(`Visit Date: ${formatDateReadable(patient.visit_date || rx.created_at)}`, rightX - 4, y + 6.5, {
    align: 'right',
  });
  const tokenLine = [
    patient.booking_code ? `Ref: ${patient.booking_code}` : null,
    patient.token_number ? `Token #${patient.token_number}` : null,
  ]
    .filter(Boolean)
    .join('  ·  ');
  if (tokenLine) {
    doc.text(tokenLine, rightX - 4, y + 13, { align: 'right' });
  }

  y += 23;

  // Optional Vitals Strip
  const vitalEntries = [
    vitals.bp ? `BP: ${vitals.bp}` : null,
    vitals.pulse ? `Pulse: ${vitals.pulse}` : null,
    vitals.temp ? `Temp: ${vitals.temp}` : null,
    vitals.weight ? `Weight: ${vitals.weight}` : null,
    vitals.spo2 ? `SpO2: ${vitals.spo2}` : null,
  ].filter(Boolean);

  if (vitalEntries.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...accent);
    doc.text('VITALS:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(vitalEntries.join('    ·    '), margin + 18, y);
    y += 7;
  }

  // Chief Complaints & Diagnosis
  if (rx.chief_complaints) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Chief Complaints:', margin, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(rx.chief_complaints, pageWidth - margin * 2 - 34);
    doc.text(lines, margin + 34, y);
    y += Math.max(6, lines.length * 4.5 + 2);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Diagnosis:', margin, y);
  doc.setFont('helvetica', 'normal');
  const diagLines = doc.splitTextToSize(rx.diagnosis || '—', pageWidth - margin * 2 - 22);
  doc.text(diagLines, margin + 22, y);
  y += Math.max(8, diagLines.length * 4.8 + 4);

  // Rx Symbol + Medications Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...accent);
  doc.text('Rx', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['#', 'Medicine Name', 'Dosage', 'Frequency', 'Duration', 'Instructions']],
    body: meds.map((m, idx) => [
      idx + 1,
      m.name || '—',
      m.dosage || '—',
      m.frequency || '—',
      m.duration || '—',
      [m.timing, m.notes].filter(Boolean).join(' · ') || '—',
    ]),
    headStyles: {
      fillColor: accent,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [248, 251, 255],
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 48, fontStyle: 'bold' },
    },
  });

  y = (doc.lastAutoTable?.finalY || y + 20) + 8;

  // Lab Tests / Advice / Follow-up
  if (rx.lab_tests) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Recommended Tests / Investigations:', margin, y);
    y += 4.8;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const labLines = doc.splitTextToSize(rx.lab_tests, pageWidth - margin * 2);
    doc.text(labLines, margin, y);
    y += labLines.length * 4.5 + 4;
  }

  if (rx.advice) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Clinical Advice & Precautions:', margin, y);
    y += 4.8;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const adviceLines = doc.splitTextToSize(rx.advice, pageWidth - margin * 2);
    doc.text(adviceLines, margin, y);
    y += adviceLines.length * 4.5 + 4;
  }

  if (rx.follow_up_date) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...accent);
    doc.text(`Next Follow-up Date: ${formatDateReadable(rx.follow_up_date)}`, margin, y);
    y += 8;
  }

  // Signature area & Pharmacy Footer pinned near bottom
  const footerTop = Math.max(y + 12, pageHeight - 36);
  doc.setDrawColor(148, 163, 184);
  doc.line(pageWidth - margin - 55, footerTop, pageWidth - margin, footerTop);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Dr. ${doctor.name || ''}`, pageWidth - margin, footerTop + 5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(doctor.specialization || 'Authorized Clinician', pageWidth - margin, footerTop + 9.5, {
    align: 'right',
  });

  // Custom Pharmacy Footer Banner
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 18, pageWidth - margin, pageHeight - 18);
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  if (pharmacy.rx_footer_note) {
    const fLines = doc.splitTextToSize(pharmacy.rx_footer_note, pageWidth - margin * 2);
    doc.text(fLines, margin, pageHeight - 13);
  }
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Issued via CarePulse · ${pharmacy.store_name || ''}`,
    pageWidth - margin,
    pageHeight - 6,
    { align: 'right' }
  );

  return doc;
}

export function downloadPrescriptionPdf(rx) {
  const doc = buildPrescriptionDoc(rx);
  const safeCode = (rx.rx_number || `prescription-${rx.id || 'rx'}`).replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`${safeCode}.pdf`);
}

export function openPrescriptionPdfPreview(rx) {
  const doc = buildPrescriptionDoc(rx);
  const blobUrl = doc.output('bloburl');
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
}
