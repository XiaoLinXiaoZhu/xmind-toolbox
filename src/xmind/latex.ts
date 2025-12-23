// LaTeX 相关转换逻辑

import { ContentData, Manifest, Topic } from './types';
import { collectTopicsWithParents } from './toolkit';

// 应用 quickAddLatex.ahk 中的额外规则
export function processLatexText(text: string): string {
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

// 将包含 $...$ 的节点替换为 MathJax 图片节点
export async function applyLatexRendering(content: ContentData, manifest: Manifest): Promise<boolean> {
  let modified = false;

  const topics = collectTopicsWithParents(content);

  for (const { topic } of topics) {
    if (!topic.title) continue;
    if (!hasLatexFormula(topic.title)) continue;

    const fullText = topic.title;
    const processedContent = processLatexText(fullText);

    const resourceName = await generateResourceName(processedContent);
    const resourcePath = `resources/${resourceName}`;
    const imageSrc = `xap:${resourcePath}`;

    // 在 manifest 中注册资源（占位）
    manifest['file-entries'][resourcePath] = {};

    // 删除原有 title，用图片+扩展替代
    delete (topic as any).title;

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

    modified = true;
  }

  return modified;
}



