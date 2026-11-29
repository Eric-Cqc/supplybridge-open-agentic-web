# SupplyBridge 产品需求文档（中文）

版本：0.1 · 日期：2026-11-28 · 状态：可运行原型，商业数据全模拟

## 1. 产品定义

SupplyBridge 是面向制造业采购与供应链恢复团队的开放 Agentic Web 协作工作台。发生断供、质量停线或运输延误时，采购方把需求约束发布为结构化任务，由买方浏览器在用户逐站授权后，组合独立供应商、质量服务商与物流服务商发布的 Agent Network，收集可比较的报价与证据。

它不是一个“万能采购聊天机器人”，也不是替代 ERP 的自动下单系统。产品价值在于：不同组织无需加入同一 SaaS 平台，也能通过公开、可解析的 Agent Network 描述向买方暴露能力；买方保留供应商选择权、数据披露权与写操作确认权。

## 2. 用户与问题

- 主要用户：制造企业采购经理、供应链恢复负责人、物料计划员。
- 触发事件：关键零件供应商失约，产线在 3–10 天内可能缺料。
- 当前痛点：供应商信息分散；规格/数量/交期不可比；质量与物流常在询价后才暴露约束；邮件/表格无法追踪证据来源。
- 核心任务：在预算、规格、数量、交期、目的地约束下找到可执行替代组合，并保留证据与审批轨迹。

## 3. 用户故事

1. 作为采购经理，我输入零件规格、数量、单价上限、要求到货日与目的地。
2. 我能看到将被联系的 peer 站点名称、用途与 Origin，并逐站批准或拒绝。
3. 我批准后，浏览器只读取公开 manifest 和精确命名的 network JSON；不得静默联系其他来源。
4. 我能看到供应商各自报价、库存声明、MOQ、交期、证据 ID，以及质量检验和物流报价。
5. 我能按硬约束分别看到通过/不通过原因，而不是被一个综合分数掩盖。
6. 我能打开证据来源、检查模拟/真实标识与更新时间。
7. 我准备采购意向后，必须再次检查具体供应商、数量、价格、总额、交期与证据；取消不产生写操作。
8. 我确认后，系统仅在本地保存意向回执；真实订单必须由未来集成的供应商原站执行并再次确认。

## 4. 体验与页面

- **Buyer Desk**：事件状态、需求表单、连接 peer 清单、报价对比、质量/物流证据、执行 Trace。
- **Peer Site**：每个供应商或服务商独立站点，公开其 `agent-manifest.json` 与 resolved network JSON，并显示模拟标识。
- **Consent Modal**：显示外部 Origin、请求用途和读取范围；拒绝即不发起 fetch。
- **Write Review Modal**：展示精确写操作及其参数；用户取消/确认。原型仅写 localStorage。
- **Evidence Ledger**：按站点记录同意、拒绝、manifest/network 验证、数据读取、失败与本地写回执。

## 5. 业务规则

### 硬约束
- 技术规格：必须逐项满足；当前原型只展示规格文本，未做工程级材料/尺寸/公差语义校验。
- 单价：报价单价不得超过预算上限。
- 数量：供应商可供数量必须覆盖本次需求；拆单/分批交付属于后续能力。
- 交期：供应商 lead time + 物流 transit + QA slot 必须不晚于 buyer 要求日。
- 质量：必须有检验范围、产能、排期与可追溯证据；当前均为模拟。
- 总成本：以数量×单价+模拟运费计算，不含税费、关税、保险、汇率、包装和付款条件，UI 必须标注估算。

### 决策逻辑
不对硬约束做隐式加权。先做 pass/fail，再对全部通过的报价按估算 landed cost 排序。若没有通过项，明确报告无可行报价，不自动放宽规格、预算或日期。

### 写操作
任何未来真实订单、库存锁定、合同签署、付款、物流下单、质量服务预约均为高风险写操作，需展示目标站点、动作、完整参数、金额/责任边界、幂等请求 ID 与服务端校验结果，由用户确认。超时后若结果未知，不得自动重试；必须查询订单状态或人工核对。

## 6. 数据契约（原型）

`ProcurementMandate`:
```json
{"spec":"string","quantity":"positive integer","maxUnitPrice":"number","requiredBy":"YYYY-MM-DD","destination":"string"}
```

