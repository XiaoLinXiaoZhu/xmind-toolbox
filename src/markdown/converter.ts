// Markdown 转 XMind 转换器

import type { ContentData, Topic, Sheet, Manifest } from '../xmind/types';
import { generateId } from '../xmind/toolkit';
import type { MarkdownNode } from './parser';
import { parseMarkdown } from './parser';
import { convertTopicToLatex } from '../xmind/latex';
import { createRelationship } from '../xmind/links';
import { setTopicClass, setTopicAttributedTitle, createSummaries, createBoundaries } from '../xmind/topic';
import { ensureRelationships } from '../xmind/toolkit';

export type ConversionContext = {
  anchorMap: Map<string, string>; // anchor -> topicId
  titleMap: Map<string, string[]>; // title -> topicId[]
  bodyTextMap: Map<string, string>; // topicId -> bodyText
  currentSheet: Sheet;
  currentParent: Topic;
  codeBlockStack: Array<{ parent: Topic; startIndex: number; title: string }>;
  summaryStack: Array<{ parent: Topic; startIndex: number }>;
};

/**
 * 将 Markdown 转换为 XMind ContentData
 */
export async function convertMarkdownToXmind(
  markdown: string,
  manifest: Manifest,
): Promise<ContentData> {
  const nodes = parseMarkdown(markdown);
  
  // 创建根 sheet
  const sheet: Sheet = {
    id: generateId(),
    class: 'sheet',
    rootTopic: {
      id: generateId(),
      title: '中心主题',
      children: { attached: [] },
    },
    relationships: [],
    title: '思维导图',
  };

  const context: ConversionContext = {
    anchorMap: new Map(),
    titleMap: new Map(),
    bodyTextMap: new Map(),
    currentSheet: sheet,
    currentParent: sheet.rootTopic,
    codeBlockStack: [],
    summaryStack: [],
  };

  // 步骤1: 创建树状结构（保留原始文本）
  await buildTopicTree(nodes, context, 0);

  // 步骤2: 处理 anchor {#anchor}
  processAnchors(context);

  // 步骤3: 处理链接 [关联文字](#目标)
  processLinks(context);

  // 步骤4: 处理代码块边界 ```标题
  processCodeBlockBoundaries(context);

  // 步骤5: 处理引用 > 并设置样式
  processQuotes(context);

  // 步骤6: 处理 【关键名词】并设置样式
  processKeyTerms(context);

  // 步骤7: 处理 LaTeX 公式 $...$
  await processLatex(context, manifest);

  // 步骤8: 处理加粗 **...**
  processBold(context);

  return [sheet];
}

/**
 * 步骤1: 构建主题树
 */
async function buildTopicTree(
  nodes: MarkdownNode[],
  context: ConversionContext,
  baseLevel: number,
): Promise<void> {
  for (const node of nodes) {
    if (node.type === 'code-block' && node.isCodeBlockStart) {
      // 代码块开始：记录起始位置
      const startIndex = context.currentParent.children?.attached?.length ?? 0;
      context.codeBlockStack.push({
        parent: context.currentParent,
        startIndex,
        title: node.codeBlockTitle || '',
      });
      // 递归处理代码块内的内容（跳过结束标记）
      const contentNodes = node.children.filter((n) => !(n.type === 'code-block' && n.isCodeBlockEnd));
      await buildTopicTree(contentNodes, context, baseLevel);
      continue;
    }

    if (node.type === 'code-block' && node.isCodeBlockEnd) {
      // 代码块结束：跳过
      continue;
    }

    if (node.type === 'link') {
      // 链接节点：创建临时节点（后续会被移除）
      const linkTopic: Topic = {
        id: generateId(),
        title: node.raw, // 保留原始格式用于后续处理
        children: { attached: [] },
      };
      if (!context.currentParent.children) {
        context.currentParent.children = { attached: [] };
      }
      if (!context.currentParent.children.attached) {
        context.currentParent.children.attached = [];
      }
      context.currentParent.children.attached.push(linkTopic);
      continue;
    }

    if (node.type === 'quote') {
      // 引用节点：创建节点并标记为引用
      const quoteTopic: Topic = {
        id: generateId(),
        title: node.content,
        children: { attached: [] },
      };
      setTopicClass(quoteTopic, 'minorTopic');
      
      if (!context.currentParent.children) {
        context.currentParent.children = { attached: [] };
      }
      if (!context.currentParent.children.attached) {
        context.currentParent.children.attached = [];
      }
      const currentIndex = context.currentParent.children.attached.length;
      context.currentParent.children.attached.push(quoteTopic);
      
      // 记录 summary 起始位置
      context.summaryStack.push({
        parent: context.currentParent,
        startIndex: currentIndex,
      });
      continue;
    }

    // 创建主题节点
    let title = node.content;

    const topic: Topic = {
      id: generateId(),
      title,
      children: { attached: [] },
    };

    // 记录 anchor
    if (node.anchor) {
      context.anchorMap.set(node.anchor, topic.id);
    }

    // 记录 title 映射
    const titleList = context.titleMap.get(title) ?? [];
    titleList.push(topic.id);
    context.titleMap.set(title, titleList);

    // 添加到当前父节点
    if (!context.currentParent.children) {
      context.currentParent.children = { attached: [] };
    }
    if (!context.currentParent.children.attached) {
      context.currentParent.children.attached = [];
    }
    context.currentParent.children.attached.push(topic);

    // 递归处理子节点
    const prevParent = context.currentParent;
    context.currentParent = topic;
    await buildTopicTree(node.children, context, baseLevel + 1);
    context.currentParent = prevParent;
  }
}

/**
 * 步骤2: 处理 anchor {#anchor}
 */
