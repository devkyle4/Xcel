import { indexCatalogue } from './catalogue';
import { describeGroup, describeRequirement } from './describe';
import { evaluateEligibility } from './evaluate';
import type { AcademicCatalogue, NodeResult, RequirementGroupNode } from './types';

/** A requirement in plain language, with nested requirements for groups. */
export interface RequirementOutline {
  text: string;
  children: RequirementOutline[];
}

/**
 * The requirements as a plain-language tree, independent of any student's
 * results, e.g. "All of the following" > "English Language: C6 or better".
 * Unreadable rules are left out rather than shown as broken text.
 */
export function requirementOutline(
  root: RequirementGroupNode | null,
  catalogue: AcademicCatalogue,
): RequirementOutline | null {
  if (!root) return null;
  const index = indexCatalogue(catalogue);
  const visit = (node: NodeResult): RequirementOutline | null => {
    if (node.kind === 'rule') {
      return node.explanation.type === 'invalid'
        ? null
        : { text: describeRequirement(node, index), children: [] };
    }
    return {
      text: (node.label ? `${node.label}: ` : '') + describeGroup(node),
      children: node.children.map(visit).filter((c) => c !== null),
    };
  };
  const result = evaluateEligibility(root, {}, catalogue).root;
  return result ? visit(result) : null;
}
