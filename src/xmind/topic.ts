import type {
  Topic,
  TopicProperties,
  AttributedTitle,
  TopicClass,
  SummaryRange,
  BoundaryRange,
} from './types';
import { generateId } from './toolkit';

// 设置/合并 topic 的样式属性（style.properties）
export function setTopicProperties(topic: Topic, properties: TopicProperties): void {
  if (!topic.style) {
    topic.style = { id: generateId(), properties: {} };
  }
  if (!topic.style.properties) {
    topic.style.properties = {};
  }
  Object.assign(topic.style.properties, properties);
}

// 设置 attributedTitle（覆盖）
export function setTopicAttributedTitle(topic: Topic, attributedTitle: AttributedTitle[]): void {
  topic.attributedTitle = attributedTitle;
  // 设置 topic 的 title
  topic.title = attributedTitle.map(item => item.text).join('');
}

// 设置 topic 的 class（严格类型）
export function setTopicClass(topic: Topic, topicClass: TopicClass): void {
  topic.class = topicClass;
}

/**
 * 在父节点上创建 summary：
 * - 默认 range 覆盖所有 attached 子节点（0 ~ attached.length-1）
 * - 可传入多个 range
 * - 每个 range 创建一个 summary topic（children.summary），并在 summaries 中记录 range 与 topicId
 */
export function createSummaries(
  parent: Topic,
  title = '概要',
  ranges?: Array<{ from: number; to: number }>,
): boolean {
  const attached = parent.children?.attached ?? [];
  if (attached.length === 0) return false;

  const normalizedRanges: Array<{ from: number; to: number }> =
    ranges && ranges.length > 0
      ? ranges
      : [{ from: 0, to: attached.length - 1 }];

  if (!parent.children) parent.children = {};
  if (!parent.children.summary) parent.children.summary = [];
  if (!parent.summaries) parent.summaries = [];

  let changed = false;

  for (const r of normalizedRanges) {
    const from = Math.max(0, r.from);
    const to = Math.min(attached.length - 1, r.to);
    if (from > to) continue;

    const summaryTopicId = generateId();
    const summaryRangeId = generateId();

    parent.children.summary.push({
      id: summaryTopicId,
      title,
    });

    const rangeString = `(${from},${to})`;
    const summaryRange: SummaryRange = {
      id: summaryRangeId,
      range: rangeString,
      topicId: summaryTopicId,
    };
    parent.summaries.push(summaryRange);
    changed = true;
  }

  return changed;
}

/**
 * 在父节点上创建 boundary：
 * - 默认 range 覆盖所有 attached 子节点（0 ~ attached.length-1）
 * - 可传入多个 range
 * - 每个 range 在 parent.boundaries 中添加一条记录
 */
export function createBoundaries(
  parent: Topic,
  title: string,
  ranges?: Array<{ from: number; to: number }>,
): boolean {
  const attached = parent.children?.attached ?? [];
  if (attached.length === 0) return false;

  const normalizedRanges: Array<{ from: number; to: number }> =
    ranges && ranges.length > 0
      ? ranges
      : [{ from: 0, to: attached.length - 1 }];

  if (!parent.boundaries) parent.boundaries = [];

  let changed = false;

  for (const r of normalizedRanges) {
    const from = Math.max(0, r.from);
    const to = Math.min(attached.length - 1, r.to);
    if (from > to) continue;

    const boundaryId = generateId();
    const rangeString = `(${from},${to})`;

    const boundary: BoundaryRange = {
      id: boundaryId,
      range: rangeString,
      title,
    };

    parent.boundaries.push(boundary);
    changed = true;
  }

  return changed;
}