function processAnchors(_context: ConversionContext): void {
  // anchor 已在 buildTopicTree 中处理，这里只需要清理标记
  // （标记已在解析时移除）
}

/**
 * 步骤3: 处理链接 [关联文字](#目标)
 */
function processLinks(context: ConversionContext): void {
  const sheet = context.currentSheet;
  const topics = collectAllTopics(context.currentSheet.rootTopic);

  for (const topic of topics) {
    if (!topic.title) continue;
    const match = topic.title.match(/^\[(.+?)\]\(#(.+?)\)$/);
    if (!match) continue;

    const linkText = match[1];
    const targetTitle = match[2];
    if (!linkText || !targetTitle) continue;
    
    const parent = findParent(topic, context.currentSheet.rootTopic);
    if (!parent) continue;

    const targetIds = context.titleMap.get(targetTitle) ?? [];
    if (targetIds.length === 0) continue;

    // 创建关系
    const relationships = ensureRelationships(sheet);
    for (const targetId of targetIds) {
      relationships.push(
        createRelationship({
          fromId: parent.id,
          toId: targetId,
          title: linkText,
        }),
      );
    }

    // 删除链接节点
    if (parent.children?.attached) {
      parent.children.attached = parent.children.attached.filter(
        (child) => child.id !== topic.id,
      );
    }
  }
}

/**
 * 步骤4: 处理代码块边界 ```标题
 */
function processCodeBlockBoundaries(context: ConversionContext): void {
  for (const block of context.codeBlockStack) {
    const { parent, startIndex, title } = block;
    const attached = parent.children?.attached ?? [];
    const endIndex = attached.length - 1;
    
    if (startIndex <= endIndex) {
      createBoundaries(parent, title, [{ from: startIndex, to: endIndex }]);
    }
  }
}

/**
 * 步骤5: 处理引用 > 并设置 summary
 */
function processQuotes(context: ConversionContext): void {
  for (const summary of context.summaryStack) {
    const { parent, startIndex } = summary;
    const attached = parent.children?.attached ?? [];
    const endIndex = attached.length - 1;
    
    if (startIndex <= endIndex && startIndex > 0) {
      // 为上方所有相邻同级节点创建 summary
      createSummaries(parent, '概要', [{ from: 0, to: startIndex - 1 }]);
    }
  }
}

/**
 * 步骤6: 处理 【关键名词】并设置样式
 */
function processKeyTerms(context: ConversionContext): void {
  const topics = collectAllTopics(context.currentSheet.rootTopic);
  
  for (const topic of topics) {
    if (!topic.title) continue;
    if (topic.title.match(/^【.+?】/)) {
      setTopicClass(topic, 'importantTopic');
    }
  }
}

/**
 * 步骤7: 处理 LaTeX 公式
 */
async function processLatex(context: ConversionContext, manifest: Manifest): Promise<void> {
  const topics = collectAllTopics(context.currentSheet.rootTopic);
  
  // quickAddLatex.ahk 的文本处理规则
  function processLatexText(text: string): string {
    text = text.replace(/\\vphantom\{\}/g, '');
    text = text.replace(/\*\*(.*?)\*\*/g, '\\textbf{$1}');
    text = text.replace(/\$/g, '');
    text = text.replace(/"/g, '\\textquotedblleft ');
    text = text.replace(/"/g, '\\textquotedblright ');
    text = text.replace(/（/g, '\\textnormal{（}');
    text = text.replace(/）/g, '\\textnormal{）}');
    text = text.replace(/：/g, '\\textnormal{：}');
    return text;
  }

  for (const topic of topics) {
    if (!topic.title) continue;
    if (/\$[^$]+\$/.test(topic.title)) {
      await convertTopicToLatex(topic, manifest, processLatexText);
    }
  }
}

/**
 * 步骤8: 处理加粗 **...**
 */
function processBold(context: ConversionContext): void {
  const topics = collectAllTopics(context.currentSheet.rootTopic);
  
  for (const topic of topics) {
    if (!topic.title) continue;
    const boldMatch = topic.title.match(/\*\*(.+?)\*\*/);
    if (boldMatch && boldMatch[1]) {
      // 解析加粗文本为 attributedTitle
      const parts: Array<{ text: string; 'fo:font-weight'?: string }> = [];
      let lastIndex = 0;
      
      const regex = /\*\*(.+?)\*\*/g;
      let match: RegExpExecArray | null;
      
      while ((match = regex.exec(topic.title)) !== null) {
        if (!match[1]) continue;
        
        // 添加加粗前的文本
        if (match.index > lastIndex) {
          parts.push({ text: topic.title.slice(lastIndex, match.index) });
        }
        // 添加加粗文本
        parts.push({ text: match[1], 'fo:font-weight': '700' });
        lastIndex = match.index + (match[0]?.length ?? 0);
      }
      
      // 添加剩余文本
      if (lastIndex < topic.title.length) {
        parts.push({ text: topic.title.slice(lastIndex) });
      }
      
      // 更新 title 和 attributedTitle
      topic.title = parts.map((p) => p.text).join('');
      setTopicAttributedTitle(topic, parts);
    }
  }
}

// 辅助函数
function collectAllTopics(topic: Topic): Topic[] {
  const result: Topic[] = [topic];
  if (topic.children?.attached) {
    for (const child of topic.children.attached) {
      result.push(...collectAllTopics(child));
    }
  }
  return result;
}

function findParent(target: Topic, root: Topic): Topic | undefined {
  if (!root.children?.attached) return undefined;
  
  for (const child of root.children.attached) {
    if (child.id === target.id) return root;
    const found = findParent(target, child);
    if (found) return found;
  }
  
  return undefined;
}

