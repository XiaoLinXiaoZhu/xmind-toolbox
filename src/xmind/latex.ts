// LaTeX 相关转换逻辑（最小接口：只负责“把一个节点改成 LaTeX 图片节点”）

import type { Manifest, Topic } from './types';

// 使用 Web Crypto 生成资源文件名（hash）
async function generateResourceName(latexContent: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(latexContent);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hash = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${hash}.png`;
}

/**
 * 将一个 topic 的文本转换为 MathJax 图片节点。
 *
 * 约定：
 * - 调用方已经决定“这个节点需要转换”（例如已经检测过是否包含 $...$）
 * - processLatexText 由外部传入，用于处理原始文本为最终 LaTeX 文本
 */
export async function convertTopicToLatex(
  topic: Topic,
  manifest: Manifest,
  processLatexText: (text: string) => string,
): Promise<void> {
  if (!topic.title) return;

  const fullText = topic.title;
  const processedContent = processLatexText(fullText);

  const resourceName = await generateResourceName(processedContent);
  const resourcePath = `resources/${resourceName}`;
  const imageSrc = `xap:${resourcePath}`;

  // 在 manifest 中注册资源（占位）
  manifest['file-entries'][resourcePath] = {};

  // 删除原有 title，用图片+扩展替代
  delete topic.title;

  topic.image = {
    src: imageSrc,
    isMathJaxImage: true,
  };

  topic.extensions = [
    {
      provider: 'org.xmind.ui.mathJax',
      content: {
        content: processedContent,
      },
    },
  ];
}

