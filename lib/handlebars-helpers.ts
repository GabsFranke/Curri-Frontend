import logger from "./logger";

// Define Handlebars types
interface HandlebarsHelperOptions {
  fn: (context: unknown) => string;
  inverse: (context: unknown) => string;
}

interface HandlebarsInstance {
  registerHelper: {
    (
      name: "formatDate",
      fn: (dateString: string, endDateString: string) => string
    ): void;
    (name: "eq", fn: (a: unknown, b: unknown) => unknown): void;
    (name: "toLowerCase", fn: (str: unknown) => string): void;
    (name: "and", fn: (...args: unknown[]) => boolean): void;
    (name: "not", fn: (arg: unknown) => boolean): void;
    (
      name: "ifHasTechnicalSkills",
      fn: (
        categorizedSkills: { category_name: string; skill_list: string[] }[],
        options: HandlebarsHelperOptions
      ) => string
    ): void;
    (
      name: "render_section",
      fn: (sectionKey: string, options: HandlebarsHelperOptions) => string
    ): void;
    (
      name: "findByProperty",
      fn: (
        array: unknown[],
        propertyName: string,
        valueToMatch: string
      ) => unknown
    ): void;
    (
      name: "joinArray",
      fn: (
        array: unknown[],
        tagName: string,
        classNames: string,
        separator: string,
        basePath: string
      ) => unknown
    ): void;
    (name: string, fn: (...args: unknown[]) => unknown): void;
  };
  compile: (template: string) => (context: unknown) => string;
  SafeString: new (value: string) => unknown;
}

// Sections that keep their place in a template run whatever the CV's
// section_order says (the header stays where the template puts it). Keep in
// sync with backend/src/cv/handlebars.service.ts.
const PINNED_SECTIONS = ["about_me"];

