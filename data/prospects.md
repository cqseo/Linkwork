# 待核实线索的来源与使用

2026 年 12 月 16 日整理。此批 835 条线索只提供查找方向。来源中标记为免费、可用或高权重的条目也需重新核对。加入线索库不代表获得这些平台的发布权。

已核对其中 32 家的公开收录规则，另有 803 家待核对。[线索数据](prospects.mjs) 中的 `reviews` 按入口网址记录规则来源、核对日期、条件和操作提示。10 家有免费方案，仍可能要求登录、人工办理、徽章或等待名额。条件可同时出现。核对规则只用于筛选，不能证明实际收录或外链有效。

| 来源代码 | 原始数据及作者 | 保留数 | 许可 |
| --- | --- | ---: | --- |
| p | [awesome-directories-list](https://github.com/prajwal89/awesome-directories-list) · © 2026 Prajwal Hallale | 278 | [MIT](licenses/awesome-directories-list.txt) |
| a | [awesome-submitlist](https://github.com/alvinunreal/awesome-submitlist) · alvinunreal | 134 | [CC0 1.0](licenses/awesome-submitlist.txt) |
| b | [saas-directories](https://github.com/mezmer90/saas-directories) · © 2026 AI BrandFactory (Win Massive Impact Pvt Ltd) | 423 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [原始声明](licenses/saas-directories.txt) |

各来源保留原许可，整理工作不代表原作者背书。引用、修改或再分发时请保留适用的署名、许可和修改说明。

## 筛选与修改

从上游列表抽取部分名称和 HTTPS 网址，移除参数、片段、第三方跳转及明显无关的记录。部分网址回退到站点首页，尤其是路径疑似被截断的条目。根据主机名和已收录资源去重，重新分为 9 类。不沿用排名、流量、报价、链接属性或上游文案。

[数据模块](prospects.mjs) 的每一行按公开网址、显示名、参考分类、来源代码排列。对应上游的 Git 文件对象如下。

| 代码 | 文件 | Git blob |
| --- | --- | --- |
| p | README.md | 640608a3c550d7eb93ec797da5b45019420fb872 |
| a | README.md | 9838cd867a7ec67ad409d2116687b8026ce9b706 |
| b | saas-directories.csv | e3b1420eb6e2ba9aea7a44eb441f41585fe34ece |

## 核查

用 `node --experimental-vm-modules tests/prospects.mjs` 离线验证记录结构、主机去重、项目隔离、忽略和暂停状态。测试使用模拟网站。即使所有测试通过，也不能证明某个目录目前接受申请。
