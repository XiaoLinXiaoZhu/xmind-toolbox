// 步骤1: 创建树状层级结构（保留原始文本）

import type { Sheet, Topic } from '../../xmind/types';
import { generateId } from '../../xmind/toolkit';

/**
 * 步骤1的上下文，存储正文与节点ID的映射
 */
export type Step1Context = {
  // 正文内容 -> 节点ID的映射
  bodyTextMap: Map<string, string>;
};

/**
 * 行类型枚举
 */
enum LineType {
  H1 = 'h1',           // # 一级标题（给rootTopic）
  H2 = 'h2',           // ## 二级标题
  H3 = 'h3',           // ### 三级标题
  H4 = 'h4',           // #### 四级标题
  LIST = 'list',       // - 列表项（包括代码块标记 ``` 和引用 >，都视为列表项）
  BODY = 'body',       // 正文
}

/**
 * 解析后的行信息
 */
type ParsedLine = {
  type: LineType;
  indent: number;      // 缩进级别（空格数）
  content: string;     // 原始内容（保留完整内容，包括标记）
  rawLine: string;     // 完整原始行
  lineIndex: number;   // 原始行索引
};

/**
 * 解析单行，返回行类型和内容
 */
function parseLine(line: string, lineIndex: number): ParsedLine | null {
  // 空行返回 null
  if (line.trim() === '') return null;

  const trimmed = line.trim();
  const indent = line.length - line.trimStart().length;

  // 一级标题
  if (trimmed.startsWith('# ')) {
    return {
      type: LineType.H1,
      indent: 0,
      content: trimmed.slice(2),
      rawLine: line,
      lineIndex,
    };
  }

  // 二级标题
  if (trimmed.startsWith('## ')) {
    return {
      type: LineType.H2,
      indent: 0,
      content: trimmed.slice(3),
      rawLine: line,
      lineIndex,
    };
  }

  // 三级标题
  if (trimmed.startsWith('### ')) {
    return {
      type: LineType.H3,
      indent: 0,
      content: trimmed.slice(4),
      rawLine: line,
      lineIndex,
    };
  }

  // 四级标题
  if (trimmed.startsWith('#### ')) {
    return {
      type: LineType.H4,
      indent: 0,
      content: trimmed.slice(5),
      rawLine: line,
      lineIndex,
    };
  }

  // 代码块结束 ```（视为列表项，保留完整原始内容）
  if (trimmed === '```') {
    return {
      type: LineType.LIST,
      indent,
      content: trimmed, // 保留完整的 "```"
      rawLine: line,
      lineIndex,
    };
  }

  // 代码块开始 ```标题（视为列表项，保留完整原始内容）
  if (trimmed.startsWith('```')) {
    return {
      type: LineType.LIST,
      indent,
      content: trimmed, // 保留完整的 "```案例分析"
      rawLine: line,
      lineIndex,
    };
  }

  // 引用 > （视为列表项，保留完整原始内容）
  if (trimmed.startsWith('> ')) {
    return {
      type: LineType.LIST,
      indent,
      content: trimmed, // 保留完整的 "> 内容"
      rawLine: line,
      lineIndex,
    };
  }

  // 列表项 - （去除 `- ` 前缀）
  if (trimmed.startsWith('- ')) {
    return {
      type: LineType.LIST,
      indent,
      content: trimmed.slice(2), // 去除 "- " 前缀，只保留内容
      rawLine: line,
      lineIndex,
    };
  }

  // 其他都是正文
  return {
    type: LineType.BODY,
    indent,
    content: trimmed,
    rawLine: line,
    lineIndex,
  };
}

/**
 * 计算缩进层级（按2的倍数计算，即每2个空格为一级）
 */
function getIndentLevel(indent: number): number {
  return Math.floor(indent / 2);
}

/**
 * 判断是否是标记行（需要创建节点的行）
 */
function isMarkerLine(type: LineType): boolean {
  return type !== LineType.BODY;
}

/**
 * 根据行类型和缩进计算节点层级
 * 标题的层级由 # 数量决定，其他由缩进决定
 */
function getNodeLevel(parsed: ParsedLine, parentLevel: number): number {
  switch (parsed.type) {
    case LineType.H1:
      return 0; // 一级标题，但不会作为节点，只给rootTopic
    case LineType.H2:
      return 1; // 固定层级
    case LineType.H3:
      return 2; // 固定层级
    case LineType.H4:
      return 3; // 固定层级
    case LineType.LIST: {
      // 按缩进计算层级（包括代码块标记和引用，它们都是 LIST 类型）
      // 缩进为0：父节点的直接子节点（parentLevel + 1）
      // 缩进为2：父节点的子节点的子节点（parentLevel + 2）
      // 缩进为4：parentLevel + 3，以此类推
      const indentLevel = getIndentLevel(parsed.indent);
      return parentLevel + indentLevel + 1;
    }
    default:
      return parentLevel + 1;
  }
}

/**
 * 创建 Topic 节点
 */
function createTopic(title: string): Topic {
  return {
    id: generateId(),
    title,
  };
}

/**
 * 将节点添加到父节点的 children.attached 中
 */
