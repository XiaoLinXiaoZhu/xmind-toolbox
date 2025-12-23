# XMind 文件打包说明

XMind 文件实际上是一个 ZIP 压缩包，包含以下文件：
- `content.json` - 思维导图内容
- `manifest.json` - 文件清单
- `metadata.json` - 元数据
- `resources/` - 资源文件目录（图片等）
- `Thumbnails/` - 缩略图目录

## 打包方法

### 方法 1: 使用脚本（推荐）

```bash
bun run pack-xmind.ts [输出文件名]
```

例如：
```bash
bun run pack-xmind.ts output.xmind
```

### 方法 2: 使用 PowerShell (Windows)

```powershell
Compress-Archive -Path content.json,manifest.json,metadata.json,resources,Thumbnails -DestinationPath output.xmind -Force
```

### 方法 3: 使用 7-Zip (Windows)

```bash
7z a -tzip -mx=0 output.xmind content.json manifest.json metadata.json resources Thumbnails
```

注意：使用 `-mx=0` 参数表示不压缩（存储模式），这可能是 XMind 的要求。

### 方法 4: 使用 Git Bash (Windows) 或 Linux/Mac

```bash
zip -r -0 output.xmind content.json manifest.json metadata.json resources/ Thumbnails/
```

注意：使用 `-0` 参数表示不压缩（存储模式）。

### 方法 5: 手动操作

1. 选择所有文件（content.json, manifest.json, metadata.json, resources/, Thumbnails/）
2. 右键 -> 发送到 -> 压缩(zipped)文件夹
3. 将生成的 .zip 文件重命名为 .xmind

## 重要提示

1. **压缩级别**：XMind 文件通常使用存储模式（不压缩），确保使用 `-0` 或 `-mx=0` 参数
2. **文件结构**：文件应该直接在 ZIP 根目录下，不要包含外层文件夹
3. **文件顺序**：虽然通常不重要，但建议按照 manifest.json 中的顺序添加文件
4. **编码**：确保 JSON 文件使用 UTF-8 编码

## 常见问题

### 问题：打包后文件打不开

可能原因：
1. 使用了压缩模式而不是存储模式
2. 文件结构不正确（包含了外层文件夹）
3. 缺少必要的文件（如 manifest.json）
4. JSON 文件编码不正确

解决方法：
- 使用存储模式（`-0` 或 `-mx=0`）
- 确保文件直接在 ZIP 根目录
- 检查 manifest.json 中列出的所有文件是否存在

