/**
 * Tests for Education Schema Validation
 */

import { educationSchema } from '../education.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';

describe('Education Schema Validation', () => {
  describe('Institution Name Field', () => {
    const field = educationSchema.fields.find(f => f.key === 'institution_name')!;

    it('should accept valid institution names', () => {
      const validNames = [
        'Stanford University',
        'MIT',
        'University of California, Berkeley',
        'École Polytechnique',
        'St. John\'s College',
      ];

      validNames.forEach(name => {
        const result = validateField(field, name);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid institution names', () => {
      const invalidNames = [
        'School@@@',
        'University!!!',
        '',
      ];

      invalidNames.forEach(name => {
        const result = validateField(field, name);
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Degree Name Field', () => {
    const field = educationSchema.fields.find(f => f.key === 'degree_name')!;

    it('should accept valid degree names', () => {
      const validDegrees = [
        'Bachelor of Science',
        'B.S.',
        'Master\'s Degree',
        'Ph.D.',
        'Associate Degree',
      ];

      validDegrees.forEach(degree => {
        const result = validateField(field, degree);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid degree names', () => {
      const invalidDegrees = [
        'Degree@@@',
        'B.S.!!!',
      ];

      invalidDegrees.forEach(degree => {
        const result = validateField(field, degree);
        expect(result.success).toBe(false);
      });
    });
  });

  describe('Field of Study Field', () => {
    const field = educationSchema.fields.find(f => f.key === 'field_of_study')!;

    it('should accept valid fields of study', () => {
      const validFields = [
        'Computer Science',
        'Business Administration',
        'Mechanical Engineering',
        'English Literature',
      ];

      validFields.forEach(fieldOfStudy => {
        const result = validateField(field, fieldOfStudy);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid fields of study', () => {
      const invalidFields = [
        'Field@@@',
        'Study!!!',
      ];

      invalidFields.forEach(fieldOfStudy => {
        const result = validateField(field, fieldOfStudy);
        expect(result.success).toBe(false);
      });
    });
  });
});
