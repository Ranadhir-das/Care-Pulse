import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  MapPin,
  Stethoscope,
  CalendarCheck,
  FileText,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import PortalShell from '../shared/PortalShell';

const ROUTE_TITLES = {
  '/pharmacy': 'Dashboard Overview',
  '/pharmacy/bookings': 'Incoming Bookings Queue',
  '/pharmacy/doctors': 'Doctors & Chamber Timing',
  '/pharmacy/prescriptions': 'Prescription Desk (PDF)',
  '/pharmacy/location': 'Location & Rx Letterhead',
};

export default function PharmacyLayout() {
  const { user } = useAuth();
  const [queueCount, setQueueCount] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get('/api/pharmacy/me')
      .then((res) => {
        if (!active || !res?.stats) return;
        setQueueCount(Number(res.stats.upcomingBookings || 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const storeName = user?.pharmacy?.store_name?.trim() || user?.name || 'Pharmacy';

  const sections = [
    {
      label: 'Workspace',
      items: [
        { name: 'Dashboard', path: '/pharmacy', icon: LayoutDashboard },
        {
          name: 'Bookings Queue',
          path: '/pharmacy/bookings',
          icon: CalendarCheck,
          badge: queueCount,
        },
        { name: 'Prescription Desk', path: '/pharmacy/prescriptions', icon: FileText },
      ],
    },
    {
      label: 'Chamber Setup',
      items: [
        { name: 'Doctors & Timing', path: '/pharmacy/doctors', icon: Stethoscope },
        { name: 'Location & Rx Pad', path: '/pharmacy/location', icon: MapPin },
      ],
    },
  ];

  return (
    <PortalShell
      portalTone="store"
      roleLabel={storeName}
      brandSubtitle="Pharmacy Portal"
      homePath="/pharmacy"
      routeTitles={ROUTE_TITLES}
      sections={sections}
      topBarAction={{ label: 'Write PDF Rx', path: '/pharmacy/prescriptions', icon: FileText }}
      profileName={storeName}
      profileSubtitle={user?.email}
      logoutMessage="Signed out of Pharmacy Portal."
    />
  );
}
