import { describe, it, expect } from 'vitest';

describe('Project Setup', () => {
  it('should have vitest configured correctly', () => {
    expect(true).toBe(true);
  });

  it('should be able to import types', () => {
    // This test verifies that TypeScript compilation works
    const config: { name: string } = { name: 'test' };
    expect(config.name).toBe('test');
  });
});
