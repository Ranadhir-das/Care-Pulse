import React from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { PatientHomeView } from '@/src/components/PatientHomeView';
import { ClinicQueueView } from '@/src/components/ClinicQueueView';

export default function IndexTab() {
  const { isClinic } = useAuth();
  return isClinic ? <ClinicQueueView /> : <PatientHomeView />;
}
