// 步骤3: 处理 [关联文字](#目标节点标题) 链接

import type { Sheet, Topic } from '../../xmind/types';
import { collectTopicsWithParents, ensureRelationships, generateId } from '../../xmind/toolkit';
import type { Step2Context } from './step2-process-anchors';

/**
 * 步骤3: 处理 [关联文字](#目标节点标题) 链接
 * - 遍历所有节点，查找 [text](#anchor) 格式
 * - 提取关联文字和目标 anchor
 * - 从 anchorMap 中查找目标节点ID
 * - 创建关联线（Relationship），起点为当前节点的父节点，终点为目标节点
 * - 删除当前节点（指令节点）
 */
export function step3_processLinks(
  sheet: Sheet,
  step2Context: Step2Context,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  // 需要删除的节点列表（不能在遍历时直接删除）
  const topicsToDelete: Array<{ topic: Topic; parent: Topic | undefined }> = [];

  for (const { topic, parent } of topics) {
    // 获取当前标题
    const currentTitle = topic.title || '';

    // 查找 [text](#anchor) 格式
    const linkMatch = currentTitle.match(/\[([^\]]+)\]\(#([^)]+)\)/);

    if (linkMatch) {
      // 提取关联文字和目标 anchor
      const linkText = linkMatch[1];
      const targetAnchor = linkMatch[2];
      
      if (!targetAnchor) continue;
      // 从 anchorMap 中查找目标节点ID
      const targetTopicId = step2Context.anchorMap.get(targetAnchor);

      if (targetTopicId) {
        // 找到目标节点，创建关联线
        // 起点：当前节点的父节点
        // 终点：目标节点
        if (parent) {
          const relationships = ensureRelationships(sheet);
          const relationship = {
            id: generateId(),
            end1Id: parent.id,
            end2Id: targetTopicId,
            title: linkText,
          };
          relationships.push(relationship);
        }

        // 标记当前节点为待删除
        topicsToDelete.push({ topic, parent });
      }
      // 如果找不到目标 anchor，不创建关联线，但删除当前节点
      else {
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

