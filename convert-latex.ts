// 类型声明
declare const Bun: {
  file(path: string): { 
    json(): Promise<any>;
    exists(): Promise<boolean>;
  };
  write(path: string, data: string): Promise<number>;
};

declare const process: {
  exit(code?: number): never;
  cwd(): string;
  argv: string[];
};

// 获取工作目录（从参数或使用当前目录）
function getWorkDir(): string {
  const args = typeof Bun !== 'undefined' && (Bun as any).argv 
    ? (Bun as any).argv.slice(2)
    : (typeof process !== 'undefined' && process.argv ? process.argv.slice(2) : []);
  
  if (args.length > 0) {
    return args[0];
  }
  return '.';
}

// 规范化路径（处理相对路径和绝对路径）
function normalizePath(path: string, baseDir: string): string {
  // 统一使用正斜杠，但保留 Windows 盘符
  let normalized = path.replace(/\\/g, '/');
  let base = baseDir.replace(/\\/g, '/');
  
  // 如果是绝对路径（Windows 盘符或 Unix 根路径）
  if (/^[A-Za-z]:/.test(normalized) || normalized.startsWith('/')) {
    return normalized;
  }
  
  // 相对路径处理
  const parts = normalized.split('/').filter(p => p !== '');
  const baseParts = base.split('/').filter(p => p !== '');
  
  for (const part of parts) {
    if (part === '..') {
      if (baseParts.length > 0) {
        baseParts.pop();
      }
    } else if (part !== '.') {
      baseParts.push(part);
    }
  }
  
  // 如果是 Windows 路径，保持盘符格式
  if (/^[A-Za-z]:/.test(base)) {
    return baseParts.join('/');
  }
  
  return '/' + baseParts.join('/');
}

