"use client";

import React from "react";

interface LayoutProps {
  children: React.ReactNode;
}

const MyCvsLayout: React.FC<LayoutProps> = ({ children }) => {
  return <>{children}</>;
};

export default MyCvsLayout;
