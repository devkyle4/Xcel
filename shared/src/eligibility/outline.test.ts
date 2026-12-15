import { describe, expect, it } from 'vitest';
import { requirementOutline } from './outline';
import { all, any, catalogue, grade, rule } from './test-fixtures';

describe('requirementOutline', () => {
  it('is null when no requirements are configured', () => {
    expect(requirementOutline(null, catalogue)).toBeNull();
  });

  it('describes nested AND/OR groups in plain language without any results', () => {
    const tree = all(grade('C6', 'ENGLISH'), any(grade('B3', 'PHYSICS'), grade('B3', 'CHEMISTRY')));
    const outline = requirementOutline(tree, catalogue)!;
    expect(outline.text).toBe('All of the following');
    expect(outline.children[0]!.text).toBe('English Language: C6 or better');
    expect(outline.children[1]!.text).toBe('Any one of the following');
    expect(outline.children[1]!.children).toHaveLength(2);
  });

  it('leaves out rules that cannot be read', () => {
    const tree = all(grade('C6', 'ENGLISH'), rule('no_such_rule_type', {}));
    expect(requirementOutline(tree, catalogue)!.children).toHaveLength(1);
  });
});
