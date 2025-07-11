import Handlebars from "handlebars";
import logger from "./logger";

// This function and its helpers are a direct copy of the backend implementation
// in `backend/src/cv/cv.service.ts` to ensure consistent template rendering.
export const registerHandlebarsHelpers = () => {
  Handlebars.registerHelper("formatDate", (dateString, endDateString) => {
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
          return dateObj.toLocaleDateString("en-US", { year: "numeric" });
        }

        return dateObj.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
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
  });

  Handlebars.registerHelper("eq", (a, b) => {
    return a === b;
  });

  Handlebars.registerHelper("toLowerCase", (str) => {
    return typeof str === "string" ? str.toLowerCase() : "";
  });

  Handlebars.registerHelper("joinArray", (array, separator) => {
    if (!Array.isArray(array)) return "";
    return array.join(typeof separator === "string" ? separator : ", ");
  });
  Handlebars.registerHelper(
    "ifHasTechnicalSkills",
    function (
      this: unknown,
      categorizedSkills: {
        category_name: string;
        skill_list: string[];
      }[],
      options: Handlebars.HelperOptions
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

  logger.debug("Frontend Handlebars helpers registered.");
};
