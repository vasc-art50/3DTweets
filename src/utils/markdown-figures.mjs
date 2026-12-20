const createFigure = (content, sourceImage, linked = false) => {
  const imageProperties = { ...(sourceImage.properties ?? {}) };
  const title = imageProperties.title;
  delete imageProperties.title;

  if (!linked && content === sourceImage) {
    imageProperties['data-lightbox-article'] = '';
    imageProperties.tabIndex = 0;
    imageProperties.role = 'button';
    const description = imageProperties.alt?.trim() || (typeof title === 'string' && title.trim());
    if (description) imageProperties['aria-label'] = description;
  }

  const image = { ...sourceImage, properties: imageProperties };
  const figureContent =
    content === sourceImage
      ? image
      : {
          ...content,
          children: content.children.map((child) =>
            child === sourceImage ? image : child,
          ),
        };
  const children = [figureContent];

  if (typeof title === 'string' && title.trim()) {
    children.push({
      type: 'element',
      tagName: 'figcaption',
      properties: {},
      children: [{ type: 'text', value: title }],
    });
  }

  return {
    type: 'element',
    tagName: 'figure',
    properties: { className: ['aw-markdown-figure'] },
    children,
  };
};

export const markdownFigurePlugin = {
  name: 'markdown-figures',
  after(root, context) {
    const groupFigures = (node) => {
      if (!Array.isArray(node.children)) return node;

      const children = node.children.map(groupFigures);
      const grouped = [];
      let changed = children.some((child, index) => child !== node.children[index]);
      const isFigure = (child) =>
        child.type === 'element' &&
        child.tagName === 'figure' &&
        child.properties?.className?.includes('aw-markdown-figure') &&
        !child.properties.className.includes('aw-video');
      const isWhitespace = (child) => child.type === 'text' && !child.value.trim();

      for (let index = 0; index < children.length; index += 1) {
        const first = children[index];
        if (!isFigure(first)) {
          grouped.push(first);
          continue;
        }

        const figures = [first];
        let end = index + 1;
        while (end < children.length) {
          let next = end;
          while (next < children.length && isWhitespace(children[next])) next += 1;
          if (next >= children.length || !isFigure(children[next])) break;
          figures.push(children[next]);
          end = next + 1;
        }

        if (figures.length === 1) {
          grouped.push(first);
        } else {
          grouped.push({
            type: 'element',
            tagName: 'div',
            properties: { className: ['aw-markdown-figure-group'], 'data-figure-count': figures.length },
            children: figures,
          });
          index = end - 1;
          changed = true;
        }
      }

      return changed ? { ...node, children: grouped } : node;
    };

    const grouped = groupFigures(root);
    if (grouped !== root) context.replaceNode(root, grouped);
  },
  element: [
    {
      filter: ['p'],
      visit(node, context) {
        const getImage = (child) => {
          if (child.type !== 'element') return undefined;
          if (child.tagName === 'img') return { image: child, content: child };
          if (child.tagName !== 'a') return undefined;

          const children = child.children.filter(
            (item) => item.type !== 'text' || item.value.trim(),
          );
          if (
            children.length === 1 &&
            children[0].type === 'element' &&
            children[0].tagName === 'img'
          ) {
            return { image: children[0], content: child };
          }
        };

        const replacements = [];
        let inlineChildren = [];
        const flushParagraph = () => {
          let start = 0;
          let end = inlineChildren.length;

          while (
            start < end &&
            inlineChildren[start].type === 'text' &&
            !inlineChildren[start].value.trim()
          ) {
            start += 1;
          }
          while (
            end > start &&
            inlineChildren[end - 1].type === 'text' &&
            !inlineChildren[end - 1].value.trim()
          ) {
            end -= 1;
          }

          const paragraphChildren = inlineChildren.slice(start, end);
          if (paragraphChildren.length > 0) {
            const first = paragraphChildren[0];
            const lastIndex = paragraphChildren.length - 1;
            if (first.type === 'text') {
              paragraphChildren[0] = { ...first, value: first.value.trimStart() };
            }
            if (paragraphChildren[lastIndex].type === 'text') {
              paragraphChildren[lastIndex] = {
                ...paragraphChildren[lastIndex],
                value: paragraphChildren[lastIndex].value.trimEnd(),
              };
            }
            replacements.push({ ...node, children: paragraphChildren });
          }
          inlineChildren = [];
        };

        for (const child of node.children) {
          const candidate = getImage(child);
          if (!candidate) {
            inlineChildren.push(child);
            continue;
          }

          flushParagraph();
          replacements.push(createFigure(candidate.content, candidate.image));
        }

        if (replacements.length) {
          flushParagraph();
          context.replaceNode(node, replacements);
        }
      },
    },
    {
      filter: ['img'],
      visit(image, context) {
        let parent = context.parent(image);
        let linked = false;
        while (parent) {
          if (parent.type === 'element' && parent.properties?.className?.includes('aw-video')) return;
          if (parent.type === 'element' && parent.tagName === 'p') return;
          if (parent.type === 'element' && parent.tagName === 'a') linked = true;
          parent = context.parent(parent);
        }

        const directParent = context.parent(image);
        const linkChildren =
          directParent?.type === 'element' && directParent.tagName === 'a'
            ? directParent.children.filter(
                (child) => child.type !== 'text' || child.value.trim(),
              )
            : [];
        const target =
          linkChildren.length === 1 && linkChildren[0] === image
            ? directParent
            : image;
        context.replaceNode(target, createFigure(target, image, linked));
      },
    },
  ],
};
