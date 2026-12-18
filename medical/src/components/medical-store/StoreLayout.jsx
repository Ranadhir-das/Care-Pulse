import React from 'react';
import { Outlet } from 'react-router-dom';
import StoreSidebar from './StoreSidebar';

export default function StoreLayout() {
  return (
    <div className="cp-portal-shell cp-portal-shell--store">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>
      <StoreSidebar />
      <main id="main-content" className="cp-portal-main">
        <Outlet />
      </main>
    </div>
  );
}
