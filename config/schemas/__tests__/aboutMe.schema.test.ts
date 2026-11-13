/**
 * Tests for About Me Schema Validation
 */

import { aboutMeSchema, AboutMeItem } from '../aboutMe.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';

describe('About Me Schema Validation', () => {
  describe('First Name Field', () => {
    const field = aboutMeSchema.fields.find(f => f.key === 'name')!;

    it('should accept valid names', () => {
      const validNames = [
        'John',
        'Mary Jane',
        "O'Brien",
        'Jean-Pierre',
        'José',
        'François',
        'Łukasz',
        'İstanbul',
        'J. R.',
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

  describe('Last Name Field', () => {
    const field = aboutMeSchema.fields.find(f => f.key === 'lastName')!;

    it('should accept valid last names', () => {
      const validNames = [
        'Doe',
        'Van Der Berg',
        "O'Connor",
        'Smith-Jones',
        'García',
        'Nowak-Wiśniewski',
        'Jr.',
      ];

      validNames.forEach(name => {
        const result = validateField(field, name);
        expect(result.success).toBe(true);
      });
    });

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
    });
  });

  describe('Email Field', () => {
    const field = aboutMeSchema.fields.find(f => f.key === 'email')!;

    it('should accept valid emails', () => {
      const validEmails = [
        'john@example.com',
        'john.doe@company.co.uk',
        'user+tag@domain.com',
      ];

      validEmails.forEach(email => {
        const result = validateField(field, email);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid emails', () => {
      const invalidEmails = [
        'notanemail',
        '@example.com',
        'user@',
        'user @example.com',
      ];

      invalidEmails.forEach(email => {
        const result = validateField(field, email);
        expect(result.success).toBe(false);
      });
    });

    it('should allow empty for optional field', () => {
      const result = validateField(field, '');
      expect(result.success).toBe(true);
    });
  });

  describe('Phone Field', () => {
    const field = aboutMeSchema.fields.find(f => f.key === 'phone')!;

    it('should accept valid phone numbers', () => {
      const validPhones = [
        '+1 (555) 123-4567',
        '555-123-4567',
        '+44 20 7123 4567',
        '(555) 123-4567',
        '555.123.4567',
      ];

      validPhones.forEach(phone => {
        const result = validateField(field, phone);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid phone numbers', () => {
      const invalidPhones = [
        'Phonejhkhghkghk',
        'abc-def-ghij',
        '123',
        'call me',
      ];

      invalidPhones.forEach(phone => {
        const result = validateField(field, phone);
        expect(result.success).toBe(false);
      });
    });

    it('should allow empty for optional field', () => {
      const result = validateField(field, '');
      expect(result.success).toBe(true);
    });
  });

  describe('Location Field', () => {
    const field = aboutMeSchema.fields.find(f => f.key === 'location')!;

    it('should accept valid locations', () => {
      const validLocations = [
        'San Francisco, CA',
        'New York, NY',
        'London, UK',
        'Remote',
        '123 Main St.',
        'Łódź, Polska',
        'İstanbul (Kadıköy)',
      ];

      validLocations.forEach(location => {
        const result = validateField(field, location);
        expect(result.success).toBe(true);
      });
    });

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
    });
  });

  describe('Section-level Validation', () => {
    it('should validate complete item', () => {
      const validItem: AboutMeItem = {
        name: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '+1 555-123-4567',
        location: 'San Francisco, CA',
      };

      const errors = aboutMeSchema.validate!(validItem);
      expect(errors).toHaveLength(0);
    });

    it('should accept names and a location the old whitelist refused', () => {
      const item: AboutMeItem = {
        name: 'Łukasz',
        lastName: 'J. R.',
        location: 'İstanbul',
      };

      expect(aboutMeSchema.validate!(item)).toHaveLength(0);
    });

    it('should catch missing required fields', () => {
      const invalidItem: AboutMeItem = {
        name: '',
        lastName: '',
      };

      const errors = aboutMeSchema.validate!(invalidItem);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(e => e.field === 'name')).toBe(true);
      expect(errors.some(e => e.field === 'lastName')).toBe(true);
    });

    it('should catch invalid email format', () => {
      const invalidItem: AboutMeItem = {
        name: 'John',
        lastName: 'Doe',
        email: 'invalid-email',
      };

      const errors = aboutMeSchema.validate!(invalidItem);
      expect(errors.some(e => e.field === 'email')).toBe(true);
    });

    it('should catch invalid phone format', () => {
      const invalidItem: AboutMeItem = {
        name: 'John',
        lastName: 'Doe',
        phone: 'not-a-phone',
      };

      const errors = aboutMeSchema.validate!(invalidItem);
      expect(errors.some(e => e.field === 'phone')).toBe(true);
    });
  });
});
