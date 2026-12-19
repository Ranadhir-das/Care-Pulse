import React, { useEffect, useState } from 'react';
import { CalendarCheck, FileText, User, Search } from 'lucide-react';
import { api } from '../../api/client';
import PortalShell from '../shared/PortalShell';

const ROUTE_TITLES = {
  '/dashboard': 'Health Dashboard & Follow-Ups',
  '/dashboard/prescriptions': 'My Prescriptions (PDF)',
  '/dashboard/profile': 'My Profile',
};

export default function PatientLayout() {
  const [counts, setCounts] = useState({ upcoming: 0, prescriptions: 0, followUps: 0 });

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.get('/api/appointments/my'),
      api.get('/api/patient/prescriptions'),
      api.get('/api/patient/follow-ups'),
    ]).then(([bRes, rxRes, fuRes]) => {
      if (!active) return;
      const upcoming =
        bRes.status === 'fulfilled' && Array.isArray(bRes.value)
          ? bRes.value.filter((b) => ['confirmed', 'checked_in'].includes(b.status)).length
          : 0;
      const prescriptions =
        rxRes.status === 'fulfilled' && Array.isArray(rxRes.value) ? rxRes.value.length : 0;
      const followUps =
        fuRes.status === 'fulfilled' && Array.isArray(fuRes.value)
          ? fuRes.value.filter((f) => f.status === 'upcoming').length
          : 0;
      setCounts({ upcoming, prescriptions, followUps });
    });
    return () => {
      active = false;
    };
  }, []);

  const sections = [
    {
      label: 'My Care',
      items: [
        {
          name: 'Dashboard',
          path: '/dashboard',
          icon: CalendarCheck,
          badge: counts.upcoming + counts.followUps,
        },
        {
          name: 'Prescriptions',
          path: '/dashboard/prescriptions',
          icon: FileText,
          badge: counts.prescriptions,
        },
      ],
    },
    {
      label: 'Account',
      items: [{ name: 'My Profile', path: '/dashboard/profile', icon: User }],
    },
  ];

  return (
    <PortalShell
      portalTone="patient"
      roleLabel="Patient"
      brandSubtitle="Health Hub"
      homePath="/dashboard"
      routeTitles={ROUTE_TITLES}
      sections={sections}
      primaryCta={{ label: 'Find & Book Doctor', path: '/doctors', icon: Search }}
      topBarAction={{ label: 'Find Doctor', path: '/doctors', icon: Search }}
      logoutMessage="Signed out of your patient account."
    />
  );
}