// 转义 PowerShell 路径中的特殊字符
function escapePowerShellPath(path: string): string {
  // 如果路径包含空格或特殊字符，需要用引号包裹
  if (path.includes(' ') || path.includes('(') || path.includes(')') || path.includes('[') || path.includes(']')) {
    return `"${path.replace(/"/g, '`"')}"`;
  }
  return path;
}

interface Topic {
  id?: string;
  title?: string;
  children?: {
    attached?: Topic[];
  };
  image?: {
    src: string;
    isMathJaxImage: boolean;
  };
  extensions?: Array<{
    provider: string;
    content: {
      content: string;
    };
  }>;
}

interface Sheet {
  rootTopic?: Topic;
}

interface ContentData extends Array<Sheet> {}

interface Manifest {
  'file-entries': Record<string, {}>;
}

// 应用额外规则处理 LaTeX 文本
function processLatexText(text: string): string {
  // 清除 \vphantom{}
  text = text.replace(/\\vphantom\{\}/g, '');
  
  // Markdown **加粗** 转 LaTeX
  text = text.replace(/\*\*(.*?)\*\*/g, '\\textbf{$1}');
  
  // 清除 $
  text = text.replace(/\$/g, '');
  
  // 中文引号替换
  text = text.replace(/"/g, '\\textquotedblleft ');
  text = text.replace(/"/g, '\\textquotedblright ');
  
  // 中文括号替换为正常字体
  text = text.replace(/（/g, '\\textnormal{（}');
  text = text.replace(/）/g, '\\textnormal{）}');
  
  // 中文冒号替换为正常字体
  text = text.replace(/：/g, '\\textnormal{：}');
  
  return text;
}

// 生成资源文件名（使用 hash）
async function generateResourceName(latexContent: string): Promise<string> {
  // 使用 Web Crypto API
  const encoder = new TextEncoder();
  const data = encoder.encode(latexContent);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hash = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  return `${hash}.png`;
}

// 检查文本是否包含 LaTeX 公式
function hasLatexFormula(text: string): boolean {
  return /\$[^$]+\$/.test(text);
}

// 提取 LaTeX 公式内容
function extractLatexContent(text: string): string {
  const matches = text.match(/\$([^$]+)\$/g);
  if (!matches) return '';
  
  // 提取所有公式并合并
  return matches.map(m => m.replace(/\$/g, '')).join(' ');
}

// 生成 UUID 格式的 ID
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// 递归处理节点
async function processTopic(topic: Topic, manifest: Manifest): Promise<boolean> {
  let modified = false;
  
  if (topic.title && hasLatexFormula(topic.title)) {
    // 提取完整的 title 文本（包括公式外的文本）
    const fullText = topic.title;
    // 应用处理规则处理完整文本
    const processedContent = processLatexText(fullText);
    
    // 生成资源文件名
    const resourceName = await generateResourceName(processedContent);
    const resourcePath = `resources/${resourceName}`;
    const imageSrc = `xap:${resourcePath}`;
    
    // 在 manifest 中注册资源
    manifest['file-entries'][resourcePath] = {};
    
    // 移除 title，替换为图片节点
    delete topic.title;
    
    // 在当前节点上添加 image 和 extensions（替换而不是追加）
    topic.image = {
      src: imageSrc,
      isMathJaxImage: true
    };
    
    topic.extensions = [
      {
        provider: 'org.xmind.ui.mathJax',
        content: {
          content: processedContent
        }
      }
    ];
    
    modified = true;
  }
  
  // 递归处理子节点
  if (topic.children?.attached) {
    for (const child of topic.children.attached) {
      if (await processTopic(child, manifest)) {
        modified = true;
      }
    }
  }
  
  return modified;
}

// 主函数
async function main() {
  try {
    // 获取工作目录
    const workDir = getWorkDir();
    const contentPath = `${workDir}/content.json`;
    const manifestPath = `${workDir}/manifest.json`;
    
    console.log(`工作目录: ${workDir}\n`);
    
    // 读取文件
    const contentFile = Bun.file(contentPath);
    const manifestFile = Bun.file(manifestPath);
    
    // 检查文件是否存在
    if (!(await contentFile.exists())) {
      throw new Error(`文件不存在: ${contentPath}`);
    }
    if (!(await manifestFile.exists())) {
      throw new Error(`文件不存在: ${manifestPath}`);
    }
    
    const contentData: ContentData = await contentFile.json();
    const manifest: Manifest = await manifestFile.json();
    
    let hasChanges = false;
    
    // 处理所有 sheet
    for (const sheet of contentData) {
      if (sheet.rootTopic) {
        if (await processTopic(sheet.rootTopic, manifest)) {
          hasChanges = true;
        }
      }
    }
    
    if (hasChanges) {
      // 保存文件
      await Bun.write(contentPath, JSON.stringify(contentData, null, 4));
      await Bun.write(manifestPath, JSON.stringify(manifest, null, 4));
      console.log('转换完成！已更新 content.json 和 manifest.json\n');
      
      // 生成 PowerShell 压缩命令
      // 获取绝对路径
      let absWorkDir: string;
      if (workDir === '.' || workDir === './') {
        absWorkDir = process.cwd().replace(/\\/g, '/');
      } else if (/^[A-Za-z]:/.test(workDir) || workDir.startsWith('/')) {
        absWorkDir = workDir.replace(/\\/g, '/');
      } else {
        absWorkDir = normalizePath(workDir, process.cwd());
      }
      
      // 转换为 Windows 路径格式（使用反斜杠）
      const windowsPath = absWorkDir.replace(/\//g, '\\');
      const escapedPath = escapePowerShellPath(windowsPath);
      const outputFile = escapePowerShellPath(`${windowsPath}\\output.xmind`);
      
      console.log('='.repeat(60));
      console.log('请复制以下 PowerShell 命令进行打包：');
      console.log('='.repeat(60));
      console.log(`cd ${escapedPath}`);
      console.log(`Compress-Archive -Path content.json,manifest.json,metadata.json,resources,Thumbnails -DestinationPath ${outputFile} -Force`);
      console.log('='.repeat(60));
    } else {
      console.log('未找到包含 LaTeX 公式的节点');
    }
  } catch (error: any) {
    console.error('错误:', error.message || error);
    if (typeof process !== 'undefined' && process.exit) {
      process.exit(1);
    }
  }
}

main();

