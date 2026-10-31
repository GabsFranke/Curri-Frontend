"use client";

import React from "react";
import NewTemplateView from "@/components/dashboard/templates/new/NewTemplateView";

/**
 * The New template page: `/dashboard/cv-templates/new`. A static segment, so
 * it is never read as the workspace of a template with the id "new".
 */
const NewTemplatePage: React.FC = () => <NewTemplateView />;

export default NewTemplatePage;
