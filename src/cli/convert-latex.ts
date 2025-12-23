// CLI：对 XMind 文件或目录应用 LaTeX 渲染

import { loadXmind, saveXmind, collectTopicsWithParents } from '../xmind/toolkit';
import { convertTopicToLatex } from '../xmind/latex';

declare const Bun: {
  argv: string[];
};

declare const process: {
  exit(code?: number): never;
};

// quickAddLatex.ahk 的文本处理规则
function defaultProcessLatexText(text: string): string {
  // 清除 \vphantom{}
  text = text.replace(/\\vphantom\{\}/g, '');

  // Markdown **加粗** 转 LaTeX
  text = text.replace(/\*\*(.*?)\*\*/g, '\\textbf{$1}');

  // 清除 $
  text = text.replace(/\$/g, '');

  // 中文引号替换
  text = text.replace(/“/g, '\\textquotedblleft ');
  text = text.replace(/”/g, '\\textquotedblright ');

  // 中文括号替换为正常字体
  text = text.replace(/（/g, '\\textnormal{（}');
  text = text.replace(/）/g, '\\textnormal{）}');

  // 中文冒号替换为正常字体
  text = text.replace(/：/g, '\\textnormal{：}');

  return text;
}

// 检查文本是否包含 LaTeX 公式（$...$）
function hasLatexFormula(text: string): boolean {
  return /\$[^$]+\$/.test(text);
}

async function main() {
  const args = Bun.argv.slice(2);
  if (args.length < 1) {
    console.error('用法: bun run src/cli/convert-latex.ts <xmind文件或目录路径>');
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
    if (!hasLatexFormula(title)) continue;

    await convertTopicToLatex(topic, data.manifest, defaultProcessLatexText);
    changed = true;
  }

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

