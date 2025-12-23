// CLI：将包含 Markdown **加粗** 的标题转换为 attributedTitle

import { loadXmind, saveXmind, collectTopicsWithParents } from '../xmind/toolkit';
import { setTopicAttributedTitle } from '../xmind/topic';
import type { AttributedTitle } from '../xmind/types';

declare const Bun: {
  argv: string[];
};

declare const process: {
  exit(code?: number): never;
};

// 解析 Markdown 风格的 **加粗** 为 attributedTitle 片段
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

async function main() {
  const args = Bun.argv.slice(2);
  if (args.length < 1) {
    console.error('用法: bun run src/cli/convert-attributed-title.ts <xmind文件或目录路径>');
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
  let changed = false;

  for (const { topic } of topics) {
    if (!topic.title) continue;
    const title = topic.title as string;
    if (!title.includes('**')) continue;

    const attributed = parseAttributedTitleFromMarkdown(title);
    if (!attributed) continue;

    // 更新 plain title（去掉 Markdown 标记），并设置 attributedTitle
    const plainTitle = attributed.map((seg) => seg.text).join('');
    topic.title = plainTitle;
    setTopicAttributedTitle(topic, attributed);
    changed = true;
  }

  if (!changed) {
    console.log('未找到包含 Markdown **加粗** 的节点，无需修改。');
    return;
  }

  await saveXmind(wrapper);
  console.log('已根据 Markdown **加粗** 转换为 attributedTitle 并保存。');
}

main().catch((err) => {
  console.error('错误:', (err as Error)?.message || err);
  process.exit(1);
});


