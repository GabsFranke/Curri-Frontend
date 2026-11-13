/**
 * Tests for Certifications Schema Validation
 */

import { certificationsSchema } from '../certifications.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';

describe('Certifications Schema Validation', () => {
  describe('Certification Name Field', () => {
    const field = certificationsSchema.fields.find(f => f.key === 'name')!;

    it('should accept valid certification names', () => {
      const validNames = [
        'AWS Certified Solutions Architect',
        'PMP: Project Management Professional',
        'Certified Scrum Master',
        'Google Cloud Professional',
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

  describe('Issuing Organization Field', () => {
    const field = certificationsSchema.fields.find(f => f.key === 'issuing_organization')!;

    it('should accept valid organization names', () => {
      const validOrgs = [
        'Amazon Web Services',
        'Google',
        'Microsoft',
        'PMI',
      ];

      validOrgs.forEach(org => {
        const result = validateField(field, org);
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

  describe('Credential ID Field', () => {
    const field = certificationsSchema.fields.find(f => f.key === 'credential_id')!;

    it('should accept valid credential IDs', () => {
      const validIds = [
        'ABC123XYZ',
        'CERT-2024-001',
        '12345',
      ];

      validIds.forEach(id => {
        const result = validateField(field, id);
        expect(result.success).toBe(true);
      });
    });

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
    });
  });
});
