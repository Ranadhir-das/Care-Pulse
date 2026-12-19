import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  CalendarCheck,
  Stethoscope,
  FileText,
  MapPin,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import PortalShell from '../shared/PortalShell';

const ROUTE_TITLES = {
  '/clinic': 'Clinic Dashboard',
  '/clinic/bookings': 'Bookings Queue & Follow-Ups',
  '/clinic/doctors': 'Doctors & Chambers',
  '/clinic/prescriptions': 'Prescription Desk (PDF & WhatsApp)',
  '/clinic/settings': 'Clinic Location & Rx Pad',
};

export default function ClinicLayout() {
  const { user } = useAuth();
  const [queueCount, setQueueCount] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get('/api/clinic/dashboard')
      .then((res) => {
        if (active && res?.stats) setQueueCount(Number(res.stats.upcomingBookings || 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const clinicName = user?.clinic?.name || user?.name || 'Clinic Portal';

  const sections = [
    {
      label: 'Daily Operations',
      items: [
        { name: 'Dashboard', path: '/clinic', icon: LayoutDashboard },
        { name: 'Bookings Queue', path: '/clinic/bookings', icon: CalendarCheck, badge: queueCount },
        { name: 'Prescription Desk', path: '/clinic/prescriptions', icon: FileText },
      ],
    },
    {
      label: 'Clinic Setup',
      items: [
        { name: 'Doctors & Chambers', path: '/clinic/doctors', icon: Stethoscope },
        { name: 'Location & Rx Pad', path: '/clinic/settings', icon: MapPin },
      ],
    },
  ];

  return (
    <PortalShell
      portalTone="store"
      roleLabel={clinicName}
      brandSubtitle="Clinic / Pharmacy"
      homePath="/clinic"
      routeTitles={ROUTE_TITLES}
      sections={sections}
      topBarAction={{ label: 'Write PDF Rx', path: '/clinic/prescriptions', icon: FileText }}
      profileName={clinicName}
      profileSubtitle={user?.email}
      logoutMessage="Signed out of Clinic Portal."
    />
  );
}
