"use client";

import { AuthGuardComponent } from "../../components/layout/AuthGuardComponent";

function DashboardPage() {
  return (
    <div>
      <h1>Dashboard</h1>
      <p>This page is protected.</p>
    </div>
  );
}

export default AuthGuardComponent(DashboardPage);
