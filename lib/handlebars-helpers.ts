import Handlebars from "handlebars";
import logger from "./logger";

// This function and its helpers are a direct copy of the backend implementation
// in `backend/src/cv/cv.service.ts` to ensure consistent template rendering.
export const registerHandlebarsHelpers = () => {
  Handlebars.registerHelper("formatDate", (dateString, endDateString) => {
    if (typeof dateString !== "string" || !dateString) return "";
    let output = "";
    try {
      const parseableStartDate = dateString.match(/^\d{4}-\d{2}-\d{2}$/)
        ? dateString
        : dateString.match(/^\d{4}$/)
        ? `${dateString}-01-02`
        : dateString.includes(" ")
        ? dateString
        : dateString + "-02";

      const startDateInput =
        typeof parseableStartDate === "string" ||
        typeof parseableStartDate === "number"
          ? parseableStartDate
          : String(parseableStartDate);
      const startDateObj = new Date(startDateInput);
      output = startDateObj.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
      if (dateString.match(/^\d{4}$/)) {
        output = startDateObj.toLocaleDateString("en-US", {
          year: "numeric",
        });
      }

      if (
        typeof endDateString === "string" &&
        endDateString.toLowerCase() !== "present" &&
        endDateString !== ""
      ) {
        const parseableEndDate = endDateString.match(/^\d{4}-\d{2}-\d{2}$/)
          ? endDateString
          : endDateString.match(/^\d{4}$/)
          ? `${endDateString}-01-02`
          : endDateString.includes(" ")
          ? endDateString
          : endDateString + "-02";
        const endDateObj = new Date(parseableEndDate);
        let formattedEndDate = endDateObj.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        });
        if (endDateString.match(/^\d{4}$/)) {
          formattedEndDate = endDateObj.toLocaleDateString("en-US", {
            year: "numeric",
          });
        }
        output += " – " + formattedEndDate;
      } else if (
        typeof endDateString === "string" &&
        endDateString.toLowerCase() === "present"
      ) {
        output += " – Present";
      }
    } catch (e: unknown) {
      // In the browser, we'll just log to console, not a logger.
      console.warn(
        `Handlebars 'formatDate' helper caught an error: ${
          e instanceof Error ? e.message : String(e)
        }`
      );
      output = dateString;
      if (typeof endDateString === "string" && endDateString !== "") {
        output += " – " + endDateString;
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

  logger.debug("Frontend Handlebars helpers registered.");
};
