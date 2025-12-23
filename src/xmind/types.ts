export type TopicProperties = Record<string, string>;

export type AttributedTitle = {
  text: string;
  // 其他富文本属性，如 "fo:font-weight": "700" 等
  [key: string]: string | undefined;
};

export type TopicClass = 'importantTopic' | 'minorTopic' | 'expiredTopic';

export type Topic = {
  id: string;
  class?: TopicClass;
  title?: string;
  attributedTitle?: AttributedTitle[];
  style?: {
    id?: string;
    properties?: TopicProperties;
  };
  children?: {
    attached?: Topic[];
    summary?: Topic[]; // summary topics live under children.summary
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
  summaries?: SummaryRange[]; // links from parent to summary topics with ranges
  boundaries?: BoundaryRange[]; // topic-level boundaries over attached children
};

export type Relationship = {
  id: string;
  end1Id: string;
  end2Id: string;
  title?: string;
}

export type Sheet = {
  id: string;
  revisionId?: string;
  class: 'sheet';
  rootTopic: Topic;
  relationships?: Relationship[];
  title?: string;
  [key: string]: unknown;
}

// XMind 2023+ content.json 顶层结构通常是数组
export type ContentData = Sheet[];

export type Manifest = {
  'file-entries': Record<string, object>;
}

export type XmindData = {
  content: ContentData;
  manifest: Manifest;
  metadata?: unknown;
  // 其他文件原样保留（如 resources、Thumbnails 等二进制）
  otherEntries: Map<string, Uint8Array>;
}

export type TopicWithParent = {
  sheetIndex: number;
  topic: Topic;
  parent?: Topic;
}

export type SummaryRange = {
  id: string;
  range: string; // e.g. "(0,3)"
  topicId: string; // the summary topic id
};

export type BoundaryRange = {
  id: string;
  range: string; // e.g. "(1,4)"
  title?: string;
};


