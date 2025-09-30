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
      name: "joinArray",
      fn: (array: unknown[], separator: string) => string
    ): void;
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
    (name: string, fn: (...args: unknown[]) => unknown): void;
  };
  compile: (template: string) => (context: unknown) => string;
}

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
          output += " – Present";
        } else {
          output += " – " + formatDatePart(endDateString);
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
    "joinArray",
    (array: unknown[], separator: string) => {
      if (!Array.isArray(array)) return "";
      return array.join(typeof separator === "string" ? separator : ", ");
    }
  );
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

      if (isVisible) {
        return options.fn(this);
      } else {
        return options.inverse(this);
      }
    }
  );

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

  logger.debug("Frontend Handlebars helpers registered.");
};
