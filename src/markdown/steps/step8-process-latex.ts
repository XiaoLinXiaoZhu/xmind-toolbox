// 步骤8: 处理 `$……$` LaTeX 公式

import type { Sheet, Manifest } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import { convertTopicToLatex } from '../../xmind/latex';

/**
 * 应用额外规则处理 LaTeX 文本
 */
function processLatexText(text: string): string {
  // Markdown **加粗** 转 LaTeX
  text = text.replace(/\*\*(.*?)\*\*/g, '\\textbf{$1}');

  // 清除 $
  text = text.replace(/\$/g, '');

  // 中文引号替换
  text = text.replace(/"/g, '\\textquotedblleft ');
  text = text.replace(/"/g, '\\textquotedblright ');

  // 中文括号替换为正常字体
  text = text.replace(/（/g, '\\textnormal{（}');
  text = text.replace(/）/g, '\\textnormal{）}');

  // 中文冒号替换为正常字体
  text = text.replace(/：/g, '\\textnormal{：}');

  // 换行符转换为 LaTeX 的 \\
  text = text.replace(/\n/g, ' \\\\ ');

  return text;
}

/**
 * 检查文本是否包含 LaTeX 公式（$...$）
 */
function hasLatexFormula(text: string): boolean {
  return /\$[^$]+\$/.test(text);
}

/**
 * 步骤8: 处理 `$……$` LaTeX 公式
 * - 遍历所有节点，查找包含 LaTeX 公式的节点
 * - 将包含 LaTeX 公式的节点转换为 MathJax 图片节点
 * - 保留 LaTeX 中的换行（转换为 \\）
 */
export async function step8_processLatex(
  sheet: Sheet,
  manifest: Manifest,
): Promise<void> {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 检查是否包含 LaTeX 公式
    if (hasLatexFormula(currentTitle)) {
      // 转换为 MathJax 图片节点
      await convertTopicToLatex(topic, manifest, processLatexText);
    }
  }
}

