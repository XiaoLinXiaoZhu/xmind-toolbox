// links 模块：只提供“创建一条 relationship 对象”的最小函数

import type { Relationship } from './types';
import { generateId } from './toolkit';

export function createRelationship(params: {
  fromId: string;
  toId: string;
  title: string;
}): Relationship {
  const { fromId, toId, title } = params;
  return {
    id: generateId(),
    end1Id: fromId,
    end2Id: toId,
    title,
  };
}

