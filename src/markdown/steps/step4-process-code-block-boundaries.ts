// 步骤4: 处理 ```外框标题 和 ``` 代码块标记

import type { Sheet, Topic } from '../../xmind/types';
import { collectTopicsWithParents } from '../../xmind/toolkit';
import { createBoundaries } from '../../xmind/topic';

/**
 * 步骤4: 处理 ```外框标题 和 ``` 代码块标记
 * - 遍历所有节点，查找 ```标题 和 ``` 结束标记
 * - 确定需要包裹的节点范围（同一父节点下）
 * - 在 ```标题 节点的父节点上创建 boundary
 * - 删除 ```标题 和 ``` 结束标记节点
 */
export function step4_processCodeBlockBoundaries(
  sheet: Sheet,
): void {
  // 获取所有节点（包括 rootTopic）
  const content = [sheet];
  const topics = collectTopicsWithParents(content);

  // 需要删除的节点列表
  const topicsToDelete: Array<{ topic: Topic; parent: Topic | undefined }> = [];

  // 按父节点分组
  const parentMap = new Map<Topic | undefined, Array<{ topic: Topic; index: number }>>();
  for (let i = 0; i < topics.length; i++) {
    const item = topics[i];
    if (!item) continue;
    const { topic, parent } = item;
    if (!parentMap.has(parent)) {
      parentMap.set(parent, []);
    }
    const children = parentMap.get(parent);
    if (children) {
      children.push({ topic, index: i });
    }
  }

  // 对每个父节点下的子节点进行处理
  for (const [parent, children] of parentMap.entries()) {
    if (!parent) continue; // 跳过 rootTopic

    let codeBlockStartIndex = -1;
    let codeBlockStartTopic: Topic | null = null;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (!child) continue;
      const topic = child.topic;
      const currentTitle = topic.title || '';

      // 查找 ```标题（代码块开始标记）
      if (currentTitle.startsWith('```') && currentTitle !== '```') {
        // 代码块开始标记
        codeBlockStartIndex = i;
        codeBlockStartTopic = topic;
        topicsToDelete.push({ topic, parent });
      }
      // 查找 ``` 结束标记
      else if (currentTitle === '```') {
        // 代码块结束标记
        if (codeBlockStartTopic && codeBlockStartIndex !== -1) {
          // 找到对应的开始标记，创建 boundary
          // debug
          // console.log(` id           |  content             |  parentId`)
          // console.log(`${codeBlockStartTopic.id} | ${codeBlockStartTopic.title} | ${parent.id}`);
          // console.log(`${topic.id} | ${topic.title} | ${parent.id}`);
          // console.log(`--------------------------------`);
          // console.log(`${JSON.stringify(children, null, 2)}`);


          // 收集需要包裹的节点：从开始标记到结束标记之间的所有节点
          // 注意：不计算以 > 开头的节点（因为它们未来会被删除）
          const nodesToWrap: Topic[] = [];

          for (let j = codeBlockStartIndex + 1; j < i; j++) {
            const t = children[j];
            if (!t) continue;
            const tTitle = t.topic.title || '';
            // 跳过以 > 开头的节点
            if (!tTitle.startsWith('> ')) {
              nodesToWrap.push(t.topic);
            }
          }

          // 如果有需要包裹的节点，创建 boundary
          if (nodesToWrap.length > 0) {
            // 获取开始标记的标题（去除 ``` 前缀）
            const boundaryTitle = codeBlockStartTopic.title?.slice(3).trim() || '';

            // 在父节点上创建 boundary
            // 计算节点在父节点 children.attached 中的索引
            const attached = parent.children?.attached ?? [];
            const startIndex = attached.indexOf(codeBlockStartTopic);
            const endIndex = attached.indexOf(topic);

            if (startIndex !== -1 && endIndex !== -1) {
              // 计算需要包裹的节点范围（排除 > 开头的节点）
              // 遍历从 startIndex+1 到 endIndex-1 的节点，找到第一个和最后一个非 > 开头的节点
              let from = -1;
              let to = -1;

              for (let j = startIndex + 1; j < endIndex; j++) {
                const t = attached[j];
                if (!t) continue;
                const tTitle = t.title || '';
                // 跳过以 > 开头的节点
                if (!tTitle.startsWith('> ')) {
                  if (from === -1) {
                    from = j; // 第一个非 > 开头的节点
                  }
                  to = j; // 最后一个非 > 开头的节点
                }
              }

              // debug
              // console.log(`from: ${from}, to: ${to}`);
              if (from !== -1 && to !== -1 && from <= to) {
                createBoundaries(parent, boundaryTitle, [{ from, to }]);
              }
            }
          }

          // 标记结束标记为待删除
          topicsToDelete.push({ topic, parent });
        }

        // 重置代码块状态
        codeBlockStartIndex = -1;
        codeBlockStartTopic = null;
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
