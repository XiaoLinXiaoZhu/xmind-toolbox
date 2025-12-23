// 自定义语法 [content](#ref) → relationships

import { ContentData, TopicWithParent } from './types';
import { collectTopicsWithParents, generateId, ensureRelationships } from './toolkit';

const LINK_PATTERN = /^\[(.+?)\]\(#(.+?)\)$/;

interface TitleIndexEntry {
  sheetIndex: number;
  topicId: string;
}

// 应用自定义链接语法：
// 当某个节点的 title 为 [content](#ref)，且存在 title === ref 的节点时，
// 在 relationships 中添加一条从「该节点的父节点」指向「目标节点」的关系，title 为 content。
export function applyContentRefLinks(content: ContentData): boolean {
  let modified = false;

  const topics = collectTopicsWithParents(content);

  // 1. 建立 title -> topic 列表映射
  const titleIndex = new Map<string, TitleIndexEntry[]>();

  for (const { sheetIndex, topic } of topics) {
    if (!topic.title) continue;
    const list = titleIndex.get(topic.title) ?? [];
    list.push({ sheetIndex, topicId: topic.id });
    titleIndex.set(topic.title, list);
  }

  // 2. 遍历所有节点，查找 [content](#ref) 形式
  for (const { sheetIndex, topic, parent } of topics) {
    if (!topic.title) continue;
    const match = topic.title.match(LINK_PATTERN);
    if (!match) continue;

    const [, contentText, ref] = match;
    if (!parent) continue; // 根节点没有父节点，跳过

    const candidates = titleIndex.get(ref);
    if (!candidates || candidates.length === 0) continue;

    // 暂定：如果有多个同名节点，选第一个
    const target = candidates[0];

    const sheet = content[sheetIndex];
    const relationships = ensureRelationships(sheet);

    relationships.push({
      id: generateId(),
      end1Id: parent.id,
      end2Id: target.topicId,
      title: contentText,
    });

    modified = true;
  }

  return modified;
}



