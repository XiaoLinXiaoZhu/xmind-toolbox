// CLI：根据 [content](#ref) 语法创建 relationships

import { loadXmind, saveXmind, collectTopicsWithParents, ensureRelationships } from '../xmind/toolkit';
import { createRelationship } from '../xmind/links';

declare const Bun: {
  argv: string[];
};

declare const process: {
  exit(code?: number): never;
};

const LINK_PATTERN = /^\[(.+?)\]\(#(.+?)\)$/;

type TitleIndexEntry = {
  sheetIndex: number;
  topicId: string;
};

async function main() {
  const args = Bun.argv.slice(2);
  if (args.length < 1) {
    console.error('用法: bun run src/cli/build-links.ts <xmind文件或目录路径>');
    process.exit(1);
  }

  const sourcePath = args[0];
  if (!sourcePath) {
    console.error('未提供路径参数');
    process.exit(1);
  }

  const wrapper = await loadXmind(sourcePath);
  const { data } = wrapper;

  const topics = collectTopicsWithParents(data.content);

  // 1. 建立 title -> topic 列表映射
  const titleIndex = new Map<string, TitleIndexEntry[]>();

  topics.forEach(({ sheetIndex, topic }) => {
    if (!topic.title) return;
    const title = topic.title as string;
    const list = titleIndex.get(title) ?? [];
    list.push({ sheetIndex, topicId: topic.id });
    titleIndex.set(title, list);
  });

  let changed = false;

  // 2. 遍历所有节点，查找 [content](#ref) 形式
  for (const { sheetIndex, topic, parent } of topics) {
    if (!topic.title) continue;
    const match = topic.title.match(LINK_PATTERN);
    if (!match) continue;

    const [, contentText, ref] = match as RegExpMatchArray;
    if (!contentText || !ref) continue;
    if (!parent) continue; // 根节点没有父节点，跳过

    const refTitle = ref as string;
    const relTitle = contentText as string;

    const candidates = titleIndex.get(refTitle);
    if (!candidates || candidates.length === 0) continue;

    const sheet = data.content[sheetIndex];
    if (!sheet) continue;
    const relationships = ensureRelationships(sheet);

    // 删除当前 link 节点：从 parent.children.attached 中移除
    if (parent.children?.attached) {
      parent.children.attached = parent.children.attached.filter((child) => child.id !== topic.id);
    }

    const relFromId = parent.id;
    if (!relFromId) continue;

    // 对所有匹配到的目标，逐一创建 relationship
    for (const target of candidates) {
      const relTargetId = target.topicId;
      if (!relTargetId) continue;

      relationships.push(
        createRelationship({
          fromId: relFromId,
          toId: relTargetId,
          title: relTitle,
        }),
      );
    }

    changed = true;
  }

  if (!changed) {
    console.log('未找到符合 [content](#ref) 语法的节点或未找到匹配的目标节点。');
    return;
  }

  await saveXmind(wrapper);
  console.log('已根据 [content](#ref) 语法创建 relationships 并保存。');
}

main().catch((err) => {
  console.error('错误:', err);
  process.exit(1);
});

