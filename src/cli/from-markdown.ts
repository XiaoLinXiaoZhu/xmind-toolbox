// CLI：从 Markdown 文件转换为 XMind

import { loadXmind, saveXmind } from '../xmind/toolkit';
import { convertMarkdownToXmind } from '../markdown/converter';
import type { XmindData } from '../xmind/types';
import { existsSync, mkdirSync, readdirSync, copyFileSync, rmSync } from 'fs';
import { join } from 'path';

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
  cwd(): string;
};

/**
 * 递归复制目录
 */
function copyDirectory(src: string, dest: string): void {
  if (!existsSync(dest)) {
    mkdirSync(dest, { recursive: true });
  }

  const entries = readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
    }
  }
}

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

  // 准备临时工作目录
  const tempDir = join(process.cwd(), '.temp', 'xmind-work');
  
  // 清理并创建临时目录
  if (existsSync(tempDir)) {
    rmSync(tempDir, { recursive: true, force: true });
  }
  mkdirSync(tempDir, { recursive: true });

  // 加载模板：复制到临时目录而不是直接使用
  let wrapper: { data: XmindData; kind: 'dir' | 'file'; path: string };
  
  const templatePath = join(process.cwd(), 'src', 'data', 'xmind-template');
  const templateContentFile = join(templatePath, 'content.json');
  
  if (existsSync(templateContentFile)) {
    // 复制模板到临时目录
    copyDirectory(templatePath, tempDir);
    // 从临时目录加载（这样不会修改原始模板）
    wrapper = await loadXmind(tempDir);
  } else {
    // 创建新的 XMind 数据
    wrapper = {
      data: {
        content: [],
        manifest: { 'file-entries': {} },
        metadata: undefined,
        otherEntries: new Map(),
      },
      kind: 'dir',
      path: tempDir,
    };
  }

  // 转换 Markdown
  // 传递完整 XmindData 结构，传递值，而非引用
  wrapper.data = await convertMarkdownToXmind(markdown, JSON.parse(JSON.stringify(wrapper.data)) as XmindData);

  // 保存到临时目录
  await saveXmind(wrapper);

  // 根据输出路径决定最终保存方式
  const isXmindFile = outputPath.toLowerCase().endsWith('.xmind');
  
  if (isXmindFile) {
    // 输出为 .xmind 文件：从临时目录重新加载并打包
    const finalWrapper = await loadXmind(tempDir);
    finalWrapper.kind = 'file';
    finalWrapper.path = outputPath;
    await saveXmind(finalWrapper);
    console.log(`已成功将 Markdown 转换为 XMind 文件: ${outputPath}`);
  } else {
    // 输出为目录：复制临时目录内容到输出目录
    if (existsSync(outputPath)) {
      rmSync(outputPath, { recursive: true, force: true });
    }
    copyDirectory(tempDir, outputPath);
    console.log(`已成功将 Markdown 转换为 XMind 目录: ${outputPath}`);
  }

  // 清理临时目录
  if (existsSync(tempDir)) {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('错误:', err);
  process.exit(1);
});

