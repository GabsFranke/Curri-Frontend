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

    it('should reject an empty value', () => {
      expect(validateField(field, '').success).toBe(false);
    });

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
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

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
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

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
    });
  });
});
