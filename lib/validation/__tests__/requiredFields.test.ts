import { validateRequired, isEmpty } from '../requiredFields';

describe('validateRequired', () => {
  it('should pass validation when all required fields are present', () => {
    const data = {
      name: 'John Doe',
      email: 'john@example.com',
      age: 30,
      optional: null
    };

    const rules = {
      name: true,
      email: true,
      age: false,
      optional: false
    };

    expect(() => validateRequired(data, rules)).not.toThrow();
  });

  it('should throw error when required fields are missing', () => {
    const data = {
      name: '',
      email: null,
      age: 30
    };

    const rules = {
      name: true,
      email: true,
      age: false
    };

    expect(() => validateRequired(data, rules)).toThrow(
      'Validation failed: The following required fields are missing or empty: name, email'
    );
  });

  it('should throw error when required field is undefined', () => {
    const data = {
      name: undefined,
      email: 'john@example.com'
    };

    const rules = {
      name: true,
      email: true
    };

    expect(() => validateRequired(data, rules)).toThrow(
      'Validation failed: The following required fields are missing or empty: name'
    );
  });

  it('should not validate optional fields even if they are empty', () => {
    const data = {
      name: 'John Doe',
      optional1: '',
      optional2: null,
      optional3: undefined
    };

    const rules = {
      name: true,
      optional1: false,
      optional2: false,
      optional3: false
    };

    expect(() => validateRequired(data, rules)).not.toThrow();
  });
});

describe('isEmpty', () => {
  it('should return true for null, undefined, and empty string', () => {
    expect(isEmpty(null)).toBe(true);
    expect(isEmpty(undefined)).toBe(true);
    expect(isEmpty('')).toBe(true);
  });

  it('should return false for non-empty values', () => {
    expect(isEmpty('test')).toBe(false);
    expect(isEmpty(0)).toBe(false);
    expect(isEmpty(false)).toBe(false);
    expect(isEmpty([])).toBe(false);
    expect(isEmpty({})).toBe(false);
  });
});
