/**
 * Tests for Experience Schema Validation
 */

import { experienceSchema } from '../experience.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';

describe('Experience Schema Validation', () => {
  describe('Job Title Field', () => {
    const field = experienceSchema.fields.find(f => f.key === 'job_title')!;

    it('should accept valid job titles', () => {
      const validTitles = [
        'Software Engineer',
        'Senior Developer',
        'VP of Engineering',
        'Product Manager (Remote)',
        'Full-Stack Developer',
        'C++ Developer',
        'UI/UX Designer',
      ];

      validTitles.forEach(title => {
        const result = validateField(field, title);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid job titles', () => {
      const invalidTitles = [
        'Title@@@',
        'Job!!!',
        '',
      ];

      invalidTitles.forEach(title => {
        const result = validateField(field, title);
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Company Name Field', () => {
    const field = experienceSchema.fields.find(f => f.key === 'company_name')!;

    it('should accept valid company names', () => {
      const validNames = [
        'Acme Corporation',
        'Smith & Sons',
        'Tech Co.',
        'ABC-123 Industries',
        "O'Reilly Media",
      ];

      validNames.forEach(name => {
        const result = validateField(field, name);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid company names', () => {
      const invalidNames = [
        'Company@@@',
        'Corp!!!',
        '',
      ];

      invalidNames.forEach(name => {
        const result = validateField(field, name);
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Location Field', () => {
    const field = experienceSchema.fields.find(f => f.key === 'location')!;

    it('should accept valid locations', () => {
      const validLocations = [
        'San Francisco, CA',
        'Remote',
        'New York, NY',
        'London, UK',
      ];

      validLocations.forEach(location => {
        const result = validateField(field, location);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid locations', () => {
      const invalidLocations = [
        'Location@@@',
        'Place!!!',
      ];

      invalidLocations.forEach(location => {
        const result = validateField(field, location);
        expect(result.success).toBe(false);
      });
    });
  });
});
