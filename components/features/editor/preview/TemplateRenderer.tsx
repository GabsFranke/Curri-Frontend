import { Template } from "@/types/style.types";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import { registerHandlebarsHelpers } from "@/lib/handlebars-helpers";

export type PreviewContent = CvWithTemplate | Template;

/**
 * Default placeholder data for template previews
 */
export const DEFAULT_PLACEHOLDER_DATA = {
  personal_info: {
    full_name: "John Smith",
    email: "john.smith@email.com",
    phone: "(555) 123-4567",
    address: "123 Main Street, City, ST 12345",
    website: "www.johnsmith.com",
    linkedin: "linkedin.com/in/johnsmith",
  },
  summary:
    "Experienced professional with a proven track record of success in delivering high-quality solutions and driving team performance.",
  experience: [
    {
      job_title: "Senior Software Developer",
      company: "Tech Solutions Inc.",
      location: "San Francisco, CA",
      start_date: "2020-01-01",
      end_date: "Present",
      description:
        "Led development of scalable web applications using modern frameworks and cloud technologies.",
    },
    {
      job_title: "Software Developer",
      company: "StartupCorp",
      location: "Austin, TX",
      start_date: "2018-06-01",
      end_date: "2019-12-01",
      description:
        "Developed and maintained full-stack applications with focus on user experience and performance optimization.",
    },
  ],
  education: [
    {
      degree: "Bachelor of Science in Computer Science",
      school: "University of Technology",
      location: "Boston, MA",
      graduation_date: "2018-05-01",
      gpa: "3.8",
    },
  ],
  skills: [
    "JavaScript",
    "TypeScript",
    "React",
    "Node.js",
    "Python",
    "AWS",
    "Docker",
    "PostgreSQL",
  ],
  projects: [
    {
      name: "E-commerce Platform",
      description:
        "Built a scalable e-commerce platform handling 10k+ daily transactions",
      technologies: ["React", "Node.js", "PostgreSQL"],
      url: "https://github.com/johnsmith/ecommerce",
    },
  ],
};

/**
 * Interface for template rendering results
 */
export interface RenderResult {
  html: string;
  error: string | null;
}

/**
 * Interface for template data extraction results
 */
export interface TemplateData {
  htmlTemplate: string;
  baseCSS: string;
  previewData: Record<string, unknown>;
}

/**
 * Utility class for template rendering operations
 */
export class TemplateRenderer {
  private static handlebars: typeof import("handlebars") | null = null;
  private static isInitialized = false;

  /**
   * Initialize Handlebars and register helpers
   */
  static async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      const handlebarsModule = await import("handlebars");
      this.handlebars = handlebarsModule.default;
      await registerHandlebarsHelpers(this.handlebars);
      this.isInitialized = true;
    } catch (error) {
      console.error("Failed to initialize Handlebars:", error);
      throw new Error("Failed to load template engine");
    }
  }

  /**
   * Check if Handlebars is ready for use
   */
  static isReady(): boolean {
    return this.isInitialized && this.handlebars !== null;
  }

  /**
   * Extract template data from content
   */
  static extractTemplateData(
    content: PreviewContent | null,
    isTemplate: boolean,
    placeholderData?: Record<string, unknown>
  ): TemplateData {
    if (!content) {
      return {
        htmlTemplate: "",
        baseCSS: "",
        previewData: {},
      };
    }

    let htmlTemplate: string;
    let baseCSS: string;
    let previewData: Record<string, unknown>;

    if (isTemplate) {
      const templateContent = content as Template;
      htmlTemplate = templateContent.html_template;
      baseCSS = templateContent.base_css || "";
      previewData = placeholderData || DEFAULT_PLACEHOLDER_DATA;
    } else {
      const cvContent = content as CvWithTemplate;
      htmlTemplate = cvContent.template?.html_template || "";
      baseCSS = cvContent.template?.base_css || "";
      previewData = {
        ...(cvContent.preview_content || {}),
        section_visibility: cvContent.section_visibility,
      };
    }

    return {
      htmlTemplate,
      baseCSS,
      previewData,
    };
  }

  /**
   * Render HTML template with data
   */
  static renderTemplate(
    htmlTemplate: string,
    data: Record<string, unknown>
  ): RenderResult {
    if (!this.isReady() || !this.handlebars) {
      return {
        html: "",
        error: "Template engine is not initialized",
      };
    }

    if (!htmlTemplate) {
      return {
        html: "",
        error: null,
      };
    }

    try {
      const compiledTemplate = this.handlebars.compile(htmlTemplate);
      const html = compiledTemplate(data);
      return {
        html,
        error: null,
      };
    } catch (error) {
      console.error("Template rendering error:", error);
      return {
        html: "",
        error: `Template rendering error: ${(error as Error).message}`,
      };
    }
  }

  /**
   * Compile and render template in one step
   */
  static async compileAndRender(
    content: PreviewContent | null,
    isTemplate: boolean,
    placeholderData?: Record<string, unknown>
  ): Promise<RenderResult> {
    // Ensure Handlebars is initialized
    if (!this.isReady()) {
      try {
        await this.initialize();
      } catch (error) {
        return {
          html: "",
          error: (error as Error).message,
        };
      }
    }

    // Extract template data
    const { htmlTemplate, previewData } = this.extractTemplateData(
      content,
      isTemplate,
      placeholderData
    );

    // Render template
    return this.renderTemplate(htmlTemplate, previewData);
  }

  /**
   * Validate template syntax without rendering
   */
  static validateTemplate(htmlTemplate: string): {
    isValid: boolean;
    error?: string;
  } {
    if (!this.isReady() || !this.handlebars) {
      return {
        isValid: false,
        error: "Template engine is not initialized",
      };
    }

    try {
      this.handlebars.compile(htmlTemplate);
      return { isValid: true };
    } catch (error) {
      return {
        isValid: false,
        error: (error as Error).message,
      };
    }
  }

  /**
   * Get template variables from HTML template
   */
  static extractTemplateVariables(htmlTemplate: string): string[] {
    if (!htmlTemplate) return [];

    const variableRegex = /\{\{(?:\s*)((?:(?!\s*\}\}).)+?)(?:\s*)\}\}/g;
    const variables = new Set<string>();
    let match;

    while ((match = variableRegex.exec(htmlTemplate)) !== null) {
      const variable = match[1].trim();
      // Filter out Handlebars helpers and block helpers
      if (
        !variable.startsWith("#") &&
        !variable.startsWith("/") &&
        !variable.startsWith(">")
      ) {
        // Extract the base variable name (before any dots or array notation)
        const baseVariable = variable.split(/[.\[\s]/)[0];
        if (baseVariable) {
          variables.add(baseVariable);
        }
      }
    }

    return Array.from(variables).sort();
  }
}

export default TemplateRenderer;
