/**
 * Tests for fieldDefinitionToZod utility
 * 
 * These tests demonstrate the improved validation capabilities
 */

import { validateField, fieldDefinitionToZod } from '../fieldDefinitionToZod';
import { FieldDefinition } from '@/types/profile-schema.types';

describe('fieldDefinitionToZod', () => {
  describe('validateField', () => {
    it('should validate required text field', () => {
      const field: FieldDefinition = {
        key: 'job_title',
        label: 'Job Title',
        type: 'text',
        required: true,
      };

      const validResult = validateField(field, 'Software Engineer');
      expect(validResult.success).toBe(true);
      if (validResult.success) {
        expect(validResult.data).toBe('Software Engineer');
      }

      const invalidResult = validateField(field, '');
      expect(invalidResult.success).toBe(false);
      if (!invalidResult.success) {
        expect(invalidResult.error).toContain('required');
      }
    });

    it('should validate email format', () => {
      const field: FieldDefinition = {
        key: 'email',
        label: 'Email',
        type: 'email',
        required: true,
      };

      const validResult = validateField(field, 'user@example.com');
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, 'invalid-email');
      expect(invalidResult.success).toBe(false);
      if (!invalidResult.success) {
        expect(invalidResult.error).toContain('email');
      }
    });

    it('should validate URL format', () => {
      const field: FieldDefinition = {
        key: 'website',
        label: 'Website',
        type: 'url',
        required: false,
      };

      const validResult = validateField(field, 'https://example.com');
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, 'not-a-url');
      expect(invalidResult.success).toBe(false);
      if (!invalidResult.success) {
        expect(invalidResult.error).toContain('URL');
      }
    });

    it('should validate phone format', () => {
      const field: FieldDefinition = {
        key: 'phone',
        label: 'Phone',
        type: 'phone',
        required: false,
      };

      const validResult = validateField(field, '+1 (555) 123-4567');
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, 'abc-def-ghij');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate number with min/max', () => {
      const field: FieldDefinition = {
        key: 'years_experience',
        label: 'Years of Experience',
        type: 'number',
        required: true,
        min: 0,
        max: 50,
      };

      const validResult = validateField(field, 5);
      expect(validResult.success).toBe(true);

      const tooLowResult = validateField(field, -1);
      expect(tooLowResult.success).toBe(false);

      const tooHighResult = validateField(field, 51);
      expect(tooHighResult.success).toBe(false);
    });

    it('should validate minLength constraint', () => {
      const field: FieldDefinition = {
        key: 'description',
        label: 'Description',
        type: 'textarea',
        required: true,
        validation: [
          {
            type: 'minLength',
            value: 10,
            message: 'Description must be at least 10 characters',
          },
        ],
      };

      const validResult = validateField(field, 'This is a valid description');
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, 'Too short');
      expect(invalidResult.success).toBe(false);
      if (!invalidResult.success) {
        expect(invalidResult.error).toBe('Description must be at least 10 characters');
      }
    });

    it('should validate custom validator', () => {
      const field: FieldDefinition = {
        key: 'username',
        label: 'Username',
        type: 'text',
        required: true,
        validation: [
          {
            type: 'custom',
            message: 'Username must start with a letter',
            validator: (value: unknown) => {
              if (typeof value !== 'string') return false;
              return /^[a-zA-Z]/.test(value);
            },
          },
        ],
      };

      const validResult = validateField(field, 'john123');
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, '123john');
      expect(invalidResult.success).toBe(false);
      if (!invalidResult.success) {
        expect(invalidResult.error).toBe('Username must start with a letter');
      }
    });

    it('should validate date range', () => {
      const field: FieldDefinition = {
        key: 'employment_period',
        label: 'Employment Period',
        type: 'dateRange',
        required: true,
      };

      const validResult = validateField(field, {
        start_date: '2020-01-01',
        end_date: '2023-12-31',
      });
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, {
        start_date: 'invalid-date',
        end_date: '2023-12-31',
      });
      expect(invalidResult.success).toBe(false);
    });

    it('should validate select field with options', () => {
      const field: FieldDefinition = {
        key: 'employment_type',
        label: 'Employment Type',
        type: 'select',
        required: true,
        options: [
          { value: 'full-time', label: 'Full Time' },
          { value: 'part-time', label: 'Part Time' },
          { value: 'contract', label: 'Contract' },
        ],
      };

      const validResult = validateField(field, 'full-time');
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, 'invalid-option');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate multiSelect field', () => {
      const field: FieldDefinition = {
        key: 'skills',
        label: 'Skills',
        type: 'multiSelect',
        required: false,
        options: [
          { value: 'javascript', label: 'JavaScript' },
          { value: 'typescript', label: 'TypeScript' },
          { value: 'react', label: 'React' },
        ],
      };

      const validResult = validateField(field, ['javascript', 'react']);
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, ['javascript', 'invalid-skill']);
      expect(invalidResult.success).toBe(false);
    });

    it('should validate highlights array', () => {
      const field: FieldDefinition = {
        key: 'highlights',
        label: 'Highlights',
        type: 'highlights',
        required: false,
      };

      const validResult = validateField(field, [
        'Led team of 5 developers',
        'Increased performance by 50%',
      ]);
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, 'not-an-array');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate links array', () => {
      const field: FieldDefinition = {
        key: 'links',
        label: 'Links',
        type: 'links',
        required: false,
      };

      const validResult = validateField(field, [
        { key: 'GitHub', value: 'https://github.com/user' },
        { key: 'LinkedIn', value: 'https://linkedin.com/in/user' },
      ]);
      expect(validResult.success).toBe(true);

      const invalidResult = validateField(field, [
        { key: 'GitHub', value: 'not-a-url' },
      ]);
      expect(invalidResult.success).toBe(false);
    });

    it('should allow null/undefined for optional fields', () => {
      const field: FieldDefinition = {
        key: 'optional_field',
        label: 'Optional Field',
        type: 'text',
        required: false,
      };

      const nullResult = validateField(field, null);
      expect(nullResult.success).toBe(true);

      const undefinedResult = validateField(field, undefined);
      expect(undefinedResult.success).toBe(true);

      const emptyResult = validateField(field, '');
      expect(emptyResult.success).toBe(true);
    });
  });

  describe('fieldDefinitionToZod', () => {
    it('should create Zod schema from field definition', () => {
      const field: FieldDefinition = {
        key: 'email',
        label: 'Email',
        type: 'email',
        required: true,
      };

      const schema = fieldDefinitionToZod(field);
      
      const validResult = schema.safeParse('user@example.com');
      expect(validResult.success).toBe(true);

      const invalidResult = schema.safeParse('invalid-email');
      expect(invalidResult.success).toBe(false);
    });
  });
});
