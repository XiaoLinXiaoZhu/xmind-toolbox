export interface Topic {
  id: string;
  title?: string;
  children?: {
    attached?: Topic[];
  };
  image?: {
    src: string;
    isMathJaxImage?: boolean;
  };
  extensions?: Array<{
    provider: string;
    content: {
      content: string;
    };
  }>;
}

export interface Relationship {
  id: string;
  end1Id: string;
  end2Id: string;
  title?: string;
}

export interface Sheet {
  id: string;
  revisionId?: string;
  class: 'sheet';
  rootTopic: Topic;
  relationships?: Relationship[];
  title?: string;
  [key: string]: any;
}

// XMind 2023+ content.json 顶层结构通常是数组
export type ContentData = Sheet[];

export interface Manifest {
  'file-entries': Record<string, {}>;
}

export interface XmindData {
  content: ContentData;
  manifest: Manifest;
  metadata?: any;
  // 其他文件原样保留（如 resources、Thumbnails 等二进制）
  otherEntries: Map<string, Uint8Array>;
}

export interface TopicWithParent {
  sheetIndex: number;
  topic: Topic;
  parent?: Topic;
}


