import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Store,
  Stethoscope,
  Link2,
  CalendarCheck,
  Shield,
  Users,
  Plus,
} from 'lucide-react';
import { api } from '../../api/client';
import PortalShell from '../shared/PortalShell';

const ROUTE_TITLES = {
  '/admin': 'Dashboard Overview',
  '/admin/stores': 'Partner Pharmacies',
  '/admin/doctors': 'Doctors Directory',
  '/admin/link-doctor': 'Chamber Schedules',
  '/admin/bookings': 'Bookings & Inquiries',
  '/admin/users': 'Users & Roles',
  '/admin/patients': 'Patient Records',
};

export default function AdminLayout() {
  const [badges, setBadges] = useState({ pendingStores: 0, openInquiries: 0 });

  useEffect(() => {
    let active = true;
    api
      .get('/api/super-admin/overview')
      .then((res) => {
        if (!active || !res?.counts) return;
        setBadges({
          pendingStores: Number(res.counts.pending_stores || 0),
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
      label: 'Clinical Network',
      items: [
        {
          name: 'Pharmacies',
          path: '/admin/stores',
          icon: Store,
          badge: badges.pendingStores,
        },
        { name: 'Doctors', path: '/admin/doctors', icon: Stethoscope },
        { name: 'Chamber Schedules', path: '/admin/link-doctor', icon: Link2 },
      ],
    },
    {
      label: 'Operations & Access',
      items: [
        {
          name: 'Bookings & Inquiries',
          path: '/admin/bookings',
          icon: CalendarCheck,
          badge: badges.openInquiries,
        },
        { name: 'Users & Roles', path: '/admin/users', icon: Shield },
        { name: 'Patient Records', path: '/admin/patients', icon: Users },
      ],
    },
  ];

  return (
    <PortalShell
      portalTone="admin"
      roleLabel="Super Admin"
      brandSubtitle="Platform Control"
      homePath="/admin"
      routeTitles={ROUTE_TITLES}
      sections={sections}
      topBarAction={{ label: 'Add Pharmacy', path: '/admin/stores', icon: Plus }}
      logoutMessage="Signed out of Super Admin Portal."
    />
  );
}
