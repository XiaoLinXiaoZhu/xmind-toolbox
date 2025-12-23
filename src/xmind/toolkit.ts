// XMind 读写与通用工具函数

import AdmZip from 'adm-zip';
import { XmindData, ContentData, Manifest, Topic, TopicWithParent, Sheet } from './types';

// Bun 类型声明（最小化，避免强依赖）
declare const Bun: {
  file(path: string): {
    json(): Promise<any>;
    text(): Promise<string>;
    arrayBuffer(): Promise<ArrayBuffer>;
    exists(): Promise<boolean>;
  };
  write(path: string, data: string | Uint8Array): Promise<number>;
};

// 生成 UUID（简化版）
export function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// 判断路径是否是 .xmind 文件
function isXmindFile(path: string): boolean {
  return path.toLowerCase().endsWith('.xmind');
}

// 从目录加载（已解包的 XMind）
export async function loadFromDirectory(dir: string): Promise<XmindData> {
  const normalize = (p: string) => (dir.endsWith('/') || dir.endsWith('\\') ? dir + p : `${dir}/${p}`);

  const contentFile = Bun.file(normalize('content.json'));
  const manifestFile = Bun.file(normalize('manifest.json'));
  const metadataFile = Bun.file(normalize('metadata.json'));

  if (!(await contentFile.exists())) {
    throw new Error(`content.json 不存在于目录: ${dir}`);
  }
  if (!(await manifestFile.exists())) {
    throw new Error(`manifest.json 不存在于目录: ${dir}`);
  }

  const content: ContentData = await contentFile.json();
  const manifest: Manifest = await manifestFile.json();
  const metadata = (await metadataFile.exists()) ? await metadataFile.json() : undefined;

  // 目录模式下，二进制资源仍然存磁盘，这里不需要加载到内存
  return {
    content,
    manifest,
    metadata,
    otherEntries: new Map(),
  };
}

// 将修改后的数据保存回目录
export async function saveToDirectory(dir: string, data: XmindData): Promise<void> {
  const normalize = (p: string) => (dir.endsWith('/') || dir.endsWith('\\') ? dir + p : `${dir}/${p}`);

  await Bun.write(normalize('content.json'), JSON.stringify(data.content, null, 4));
  await Bun.write(normalize('manifest.json'), JSON.stringify(data.manifest, null, 4));
  if (data.metadata) {
    await Bun.write(normalize('metadata.json'), JSON.stringify(data.metadata, null, 4));
  }
}

// 从 .xmind 文件加载（内存中解包）
export async function loadFromXmindFile(xmindPath: string): Promise<XmindData> {
  const file = Bun.file(xmindPath);
  if (!(await file.exists())) {
    throw new Error(`XMind 文件不存在: ${xmindPath}`);
  }
  const buffer = await file.arrayBuffer();
  const zip = new AdmZip(Buffer.from(buffer));

  let content: ContentData | undefined;
  let manifest: Manifest | undefined;
  let metadata: any | undefined;
  const otherEntries = new Map<string, Uint8Array>();

  for (const entry of zip.getEntries()) {
    const name = entry.entryName;
    if (entry.isDirectory) continue;
    const data = entry.getData();

    if (name === 'content.json') {
      content = JSON.parse(data.toString('utf-8'));
    } else if (name === 'manifest.json') {
      manifest = JSON.parse(data.toString('utf-8'));
    } else if (name === 'metadata.json') {
      metadata = JSON.parse(data.toString('utf-8'));
    } else {
      otherEntries.set(name, data);
    }
  }

  if (!content) throw new Error('XMind 文件中缺少 content.json');
  if (!manifest) throw new Error('XMind 文件中缺少 manifest.json');

  return { content, manifest, metadata, otherEntries };
}

// 保存为 .xmind 文件（完全在内存中重新打包）
export async function saveToXmindFile(targetPath: string, data: XmindData): Promise<void> {
  const zip = new AdmZip();

  zip.addFile('content.json', Buffer.from(JSON.stringify(data.content, null, 4), 'utf-8'));
  zip.addFile('manifest.json', Buffer.from(JSON.stringify(data.manifest, null, 4), 'utf-8'));
  if (data.metadata) {
    zip.addFile('metadata.json', Buffer.from(JSON.stringify(data.metadata, null, 4), 'utf-8'));
  }

  // 其他资源原样写回
  for (const [name, buf] of data.otherEntries.entries()) {
    zip.addFile(name, Buffer.from(buf));
  }

  const zipBuffer = zip.toBuffer();
  await Bun.write(targetPath, new Uint8Array(zipBuffer));
}

// 根据路径自动加载（目录或 .xmind）
export async function loadXmind(sourcePath: string): Promise<{ data: XmindData; kind: 'dir' | 'file'; path: string }> {
  if (isXmindFile(sourcePath)) {
    const data = await loadFromXmindFile(sourcePath);
    return { data, kind: 'file', path: sourcePath };
  }
  const data = await loadFromDirectory(sourcePath);
  return { data, kind: 'dir', path: sourcePath };
}

// 根据来源自动保存
export async function saveXmind(target: { data: XmindData; kind: 'dir' | 'file'; path: string }): Promise<void> {
  if (target.kind === 'file') {
    await saveToXmindFile(target.path, target.data);
  } else {
    await saveToDirectory(target.path, target.data);
  }
}

// 遍历所有 topic，返回带 parent 信息的列表
export function collectTopicsWithParents(content: ContentData): TopicWithParent[] {
  const result: TopicWithParent[] = [];

  content.forEach((sheet, sheetIndex) => {
    const walk = (topic: Topic, parent?: Topic) => {
      result.push({ sheetIndex, topic, parent });
      if (topic.children?.attached) {
        for (const child of topic.children.attached) {
          walk(child, topic);
        }
      }
    };
    if (sheet.rootTopic) {
      walk(sheet.rootTopic, undefined);
    }
  });

  return result;
}

// 获取或创建 sheet.relationships 数组
export function ensureRelationships(sheet: Sheet): Relationship[] {
  if (!sheet.relationships) {
    sheet.relationships = [];
  }
  return sheet.relationships;
}



