# 文本账单端到端分类模型对比（2026-08-15）

## 结论

分类模型必须直接接收用户文本并独立输出交易类型、父分类、子分类或拒识。规则解析器只作为同一金标集上的独立对照，不再为模型提供交易类型、不再决定模型是否运行，也不参与模型结果计算。

本轮已按该口径使用 GPU 训练联合 BGE 候选，并继续加入显式父类拒识与困难负例。增强版在开发集上把普通收支父类端到端准确率从 53.06% 提高到 60.20%，风险类型/拒识准确率从 45% 提高到 70%，风险错误分类率从 15% 降到 5%；但类型准确率仍只有 69.23%。词汇隔离合成保留集的类型/父类准确率也只有 75%/58.33%，因此仍不满足上线条件。

## 正确架构

```mermaid
flowchart LR
    A["原始文字输入"] --> B["隐私归一化"]
    B --> M["端到端模型"]
    M --> O["类型 + 父类 + 子类 / ABSTAIN"]
    A --> R["规则解析器基线"]
    M -. "独立评分" .-> G["人工金标"]
    R -. "独立评分" .-> G
```

生产路径只包含 `文字 -> 隐私归一化 -> 模型 -> 最终语义分类`。金额、日期、账户等结构化字段可以由后续字段抽取器处理，但它不能决定模型的交易类型和分类。

旧接口 `classify(text, type)` 是解析器耦合的类别补全接口。目标接口已定义为 `classify(text)`，输入中没有规则类型或规则类别。

## 输入与输出示例

输入：

```json
{
  "text": "上月发票报销款到账430元"
}
```

模型实际接收的隐私归一化文本：

```text
上月发票报销款到账 <AMOUNT>
```

输出：

```json
{
  "modelId": "bge-small-zh-v1.5-joint",
  "modelVersion": "research-2026-08-15",
  "taxonomyVersion": 1,
  "transactionType": "REIMBURSEMENT",
  "typeTop1Probability": 0.97,
  "typeTop2Probability": 0.02,
  "calibratedConfidence": 0.94,
  "abstained": false,
  "latencyMs": 18
}
```

普通支出可以同时输出分类：

```json
{
  "transactionType": "EXPENSE",
  "parentCategoryKey": "expense.transport",
  "subcategoryKey": "expense.transport.metro",
  "typeTop1Probability": 0.96,
  "typeTop2Probability": 0.02,
  "categoryTop1Probability": 0.91,
  "categoryTop2Probability": 0.05,
  "calibratedConfidence": 0.89,
  "abstained": false
}
```

多事件、否定或信息不足时应拒识，而不是猜分类：

```json
{
  "typeTop1Probability": 0.43,
  "typeTop2Probability": 0.39,
  "calibratedConfidence": 0.21,
  "abstained": true,
  "reason": "MULTI_EVENT"
}
```

`REFUND`、`REIMBURSEMENT`、转账和借贷等特殊交易类型不强制输出普通收支分类。

## 端到端评测口径

- 正类 104 条：支出 65 条、收入 33 条、退款 3 条、报销 3 条。
- 普通类别指标只评测 98 条 `EXPENSE/INCOME`；退款和报销只评测交易类型。
- 风险集 20 条，覆盖转账、充值、借贷、多事件、否定、泛化消费和个人收付款。
- 模型与规则都从原始文本独立开始；任何一方的输出都不作为另一方输入。
- 父类阈值为 confidence/margin `0.82/0.18`，子类为 `0.78/0.15`。
- 挑战集是开发集，不是独立采集的盲测集，指标只能用于发现问题和筛选候选。

## 端到端结果

| 独立分支                    | 类型准确率 | 父类端到端准确率 | 父类覆盖率 | 父类选择性准确率 | 子类端到端准确率 | 风险类型/拒识准确率 | 风险错误分类率 |
| --------------------------- | ---------: | ---------------: | ---------: | ---------------: | ---------------: | ------------------: | -------------: |
| 规则解析器基线              |     30.77% |            9.18% |     16.33% |           56.25% |            4.62% |             **70%** |            10% |
| BGE 冻结编码器 + 联合线性头 |     51.92% |           32.65% |     36.73% |           88.89% |           23.08% |                 35% |        **10%** |
| BGE GPU 全参数联合微调      | **71.15%** |           53.06% |     57.14% |       **92.86%** |       **36.92%** |                 45% |            15% |
| BGE GPU + 类型/拒识增强     |     69.23% |       **60.20%** | **65.31%** |           92.19% |           33.85% |             **70%** |         **5%** |

父类“选择性准确率”只描述模型已经决定输出的样本，不能替代端到端准确率。增强版通过显式 `ABSTAIN` 提高了父类覆盖和安全性，但类型正确率没有同步提高，说明继续堆叠同质模板的收益已经很低。

在已知正确交易类型的诊断实验中，GPU 候选父类原始 Top-1 为 89.42%，说明类别头不是唯一瓶颈；真正的主要问题是从自由文本判断交易语义、拒识风险表达，以及训练数据与真实语言之间的分布差距。该诊断结果不计入端到端对比。

