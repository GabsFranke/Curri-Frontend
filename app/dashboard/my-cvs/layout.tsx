"use client";

import React from "react";
import CVViewManager from "@/components/features/cv-view/CVViewManager";

interface LayoutProps {
  children: React.ReactNode;
}

const MyCvsLayout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <>
      <CVViewManager />
      {children}
    </>
  );
};

export default MyCvsLayout;
