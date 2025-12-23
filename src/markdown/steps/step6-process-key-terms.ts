// 步骤6: 处理 `【】` 关键名词标记

import type { Sheet } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import { setTopicClass } from '../../xmind/topic';

/**
 * 步骤6: 处理 `【】` 关键名词标记
 * - 遍历所有节点，查找以 `【` 开头并以 `】` 结尾的节点
 * - 设置节点 class 为 `importantTopic`
 * - 保留 `【` 和 `】` 标记
 */
export function step6_processKeyTerms(
  sheet: Sheet,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 查找以 `【` 开头并以 `】` 结尾的节点
    if (currentTitle.startsWith('【') && currentTitle.endsWith('】')) {
      // 设置节点 class 为 importantTopic
      setTopicClass(topic, 'importantTopic');
    }
  }
}