function addChildToParent(parent: Topic, child: Topic): void {
  if (!parent.children) {
    parent.children = {};
  }
  if (!parent.children.attached) {
    parent.children.attached = [];
  }
  parent.children.attached.push(child);
}

/**
 * 步骤1: 构建树状层级结构
 */
export function step1_buildTree(
  markdown: string,
  sheet: Sheet,
  context: Step1Context,
): void {
  const lines = markdown.split('\n');
  const parsedLines: ParsedLine[] = [];

  // 第一步：解析所有行
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    const parsed = parseLine(line, i);
    if (parsed) {
      parsedLines.push(parsed);
    }
  }

  if (parsedLines.length === 0) {
    // 如果没有内容，设置默认标题
    sheet.rootTopic.title = sheet.rootTopic.title || '未命名';
    return;
  }

  // 第二步：处理一级标题（赋值给 rootTopic.title）
  let startIndex = 0;
  const firstParsed = parsedLines[0];
  if (firstParsed && firstParsed.type === LineType.H1) {
    sheet.rootTopic.title = firstParsed.content;
    startIndex = 1; // 跳过一级标题
  } else {
    sheet.rootTopic.title = sheet.rootTopic.title || '未命名';
  }

  // 第三步：构建树结构并收集正文
  // 使用栈来维护当前路径，栈中存储 topic 和其缩进值
  type StackItem = {
    topic: Topic;
    indent: number;  // 该节点的缩进值
    level: number;   // 该节点的层级（用于标题）
  };
  const stack: StackItem[] = [
    { topic: sheet.rootTopic, indent: -1, level: -1 }, // rootTopic 作为基准
  ];

  let currentBodyLines: string[] = [];
  let lastMarkerTopic: Topic | null = null;

  for (let i = startIndex; i < parsedLines.length; i++) {
    const parsed = parsedLines[i];
    if (!parsed) continue;

    // 如果是标记行（需要创建节点）
    if (isMarkerLine(parsed.type)) {
      // 先处理之前的正文
      if (currentBodyLines.length > 0 && lastMarkerTopic) {
        const bodyText = currentBodyLines.join('\n').trim();
        if (bodyText) {
          context.bodyTextMap.set(lastMarkerTopic.id, bodyText);
        }
        currentBodyLines = [];
      }

      // 对于标题类型，层级由 # 数量决定
      // 对于列表（包括代码块标记和引用），层级由缩进决定
      let nodeLevel: number;
      let nodeIndent: number;

      if (parsed.type === LineType.H2 || parsed.type === LineType.H3 || parsed.type === LineType.H4) {
        // 标题类型：层级固定
        nodeLevel = getNodeLevel(parsed, -1);
        nodeIndent = -1; // 标题不使用缩进比较
      } else {
        // 列表（包括代码块标记和引用）：使用缩进
        nodeIndent = parsed.indent;
        // 弹出栈中缩进大于等于当前缩进的节点（标题除外）
        while (stack.length > 1) {
          const top = stack[stack.length - 1];
          if (!top) break;
          // 如果栈顶是标题（indent=-1），保留它
          if (top.indent === -1) {
            break;
          }
          // 如果栈顶缩进 >= 当前缩进，弹出
          if (top.indent >= nodeIndent) {
            stack.pop();
          } else {
            break;
          }
        }
        // 计算层级：父节点的层级 + 缩进层级差 + 1
        const parentItem = stack[stack.length - 1];
        if (!parentItem) break;
        // 如果父节点是标题（indent=-1），当前节点是父节点的直接子节点
        if (parentItem.indent === -1) {
          nodeLevel = parentItem.level + 1;
        } else {
          // 父节点也是列表，计算缩进差
          const parentIndentLevel = getIndentLevel(parentItem.indent);
          const currentIndentLevel = getIndentLevel(nodeIndent);
          const indentDiff = currentIndentLevel - parentIndentLevel;
          nodeLevel = parentItem.level + indentDiff + 1;
        }
      }

      // 对于标题，也需要调整栈（弹出同级或更深的标题）
      if (parsed.type === LineType.H2 || parsed.type === LineType.H3 || parsed.type === LineType.H4) {
        while (stack.length > 1) {
          const top = stack[stack.length - 1];
          if (!top || top.level < nodeLevel) break;
          stack.pop();
        }
      }

      // 创建新节点（所有类型都使用 parsed.content，保留完整原始内容）
      const newTopic = createTopic(parsed.content);

      // 添加到父节点
      const currentParentItem = stack[stack.length - 1];
      if (!currentParentItem) break;
      addChildToParent(currentParentItem.topic, newTopic);

      // 推入栈
      stack.push({ topic: newTopic, indent: nodeIndent, level: nodeLevel });
      lastMarkerTopic = newTopic;
    } else if (parsed.type === LineType.BODY) {
      // 正文行：收集到当前节点
      currentBodyLines.push(parsed.content);
    }
  }

  // 处理最后的正文
  if (currentBodyLines.length > 0 && lastMarkerTopic) {
    const bodyText = currentBodyLines.join('\n').trim();
    if (bodyText) {
      context.bodyTextMap.set(lastMarkerTopic.id, bodyText);
    }
  }
}
