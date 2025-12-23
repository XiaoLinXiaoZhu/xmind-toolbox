// Markdown 转 XMind 转换器

import type { Sheet, XmindData } from '../xmind/types';
import { generateId } from '../xmind/toolkit';
import { step1_buildTree, type Step1Context } from './steps/step1-build-tree';
import { step2_processAnchors, type Step2Context } from './steps/step2-process-anchors';
import { step3_processLinks } from './steps/step3-process-links';
import { step4_processCodeBlockBoundaries } from './steps/step4-process-code-block-boundaries';
import { step5_1_processSideNotes, step5_2_processSummaries } from './steps/step5-process-quotes';
import { step6_processKeyTerms } from './steps/step6-process-key-terms';
import { step7_mergeBodyText } from './steps/step7-merge-body-text';
import { step8_processLatex } from './steps/step8-process-latex';
import { step9_processBold } from './steps/step9-process-bold';

/**
 * 将 Markdown 转换为 XMind ContentData
 */
export async function convertMarkdownToXmind(
  markdown: string,
  xmindData: XmindData,
): Promise<XmindData> {
  const { content } = xmindData;

  // 获取或创建第一个 sheet
  let sheet: Sheet;
  if (content.length > 0 && content[0]) {
    sheet = content[0];
  } else {
    // 创建新的 sheet
    sheet = {
      id: generateId(),
      class: 'sheet',
      rootTopic: {
        id: generateId(),
        title: '未命名',
      },
    };
    content.push(sheet);
  }

  // 创建步骤1的上下文
  const step1Context: Step1Context = {
    bodyTextMap: new Map(),
  };

  // 步骤1: 逐行扫描，创建树状层级结构（保留原始文本）
  step1_buildTree(markdown, sheet, step1Context);

  // 创建步骤2的上下文
  const step2Context: Step2Context = {
    anchorMap: new Map(),
  };

  // 步骤2: 全树遍历，渲染 {#anchor}
  step2_processAnchors(sheet, step2Context);

  // 步骤3: 全树遍历，渲染 [关联文字](#目标节点标题)
  step3_processLinks(sheet, step2Context);

  // 步骤4: 全树遍历，渲染 ```外框标题
  step4_processCodeBlockBoundaries(sheet);

  // 步骤5.1: 全树遍历，渲染 `//` 旁批
  step5_1_processSideNotes(sheet);

  // 步骤5.2: 全树遍历，渲染 `>` 总结
  step5_2_processSummaries(sheet, step1Context);

  // 步骤6: 全树遍历，渲染 `【】`并设置样式
  step6_processKeyTerms(sheet);

  // 步骤7: 全树遍历，合并正文和标题，中间换行，标题粗体
  step7_mergeBodyText(sheet, step1Context);

  // 步骤8: 全树遍历，渲染 `$……$`（注意保留换行）
  await step8_processLatex(sheet, xmindData.manifest);

  // 步骤9: 全树遍历，渲染 `** **` 并设置样式
  step9_processBold(sheet);

  return xmindData;
}

