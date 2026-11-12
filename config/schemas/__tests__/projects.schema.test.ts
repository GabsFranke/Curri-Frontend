/**
 * Tests for Projects Schema Validation
 */

import { projectsSchema } from '../projects.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';

describe('Projects Schema Validation', () => {
  describe('Project Name Field', () => {
    const field = projectsSchema.fields.find(f => f.key === 'project_name')!;

    it('should accept valid project names', () => {
      const validNames = [
        'E-commerce Platform',
        'Mobile App: iOS & Android',
        'Data Pipeline',
        'Project-123',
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

  describe('Role Field', () => {
    const field = projectsSchema.fields.find(f => f.key === 'role')!;

    it('should accept valid roles', () => {
      const validRoles = [
        'Lead Developer',
        'Developer/Designer',
        'Project Manager',
        'Full-Stack Engineer',
      ];

      validRoles.forEach(role => {
        const result = validateField(field, role);
        expect(result.success).toBe(true);
      });
    });

    it('should reject a value over its length limit', () => {
      const max = field.validation!.find(rule => rule.type === 'maxLength')!.value as number;
      expect(validateField(field, 'a'.repeat(max + 1)).success).toBe(false);
    });
  });
});
