// 步骤2: 处理 {#anchor} 标记

import type { Sheet } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';

/**
 * 步骤2的上下文，存储 anchor 与节点ID的映射
 */
export type Step2Context = {
  // anchor名称 -> 节点ID的映射
  anchorMap: Map<string, string>;
};

/**
 * 步骤2: 处理 {#anchor} 标记
 * - 遍历所有节点，查找 {#anchor} 标记
 * - 提取 anchor 名称并创建映射
 * - 从节点的 title 中移除 {#anchor} 标记
 */
export function step2_processAnchors(
  sheet: Sheet,
  context: Step2Context,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 查找 {#anchor} 标记
    const anchorMatch = currentTitle.match(/\{#([^}]+)\}/);

    if (anchorMatch) {
      // 提取 anchor 名称
      const anchorName = anchorMatch[1] || '';

      // 创建映射：anchor名称 -> 节点ID
      context.anchorMap.set(anchorName, topic.id);

      // 从标题中移除 {#anchor} 标记
      const newTitle = currentTitle.replace(/\{#([^}]+)\}/, '').trim();
      topic.title = newTitle;
    }
  }
}

