# PaydaySplit · Demo Day · 2026-11-29

## 提交材料

- [11/29 Demo Day 录像 · 英文配音与字幕](https://raw.githubusercontent.com/louisluo0301-cell/payday-split/7f4779b054d6692f039eeebfe82e2b70bfbda752/docs/payday-split-demo.mp4)
- [演示截图 · 最新工作台的收入追踪](payday-split-demo-day.png)
- [公开测试网凭证截图](public-testnet-proof.png)
- [英文字幕文件](payday-split-demo-en.srt)
- [录制对应的源代码](https://github.com/louisluo0301-cell/payday-split/commit/5a31b48d702b7426e012fd6ad2c3199a409c828f)

PaydaySplit 为稳定币收入预先设置分配规则。收到款项后，Reactive 匹配链上事件并请求回调，目标链合约根据已授权额度和保存的规则完成分账，余款留在钱包。

## 演示路线

| 时间 | 画面 |
| --- | --- |
| 00:00–00:37 | 产品解决的问题、无钱包指南、租金／税金／储蓄示例 |
| 00:37–01:24 | 在本地测试工作台连接钱包、核对并保存去向、设置 1,000 dUSDC 支出额度 |
| 01:24–01:59 | 核对自动化、领取 1,000 dUSDC、查看已匹配的来源和分账结果 |
| 01:59–02:17 | 公开测试网的 Sepolia → Lasna → Sepolia 记录 |
| 02:17–02:33 | 项目总结与复现入口 |

当前界面的录制使用本地 Anvil 和演示代币。视频中的三条规则分别拨出 300、250、150 dUSDC，总计 700 dUSDC，余下 300 dUSDC 留在钱包。

## 执行证据

2026-11-23 的公开测试网运行使用一条固定金额规则。来源交易到账 1,000 dUSDC，回调实付 300 dUSDC，余下 700 dUSDC。交易哈希与来源日志索引 24 在三个阶段对应。

- [Sepolia · 来源到账](https://sepolia.etherscan.io/tx/0x5407766076d2a9131a7fdd622dd15be693e3b3aec9f672399907e51d0d700fd6)
- [Lasna · Reactive 请求回调](https://lasna.reactscan.net/tx/0x9eaceb9638091341be225bf5dc939a35bacb24b5babb3e035a40cd72ee56fa08)
- [Sepolia · 目标链实付回执](https://sepolia.etherscan.io/tx/0x66913a9758316f8c1f94fe997af744cb97f82905a3e3eeaf55edb1705c6fb21f)
- [合约地址与完整证据](../../deployments/paydaysplit-sepolia-lasna.evidence.json)

## 2 分钟问答提纲

**Execution · 怎样确认分账真的发生了？**
用来源交易哈希和日志索引匹配 Lasna 的回调请求，以及目标链的分账与留存事件。展示公开三笔交易和最新版钱包内的本地追踪。

**Integration · Reactive 实际执行了哪一步？**
Lasna 上的 Reactive 合约订阅对应的钱包、资产和事件，镜像保存的规则，并向目标链请求回调。目标链合约再检查规则版本和同一来源事件是否已处理。

**Usefulness · 对用户有什么节省？**
自由职业者可以一次设置固定租金和收入比例，之后每次收到稳定币都按同一计划分配。用户可以预演结果、设置额度、暂停规则或撤销权限。

**Craft · 如何解释验证范围和失败处理？**
本地录制覆盖三去向分账和首次收入追踪。公开证据覆盖历史单去向运行。若回调费用不足、规则尚未镜像或读链失败，工作台会显示对应状态。当前版本的公开网络复测和独立审计属于上线条件。[复现说明](../workspace/README.md) · [上线条件](../SECURITY.md#production-launch)

## 作业填写文本

> PaydaySplit Demo Day。最新版演示从无钱包试用，到设置分账、授权、领取测试收入，再核对 Reactive 请求和目标链回执。截图为本地 Anvil 演示，公开测试网三笔交易收录在材料页。

无钱包演练使用 Codex 操作本机可见的 Edge 窗口录制。分账实录使用隔离的 Anvil 测试钱包。英文配音使用 Windows 英文语音合成，字幕与录屏时间轴对齐。
