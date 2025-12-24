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
  
  // 解析命令行参数
  let markdownPath: string | undefined;
  let outputPath: string | undefined;
  let templatePath: string | undefined;
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '-t' || arg === '--template') {
      // 下一个参数是模板路径
      templatePath = args[i + 1];
      i++; // 跳过下一个参数
    } else if (!markdownPath) {
      markdownPath = arg;
    } else if (!outputPath) {
      outputPath = arg;
    }
  }
  
  if (!markdownPath || !outputPath) {
    console.error('用法: bun run src/cli/from-markdown.ts [选项] <markdown文件> <输出xmind文件或目录>');
    console.error('选项:');
    console.error('  -t, --template <路径>  指定模板文件夹或 .xmind 文件');
    console.error('示例:');
    console.error('  bun run src/cli/from-markdown.ts input.md output.xmind');
    console.error('  bun run src/cli/from-markdown.ts -t template.xmind input.md output.xmind');
    console.error('  bun run src/cli/from-markdown.ts -t /path/to/template input.md output.xmind');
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
  
  // 使用用户指定的模板路径，或使用默认模板
  const effectiveTemplatePath = templatePath
    ? join(process.cwd(), templatePath)
    : join(process.cwd(), 'src', 'data', 'xmind-template');
  const templateContentFile = join(effectiveTemplatePath, 'content.json');
  
  // 检查模板是否存在（支持 .xmind 文件和模板目录）
  const isTemplateXmindFile = templatePath?.toLowerCase().endsWith('.xmind');
  
  if (isTemplateXmindFile && existsSync(effectiveTemplatePath)) {
    // 用户指定了 .xmind 文件：解压到临时目录
    wrapper = await loadXmind(effectiveTemplatePath);
  } else if (existsSync(templateContentFile)) {
    // 使用默认或指定的模板目录
    copyDirectory(effectiveTemplatePath, tempDir);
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

