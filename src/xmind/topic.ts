import type { Topic, TopicProperties, AttributedTitle } from './types';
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
}


