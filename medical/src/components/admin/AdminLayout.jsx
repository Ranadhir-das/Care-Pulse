import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Stethoscope,
  CalendarCheck,
  Users,
  Plus,
} from 'lucide-react';
import { api } from '../../api/client';
import PortalShell from '../shared/PortalShell';

const ROUTE_TITLES = {
  '/admin': 'Dashboard Overview',
  '/admin/clinics': 'Clinics & Pharmacies',
  '/admin/doctors': 'All Visiting Doctors',
  '/admin/bookings': 'Bookings & Inquiries',
  '/admin/users': 'Users Directory',
};

export default function AdminLayout() {
  const [badges, setBadges] = useState({ pendingClinics: 0, openInquiries: 0 });

  useEffect(() => {
    let active = true;
    api
      .get('/api/admin/overview')
      .then((res) => {
        if (!active || !res?.counts) return;
        setBadges({
          pendingClinics: Number(res.counts.pending_clinics || 0),
          openInquiries: Number(res.counts.open_inquiries || 0),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const sections = [
    {
      label: 'Overview',
      items: [{ name: 'Dashboard', path: '/admin', icon: LayoutDashboard }],
    },
    {
      label: 'Network',
      items: [
        {
          name: 'Clinics & Pharmacies',
          path: '/admin/clinics',
          icon: Building2,
          badge: badges.pendingClinics,
        },
        { name: 'Visiting Doctors', path: '/admin/doctors', icon: Stethoscope },
      ],
    },
    {
      label: 'Operations',
      items: [
        {
          name: 'Bookings & Inquiries',
          path: '/admin/bookings',
          icon: CalendarCheck,
          badge: badges.openInquiries,
        },
        { name: 'Users Directory', path: '/admin/users', icon: Users },
      ],
    },
  ];

  return (
    <PortalShell
      portalTone="admin"
      roleLabel="Admin"
      brandSubtitle="Platform Control"
      homePath="/admin"
      routeTitles={ROUTE_TITLES}
      sections={sections}
      topBarAction={{ label: 'Add Clinic', path: '/admin/clinics?add=1', icon: Plus }}
      logoutMessage="Signed out of Admin Portal."
    />
  );
}
