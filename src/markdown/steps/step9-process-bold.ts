// 步骤9: 处理 `** **` 加粗样式

import type { Sheet } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import { setTopicAttributedTitle } from '../../xmind/topic';
import type { AttributedTitle } from '../../xmind/types';

/**
 * 解析 Markdown 风格的 **加粗** 为 attributedTitle 片段
 */
function parseAttributedTitleFromMarkdown(source: string): AttributedTitle[] | null {
  if (!source.includes('**')) return null;

  const segments: AttributedTitle[] = [];
  let buffer = '';
  let i = 0;
  let bold = false;

  while (i < source.length) {
    if (source[i] === '*' && source[i + 1] === '*') {
      // 写入当前缓冲区
      if (buffer) {
        segments.push(
          bold
            ? { text: buffer, 'fo:font-weight': '700' }
            : { text: buffer },
        );
        buffer = '';
      }
      bold = !bold;
      i += 2;
      continue;
    }
    buffer += source[i];
    i += 1;
  }

  if (buffer) {
    segments.push(
      bold
        ? { text: buffer, 'fo:font-weight': '700' }
        : { text: buffer },
    );
  }

  // 如果加粗标记不成对（奇数个 **），则放弃转换，返回 null
  const starCount = (source.match(/\*\*/g) || []).length;
  if (starCount % 2 !== 0) return null;

  return segments;
}

/**
 * 步骤9: 处理 `** **` 加粗样式
 * - 遍历所有节点，查找包含 `**加粗**` 的节点
 * - 将 `**加粗**` 转换为 attributedTitle
 */
export function step9_processBold(
  sheet: Sheet,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 解析 Markdown 风格的 **加粗**
    const attributedTitle = parseAttributedTitleFromMarkdown(currentTitle);

    if (attributedTitle) {
      // 设置 attributedTitle
      setTopicAttributedTitle(topic, attributedTitle);
    }
  }
}

