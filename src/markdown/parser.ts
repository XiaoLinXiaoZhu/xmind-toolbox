// Markdown 解析器：将 Markdown 文本解析为结构化数据

export type MarkdownNode = {
  type: 'heading' | 'list' | 'text' | 'code-block' | 'quote' | 'link';
  level?: number; // 标题层级 (1-4) 或列表层级
  content: string;
  raw: string; // 原始行内容
  children: MarkdownNode[];
  anchor?: string; // {#anchor}
  linkTarget?: string; // [text](#target)
  linkText?: string;
  codeBlockTitle?: string; // ```标题
  isCodeBlockStart?: boolean;
  isCodeBlockEnd?: boolean;
  bodyText?: string; // 节点正文（紧跟在标题/列表项后的非标记文字）
};

/**
 * 解析 Markdown 文本为树状结构
 */
export function parseMarkdown(markdown: string): MarkdownNode[] {
  const lines = markdown.split('\n');
  const root: MarkdownNode[] = [];
  const stack: Array<{ node: MarkdownNode; level: number }> = [];
  let inCodeBlock = false;
  let codeBlockTitle = '';
  let currentCodeBlockNode: MarkdownNode | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    // 处理代码块
    if (trimmed.startsWith('```')) {
      const titleMatch = trimmed.match(/^```(.+)$/);
      if (titleMatch && titleMatch[1]) {
        // 代码块开始
        inCodeBlock = true;
        codeBlockTitle = titleMatch[1].trim();
        currentCodeBlockNode = {
          type: 'code-block',
          content: codeBlockTitle,
          raw: line,
          children: [],
          codeBlockTitle,
          isCodeBlockStart: true,
        };
        addToStack(currentCodeBlockNode, 0, stack, root);
        continue;
      } else if (trimmed === '```') {
        // 代码块结束
        if (inCodeBlock && currentCodeBlockNode) {
          currentCodeBlockNode.isCodeBlockEnd = true;
        }
        inCodeBlock = false;
        codeBlockTitle = '';
        currentCodeBlockNode = undefined;
        continue;
      }
    }

    if (inCodeBlock && currentCodeBlockNode) {
      // 代码块内的内容：添加到当前代码块节点
      const textNode: MarkdownNode = {
        type: 'text',
        content: trimmed,
        raw: line,
        children: [],
      };
      currentCodeBlockNode.children.push(textNode);
      continue;
    }

    // 跳过空行
    if (trimmed === '') {
      continue;
    }

    // 处理引用 (>)
    if (trimmed.startsWith('> ')) {
      const content = trimmed.slice(2);
      const node: MarkdownNode = {
        type: 'quote',
        content,
        raw: line,
        children: [],
      };
      addToStack(node, 0, stack, root);
      continue;
    }

    // 处理标题 (#)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch && headingMatch[1] && headingMatch[2]) {
      const level = headingMatch[1].length;
      let content = headingMatch[2];
      
      // 提取 anchor {#anchor}
      const anchorMatch = content.match(/\s*\{#(.+?)\}\s*$/);
      let anchor: string | undefined;
      if (anchorMatch && anchorMatch[1]) {
        anchor = anchorMatch[1];
        content = content.replace(/\s*\{#.+?\}\s*$/, '').trim();
      }

      const node: MarkdownNode = {
        type: 'heading',
        level,
        content,
        raw: line,
        children: [],
        anchor,
      };
      addToStack(node, level, stack, root);
      continue;
    }

    // 处理列表 (-)
    const listMatch = trimmed.match(/^(\s*)(-\s+)(.+)$/);
    if (listMatch && listMatch[1] !== undefined && listMatch[3]) {
      const indent = listMatch[1].length;
      const content = listMatch[3];
      const level = Math.floor(indent / 2) + 1; // 每2个空格一级

      const node: MarkdownNode = {
        type: 'list',
        level,
        content,
        raw: line,
        children: [],
      };
      addToStack(node, level + 10, stack, root); // 列表层级偏移，避免与标题冲突
      continue;
    }

    // 处理链接 [text](#target)
    const linkMatch = trimmed.match(/^\[(.+?)\]\(#(.+?)\)$/);
    if (linkMatch && linkMatch[1] && linkMatch[2]) {
      const node: MarkdownNode = {
        type: 'link',
        content: linkMatch[1],
        raw: line,
        children: [],
        linkText: linkMatch[1],
        linkTarget: linkMatch[2],
      };
      addToStack(node, 0, stack, root);
      continue;
    }

    // 普通文本（可能是正文）
    const node: MarkdownNode = {
      type: 'text',
      content: trimmed,
      raw: line,
      children: [],
    };
    addToStack(node, 0, stack, root);
  }

  // 处理正文：紧跟在标题/列表项后的非标记文字
  attachBodyText(root);

  return root;
}

/**
 * 将节点添加到栈中，维护层级结构
 */
function addToStack(
  node: MarkdownNode,
  level: number,
  stack: Array<{ node: MarkdownNode; level: number }>,
  root: MarkdownNode[],
): void {
  // 弹出栈中层级 >= 当前层级的节点
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    if (top && top.level >= level) {
      stack.pop();
    } else {
      break;
    }
  }

  if (stack.length === 0) {
    root.push(node);
  } else {
    const top = stack[stack.length - 1];
    if (top) {
      top.node.children.push(node);
    } else {
      root.push(node);
    }
  }

  stack.push({ node, level });
}

/**
 * 将紧跟在标题/列表项后的非标记文字作为正文附加
 */
function attachBodyText(nodes: MarkdownNode[]): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;
    
    // 检查下一个节点是否是普通文本
    const nextNode = nodes[i + 1];
    if (nextNode && nextNode.type === 'text' && 
        (node.type === 'heading' || node.type === 'list')) {
      // 合并正文
      if (!node.bodyText) {
        node.bodyText = nextNode.content;
      } else {
        node.bodyText += '\n' + nextNode.content;
      }
      // 移除已合并的文本节点
      nodes.splice(i + 1, 1);
      i--; // 调整索引
    }

    // 递归处理子节点
    if (node.children.length > 0) {
      attachBodyText(node.children);
    }
  }
}