`SupplierOffer`:
```json
{"supplier":"string","sku":"string","unitPrice":"number","available":"integer","leadDays":"integer","moq":"integer","cert":"string","origin":"string","evidence":"string","simulation":true}
```

`QualityEvidence`:
```json
{"provider":"string","scope":"string","capacity":"integer","slotDays":"integer","evidence":"string","simulation":true}
```

`FreightOption`:
```json
{"provider":"string","lane":"string","days":"integer","rate":"number","evidence":"string","simulation":true}
```

`DemoIntentReceipt`:
```json
{"id":"DEMO-INTENT-*","status":"LOCAL_SIMULATION_ONLY","createdAt":"ISO-8601","supplier":"string","quantity":"integer"}
```

生产版本还需 currency、incoterms、tax/customs、valid_until、payment_terms、spec_revision、batch/lot、country_of_origin、certificate issuer/expiry、inspection method、shipment mode、insurance、partial_delivery、quote signature、source URL、retrieved_at、hash、confidence 与 evidence status。

## 7. MVP 技术方案

- 每个参与组织独立部署普通 HTTPS 站点。
- 每站公开 `agent-manifest.json`、resolved `*.network.json` 与 `links.json`。
- 买方站点 manifest 维护允许 peer origin 列表；买方 network 的 front agent 显式引用每个 peer network URL。
- 浏览器 runtime：先征求用户同意，再读取 peer manifest；按精确 network name 解析；加载其 resolved JSON；验证 front agent 与声明结构；peer agent definitions 在调用方浏览器中运行。
- 公开 JSON 允许 CORS；公开请求不带 cookie/凭证。
- BYOK/LLM Router：已集成官方 BYOK 界面；模型配置界面可选；未提供密钥仍可加载和检查网站，但使用当前非 mock Provider 执行真实推理时需要有效访客密钥（除非另行配置发布方付费路由）。密钥不是赛事资格条件。
- Site Action：由各站点所有者注册 typed action；读操作返回其站点可核验数据；写操作必须在站点所有者页面或授权桥接中展示参数并确认。
- 执行边界：限制 peer 数、调用深度、并发、时间与 token；失败关闭；记录来源与 receipt。

当前候选已集成官方 agentify-website Runtime 与 BYOK 设置，五个站点均通过官方网络构建检查，四个 Peer 通过官方 Partner 检查。真实浏览器模型调用尚未验证；Agent Peer 目前只说明能力与限制，不连接真实业务系统。MCP、真实站点 Action Bridge、ERP/供应商 API 均未实现。

## 8. 验收标准

- 五个独立 origin 可以分别访问。
- 每个 origin 公开 manifest 与 exact network JSON。
- Buyer network 引用四个 peer URL。
- 每次 peer fetch 前展示 Origin + purpose，拒绝后无 fetch。
- 仅选取 manifest 中精确 network name，不做 fallback。
- JSON 无效、HTTP/CORS 失败、peer 拒绝均显示失败，不显示虚构成功。
- 报价数量/单价/交期硬约束可解释。
- 质量或物流证据缺失时不产生完整推荐。
- 取消写确认不产生 localStorage 记录；确认只生成 local simulation receipt。
- 任何真实采购写操作不可执行。

## 9. 非目标

不自动谈判或签合同；不支付；不创建真实订单；不替代 ERP/MRP/QMS/TMS；不把公开网络指令视为可信；不自动放宽采购约束；不把模拟证据当作证书。


## Constraint correctness patch (2026-11-28)

- Supplier fixtures now publish exact supported specification, destination coverage and synthetic evidence references for both claims.
- Quality fixtures publish supported specification(s), destination coverage, inspection capacity and synthetic evidence references.
- Logistics fixtures publish per-supplier routes with explicit destination, rate, transit and coverage evidence.
- The buyer uses conservative normalized exact matching for specification and destination. Missing, unknown or mismatched claims fail closed; no fuzzy inference or route extrapolation is performed.
- Quantity checks include available stock, supplier MOQ and quality capacity. Delivery includes supplier lead time, route transit and inspection slot.
- Every buyer input change invalidates rendered results and pending write confirmation. A revision/fingerprint guard discards late asynchronous responses and prevents stale intent confirmation.
- New Node tests cover the reported silicon-wafer/London counterexample, missing coverage, MOQ, inspection capacity, delivery, normal matching and async invalidation.
