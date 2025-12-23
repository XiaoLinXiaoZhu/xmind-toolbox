// CLI：根据 [content](#ref) 语法创建 relationships

import { loadXmind, saveXmind } from '../xmind/toolkit';
import { applyContentRefLinks } from '../xmind/links';

declare const Bun: {
  argv: string[];
};

async function main() {
  const args = Bun.argv.slice(2);
  if (args.length < 1) {
    console.error('用法: bun run src/cli/build-links.ts <xmind文件或目录路径>');
    process.exit(1);
  }

  const sourcePath = args[0];

  const wrapper = await loadXmind(sourcePath);
  const { data } = wrapper;

  const changed = applyContentRefLinks(data.content);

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



