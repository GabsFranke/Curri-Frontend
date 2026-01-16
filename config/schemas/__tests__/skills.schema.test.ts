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
      ];

      validSkills.forEach(skill => {
        const result = validateField(field, skill);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid skill names', () => {
      const invalidSkills = [
        'Skill@@@',
        'Tech!!!',
        '',
      ];

      invalidSkills.forEach(skill => {
        const result = validateField(field, skill);
        expect(result.success).toBe(false);
      });
    });
  });
});