// This function and its helpers are a direct copy of the backend implementation
// in `backend/src/cv/cv.service.ts` to ensure consistent template rendering.
export const registerHandlebarsHelpers = async (
  Handlebars: HandlebarsInstance
) => {
  Handlebars.registerHelper(
    "formatDate",
    (dateString: string, endDateString: string) => {
      if (typeof dateString !== "string" || !dateString) {
        return "";
      }

      const formatDatePart = (datePart: string): string => {
        if (!datePart) return "";
        try {
          const dateObj = new Date(datePart);
          if (isNaN(dateObj.getTime())) {
            if (/^\d{4}$/.test(datePart)) {
              const yearDateObj = new Date(`${datePart}-01-02`);
              return yearDateObj.toLocaleDateString("en-US", {
                year: "numeric",
              });
            }
            return datePart;
          }

          if (/^\d{4}$/.test(datePart)) {
            return dateObj.toLocaleDateString("en-US", {
              year: "numeric",
            });
          }

          return dateObj.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          });
        } catch (e) {
          console.warn(
            `Handlebars 'formatDate' helper caught an error: ${
              e instanceof Error ? e.message : String(e)
            }`
          );
          return datePart;
        }
      };

      let output = formatDatePart(dateString);

      if (typeof endDateString === "string" && endDateString) {
        if (endDateString.toLowerCase() === "present") {
          output += " - Present";
        } else {
          output += " - " + formatDatePart(endDateString);
        }
      }

      return output;
    }
  );

  Handlebars.registerHelper("eq", (a: unknown, b: unknown) => {
    return a === b;
  });

  Handlebars.registerHelper("or", (...args: unknown[]) => {
    // The last argument is the options object, remove it.
    args.pop();
    return args.some(Boolean);
  });

  Handlebars.registerHelper("not", (arg: unknown) => {
    return !arg;
  });

  Handlebars.registerHelper("and", (...args: unknown[]) => {
    // The last argument is the options object, remove it.
    args.pop();
    return args.every(Boolean);
  });

  Handlebars.registerHelper("toLowerCase", (str: unknown) => {
    return typeof str === "string" ? str.toLowerCase() : "";
  });

  Handlebars.registerHelper(
    "ifHasTechnicalSkills",
    function (
      this: unknown,
      categorizedSkills: {
        category_name: string;
        skill_list: string[];
      }[],
      options: HandlebarsHelperOptions
    ) {
      if (!Array.isArray(categorizedSkills)) {
        return options.inverse(this);
      }
      const hasTechSkills = categorizedSkills.some(
        (category) =>
          category &&
          typeof category.category_name === "string" &&
          category.category_name.toLowerCase() !== "soft skills" &&
          Array.isArray(category.skill_list) &&
          category.skill_list.length > 0
      );
      if (hasTechSkills) {
        return options.fn(this);
      } else {
        return options.inverse(this);
      }
    }
  );

  Handlebars.registerHelper(
    "render_section",
    function (
      this: { section_visibility?: Record<string, boolean> },
      sectionKey: string,
      options: HandlebarsHelperOptions
    ) {
      const sectionVisibility = this.section_visibility;
      const isVisible = sectionVisibility
        ? sectionVisibility[sectionKey] === true
        : false;

      if (!isVisible) {
        return options.inverse(this);
      }

      // Check if section has content
      const context = this as Record<string, unknown>;
      const sectionData = context[sectionKey];

      const hasContent = (data: unknown): boolean => {
        if (data == null) return false;
        if (typeof data === "string") return data.trim().length > 0;
        if (typeof data === "number" || typeof data === "boolean") return true;
        if (Array.isArray(data)) {
          return data.length > 0 && data.some((item) => hasContent(item));
        }
        if (typeof data === "object") {
          return Object.values(data).some((value) => hasContent(value));
        }
        return false;
      };

      if (hasContent(sectionData)) {
        return options.fn(this);
      } else {
        return options.inverse(this);
      }
    }
  );

  // A run of sections in a template column, in the CV's section_order: the
  // listed sections first, in that order, then the others in the template's
  // order. Each item names the inline partial the backend's template
  // composition made for that section: suffixed with the run's index when
  // the call passes one, so two runs never share a partial.
  Handlebars.registerHelper("ordered_sections", (...args: unknown[]) => {
    const keys = args[0];
    const options = args[args.length - 1] as { data?: { root?: { section_order?: unknown } } };
    const suffix = args.length > 2 ? `_${String(args[1])}` : "";
    const run = String(keys).split(",");
    const root = options?.data?.root;
    const order = Array.isArray(root?.section_order) ? (root.section_order as unknown[]) : [];
    const movable = run.filter((key) => !PINNED_SECTIONS.includes(key));
    const listed = order.filter(
      (key, index): key is string => typeof key === "string" && movable.includes(key) && order.indexOf(key) === index
    );
    const ordered = [...listed, ...movable.filter((key) => !listed.includes(key))];
    // Pinned sections keep their place in the run, the others fill the rest.
    return run
      .map((key) => (PINNED_SECTIONS.includes(key) ? key : (ordered.shift() as string)))
      .map((key) => ({ key, partial: `cv_section_${key}${suffix}` }));
  });

  Handlebars.registerHelper(
    "findByProperty",
    function (
      array: unknown[],
      propertyName: string,
      valueToMatch: string
    ): unknown {
      if (
        !Array.isArray(array) ||
        typeof propertyName !== "string" ||
        typeof valueToMatch !== "string"
      ) {
        return undefined;
      }

      // Find the first element that matches the property value (case-insensitive)
      for (let i = 0; i < array.length; i++) {
        const item = array[i];
        if (item && typeof item === "object" && propertyName in item) {
          const propertyValue = (item as Record<string, unknown>)[propertyName];
          if (
            typeof propertyValue === "string" &&
            propertyValue.toLowerCase() === valueToMatch.toLowerCase()
          ) {
            return item;
          }
        }
      }

      return undefined;
    }
  );

  Handlebars.registerHelper(
    "joinArray",
    function (
      array: unknown[],
      tagName: string,
      classNames: string,
      separator: string,
      basePath: string
    ): unknown {
      if (!Array.isArray(array) || array.length === 0) {
        return new Handlebars.SafeString("");
      }

      if (typeof tagName !== "string" || !tagName) {
        throw new Error("joinArray: tagName must be a non-empty string");
      }

      if (typeof classNames !== "string") {
        throw new Error("joinArray: classNames must be a string");
      }

      if (typeof separator !== "string") {
        throw new Error("joinArray: separator must be a string");
      }

      if (typeof basePath !== "string") {
        throw new Error("joinArray: basePath must be a string");
      }

      const result = array
        .map((item, index) => {
          const escapedContent =
            item != null
              ? String(item)
                  .replace(/&/g, "&amp;")
                  .replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;")
                  .replace(/"/g, "&quot;")
              : "";
          const classAttr = classNames ? ` class="${classNames}"` : "";
          const dataPath = `${basePath}.${index}`;

          return `<${tagName}${classAttr} data-editable data-path="${dataPath}">${escapedContent}</${tagName}>${separator}`;
        })
        .join("");

      // Remove final separator if it exists
      const finalResult = separator
        ? result.slice(0, -separator.length)
        : result;

      return new Handlebars.SafeString(finalResult);
    }
  );

  logger.debug("Frontend Handlebars helpers registered.");
};
