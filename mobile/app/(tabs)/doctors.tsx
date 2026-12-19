import React from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { PatientDoctorsView } from '@/src/components/PatientDoctorsView';
import { ClinicDoctorsView } from '@/src/components/ClinicDoctorsView';

export default function DoctorsTab() {
  const { isClinic } = useAuth();
  return isClinic ? <ClinicDoctorsView /> : <PatientDoctorsView />;
}