## 增强数据与保留集

- 新增 765 条交易类型数据，覆盖十种产品交易语义及 `ABSTAIN`。
- 新增 415 条父类数据，其中包含普通支出/收入在类别信息不足时的显式 `ABSTAIN`。
- 生成器会检查增强训练文本与现有 104+20 条开发集是否完全重复，发现重复即失败。
- 另建 32 条正类和 19 条风险表达的词汇隔离合成保留集，不参与训练或初始阈值选择。
- 最接近的公开数据 Banking77 是英文银行客服问句，任务和语言均不匹配。本轮只借鉴其 fallback/hard-negative 设计，没有直接把翻译文本当成真实中文记账数据。

保留集结果：

| 指标                | 保守阈值结果 |
| ------------------- | -----------: |
| 类型准确率          |       75.00% |
| 父类端到端准确率    |       58.33% |
| 父类覆盖率          |       62.50% |
| 父类选择性准确率    |       93.33% |
| 风险类型/拒识准确率 |       68.42% |
| 风险错误分类率      |       10.53% |

开发集阈值网格可以把父类端到端准确率提高到 62.24%，但同一阈值在保留集上会把父类选择性准确率从 93.33% 降到 83.33%，没有泛化，因此不采用放宽后的阈值。

## GPU 训练记录

- GPU：NVIDIA GeForce RTX 3050 Laptop GPU（4 GiB）
- Conda：`D:\miniconda\envs\pytorch_serial`
- PyTorch/CUDA：2.3.1 / 11.8
- Transformers：4.46.3
- 基座：`BAAI/bge-small-zh-v1.5@7999e1d3359715c523056ef9478215996d62a620`
- 训练数据：8,261 个多任务样本，16 个任务头，5 epochs，batch 32，最大长度 48，FP16
- 用时：57.6 秒
- 峰值 CUDA 显存：503,770,624 bytes
- 研究候选保存在 `build/bill-classifier-candidates/bge-small-zh-v1.5-joint-gpu-finetuned`，未接入 App。

训练前已修正一个关键冲突：原训练生成器把 `income.refund` 和 `income.reimbursement` 同时作为普通 `INCOME` 类型样本，而联合类型头又把相似文本标为 `REFUND/REIMBURSEMENT`。本轮将它们统一为特殊交易类型。

## 为什么当前候选不能上线

1. 现有数据主要由类别词和固定模板合成。全参数微调很快把训练损失降至 0.010，但保留集类型准确率只有 75%，这是典型的数据覆盖不足。
2. 开发集风险错误分类率已降到 5%，但保留集仍为 10.53%，远高于生产门槛。
3. “礼物、宽带、请客、路由器”等存在合理多标签解释。正式金标必须规定判定政策或允许可接受答案集合。
4. 开发挑战集参与了问题分析，不能用于最终验收；还需要按用户、商户和近似模板分组的冻结盲测集。

## 下一轮训练与验收

1. 收集 1,000–3,000 条授权、去标识化的真实文字/ASR 文本，保留口语、省略、同音替换和识别噪声；按用户和近似模板分组切分。
2. 单独建设交易类型数据，均衡覆盖十类产品语义及 `ABSTAIN`，尤其补充转账方向、借贷、还款、退款未发生、预期报销、否定和多事件。
3. 分类标签只绑定普通 `EXPENSE/INCOME`。特殊类型不再重复标成 `income.refund/reimbursement` 类别。
4. 先训练冻结编码器联合头，再比较低学习率解冻后两层与全量微调；温度缩放与阈值只能在独立校准集上完成。
5. 正式门槛建议：类型准确率至少 95%，普通父类端到端准确率至少 90%，已输出分类准确率至少 97%，风险错误分类率不高于 0.5%。未通过时保持拒识并进入人工确认。
6. 通过冻结盲测后再导出 ONNX、做 INT8 量化，并在 Android/iOS 真机测试包体、P95 延迟和峰值内存。

## 模型选择依据

- BGE-small-zh-v1.5 为 4 层、hidden size 512、8 个 attention heads 的 MIT 模型，适合作为本轮小型中文语义基座。
- UER `chinese_roberta_L-4_H-512` 在此前相同冻结特征对比中低于 BGE。
- HFL `rbt3` 为 3 层、hidden size 768，权重更大，本轮没有优先于已实测 BGE 的证据。
- ONNX Runtime Mobile 支持 Android/iOS，模型通过后可再验证 INT8 量化和裁剪运行时。

参考资料：

- [BGE-small-zh-v1.5 配置](https://huggingface.co/BAAI/bge-small-zh-v1.5/blob/main/config.json)
- [Banking77 数据集说明](https://huggingface.co/datasets/mteb/banking77)
- [UER Chinese RoBERTa L4-H512](https://huggingface.co/uer/chinese_roberta_L-4_H-512)
- [HFL rbt3 配置](https://huggingface.co/hfl/rbt3/blob/main/config.json)
- [ONNX Runtime Mobile](https://onnxruntime.ai/docs/tutorials/mobile/)
- [ONNX Runtime 量化](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html)
