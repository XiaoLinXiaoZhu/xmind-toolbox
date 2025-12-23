// 步骤5: 处理 `//` 旁批和 `>` 总结

import type { Sheet, Topic } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import { setTopicClass } from '../../xmind/topic';
import { createSummaries } from '../../xmind/topic';
import type { Step1Context } from './step1-build-tree';

/**
 * 步骤5.1: 处理 `//` 旁批
 * - 遍历所有节点，查找以 `//` 开头的节点
 * - 设置节点 class 为 `minorTopic`
 * - 从节点的 title 中移除 `//` 前缀
 */
export function step5_1_processSideNotes(
  sheet: Sheet,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 查找以 `//` 开头的节点
    if (currentTitle.startsWith('//')) {
      // 设置节点 class 为 minorTopic
      setTopicClass(topic, 'minorTopic');

      // 从标题中移除 `//` 前缀
      const newTitle = currentTitle.slice(2).trim();
      topic.title = newTitle;
    }
  }
}

/**
 * 步骤5.2: 处理 `>` 总结
 * - 遍历所有节点，查找以 `>` 开头的节点
 * - 为上方所有相邻同级节点创建 summary
 * - 删除 `>` 节点
 */
export function step5_2_processSummaries(
  sheet: Sheet,
  step1Context: Step1Context,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  // 需要删除的节点列表
  const topicsToDelete: Array<{ topic: Topic; parent: Topic | undefined }> = [];

  for (const { topic, parent } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 查找以 `>` 开头的节点
    if (currentTitle.startsWith('>')) {
      // 查找上方所有相邻同级节点，创建 summary
      if (parent && parent.children?.attached) {
        const attached = parent.children.attached;
        const currentIndex = attached.indexOf(topic);

        if (currentIndex > 0) {
          // 收集上方所有相邻同级节点
          const nodesToSummarize: Topic[] = [];
          for (let i = currentIndex - 1; i >= 0; i--) {
            const sibling = attached[i];
            if (!sibling) continue;
            // 跳过其他 `>` 节点
            if (sibling.title && !sibling.title.startsWith('>')) {
              nodesToSummarize.push(sibling);
            }
          }

          // 如果有需要总结的节点，创建 summary
          if (nodesToSummarize.length > 0) {
            // 查询是否有正文
            const summaryContent = nodesToSummarize
              .map((t) => step1Context.bodyTextMap.get(t.id) || '')
              .filter((text) => text.trim() !== '')
              .join('\n');

            // summary 内容：如果有正文则追加，否则使用默认内容
            const summaryTitle = summaryContent || '概要';

            // 创建 summary
            createSummaries(parent, summaryTitle, [
              { from: 0, to: nodesToSummarize.length - 1 },
            ]);
          }
        }

        // 标记当前节点为待删除
        topicsToDelete.push({ topic, parent });
      }
    }
  }

  // 删除所有标记为待删除的节点
  for (const { topic, parent } of topicsToDelete) {
    if (parent && parent.children?.attached) {
      const index = parent.children.attached.indexOf(topic);
      if (index !== -1) {
        parent.children.attached.splice(index, 1);
      }
    }
  }
}
