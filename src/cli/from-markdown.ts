// CLI：从 Markdown 文件转换为 XMind

import { loadXmind, saveXmind } from '../xmind/toolkit';
import { convertMarkdownToXmind } from '../markdown/converter';
import type { XmindData } from '../xmind/types';

declare const Bun: {
  argv: string[];
  file(path: string): {
    text(): Promise<string>;
    exists(): Promise<boolean>;
  };
  write(path: string, data: string | Uint8Array): Promise<number>;
};

declare const process: {
  exit(code?: number): never;
};

async function main() {
  const args = Bun.argv.slice(2);
  if (args.length < 2) {
    console.error('用法: bun run src/cli/from-markdown.ts <markdown文件> <输出xmind文件或目录>');
    process.exit(1);
  }

  const markdownPath = args[0];
  const outputPath = args[1];

  if (!markdownPath || !outputPath) {
    console.error('请提供 Markdown 文件路径和输出路径');
    process.exit(1);
  }

  // 读取 Markdown 文件
  const markdownFile = Bun.file(markdownPath);
  if (!(await markdownFile.exists())) {
    console.error(`Markdown 文件不存在: ${markdownPath}`);
    process.exit(1);
  }

  const markdown = await markdownFile.text();

  // 加载模板或创建新的 XMind 数据
  let wrapper: { data: XmindData; kind: 'dir' | 'file'; path: string };
  
  // 尝试从模板目录加载
  const templatePath = './src/data/xmind-template';
  const templateFile = Bun.file(`${templatePath}/content.json`);
  
  if (await templateFile.exists()) {
    wrapper = await loadXmind(templatePath);
  } else {
    // 创建新的 XMind 数据
    wrapper = {
      data: {
        content: [],
        manifest: { 'file-entries': {} },
        metadata: undefined,
        otherEntries: new Map(),
      },
      kind: outputPath.endsWith('.xmind') ? 'file' : 'dir',
      path: outputPath,
    };
  }

  // 转换 Markdown
  const content = await convertMarkdownToXmind(markdown, wrapper.data.manifest);
  wrapper.data.content = content;

  // 保存
  await saveXmind(wrapper);
  console.log(`已成功将 Markdown 转换为 XMind: ${outputPath}`);
}

main().catch((err) => {
  console.error('错误:', err);
  process.exit(1);
});

