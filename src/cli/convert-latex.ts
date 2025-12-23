// CLI：对 XMind 文件或目录应用 LaTeX 渲染

import { loadXmind, saveXmind } from '../xmind/toolkit';
import { applyLatexRendering } from '../xmind/latex';

declare const Bun: {
  argv: string[];
};

async function main() {
  const args = Bun.argv.slice(2);
  if (args.length < 1) {
    console.error('用法: bun run src/cli/convert-latex.ts <xmind文件或目录路径>');
    process.exit(1);
  }

  const sourcePath = args[0];

  const wrapper = await loadXmind(sourcePath);
  const { data } = wrapper;

  const changed = await applyLatexRendering(data.content, data.manifest);

  if (!changed) {
    console.log('未找到包含 LaTeX 公式的节点，无需修改。');
    return;
  }

  await saveXmind(wrapper);
  console.log('已完成 LaTeX 渲染并保存。');
}

main().catch((err) => {
  console.error('错误:', err);
  process.exit(1);
});



