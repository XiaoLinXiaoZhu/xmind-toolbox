// 步骤5: 处理 `>` 引用标记

import type { Sheet } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import { setTopicClass } from '../../xmind/topic';

/**
 * 步骤5: 处理 `>` 引用标记
 * - 遍历所有节点，查找以 `> ` 开头的节点
 * - 设置节点 class 为 `minorTopic`
 * - 从节点的 title 中移除 `> ` 前缀
 */
export function step5_processQuotes(
  sheet: Sheet,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 查找以 `> ` 开头的节点
    if (currentTitle.startsWith('> ')) {
      // 设置节点 class 为 minorTopic
      setTopicClass(topic, 'minorTopic');

      // 从标题中移除 `> ` 前缀
      const newTitle = currentTitle.slice(2).trim();
      topic.title = newTitle;
    }
  }
}

