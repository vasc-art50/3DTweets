import rehypeKatex from 'rehype-katex';

const transformMath = rehypeKatex();

export const markdownKatexPlugin = {
  name: 'markdown-katex',
  element: [
    {
      filter: ['code'],
      visit(node, context) {
        const classes = node.properties.className;
        if (!Array.isArray(classes)) return;

        const isLanguageMath = classes.includes('language-math');
        const isDisplayMath = classes.includes('math-display');
        const isInlineMath = classes.includes('math-inline');
        if (!isLanguageMath && !isDisplayMath && !isInlineMath) return;

        const originalParent = context.parent(node);
        const replaceTarget =
          isDisplayMath &&
          originalParent?.type === 'element' &&
          originalParent.tagName === 'pre'
            ? originalParent
            : node;
        const mathTree = {
          type: 'root',
          children: [
            isDisplayMath
              ? {
                  type: 'element',
                  tagName: 'pre',
                  properties: {},
                  children: [node],
                }
              : node,
          ],
        };

        transformMath(mathTree, {
          message(reason, options = {}) {
            const ancestors = options.ancestors ?? [];
            context.report({
              message: String(reason),
              node: ancestors[ancestors.length - 1] ?? node,
              severity: 'warning',
            });
          },
        });

        context.replaceNode(replaceTarget, mathTree.children);
      },
    },
  ],
};
