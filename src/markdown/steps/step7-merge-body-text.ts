// 步骤7: 合并正文和标题，中间换行，标题粗体

import type { Sheet } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import type { Step1Context } from './step1-build-tree';

/**
 * 检查文本是否包含 LaTeX 公式（$...$）
 */
function hasLatexFormula(text: string): boolean {
  return /\$[^$]+\$/.test(text);
}

/**
 * 检查文本是否已经包含粗体标记（**...**）
 */
function hasBoldMarkdown(text: string): boolean {
  return /\*\*[^*]+\*\*/.test(text);
}

/**
 * 处理标题加粗：如果包含公式或已有粗体就不添加，否则整个标题用 **标题** 包裹
 */
function processTitleBold(title: string): string {
  // 如果标题为空，直接返回
  if (!title.trim()) {
    return title;
  }

  // 如果已经包含公式或粗体标记，不添加
  if (hasLatexFormula(title) || hasBoldMarkdown(title)) {
    return title;
  }

  // 否则用 **标题** 包裹
  return `**${title}**`;
}

/**
 * 步骤7: 合并正文和标题，中间换行，标题粗体
 */
export function step7_mergeBodyText(
  sheet: Sheet,
  context: Step1Context,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取该节点的正文
    const bodyText = context.bodyTextMap.get(topic.id);

    // 获取当前标题
    const currentTitle = topic.title || '';

    // 处理标题加粗
    const boldTitle = processTitleBold(currentTitle);

    // 合并标题和正文
    if (bodyText && bodyText.trim()) {
      // 有正文：标题（加粗）+ 换行 + 正文
      topic.title = `${boldTitle}\n${bodyText}`;
    } else {
      // 没有正文：只保留标题（不加粗，因为不需要和正文区分）
      topic.title = currentTitle;
    }
  }
}

