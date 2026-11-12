/**
 * Tests for Skills Schema Validation
 */

import { skillsSchema } from '../skills.schema';
import { validateField } from '@/lib/validation/fieldDefinitionToZod';

describe('Skills Schema Validation', () => {
  describe('Skill Name Field', () => {
    const field = skillsSchema.fields.find(f => f.key === 'skill_name')!;

    it('should accept valid skill names', () => {
      const validSkills = [
        'JavaScript',
        'C++',
        'C#',
        '.NET',
        'Node.js',
        'React.js',
        'Project Management',
        'Public Speaking',
        'Data Analysis',
        'C',
        'R',
        'CI/CD',
        'Node.js / TypeScript',
        'Ünity',
      ];

      validSkills.forEach(skill => {
        const result = validateField(field, skill);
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
});
