# 顺路帮的匹配规则与依赖

本工程没有部署本地或在线推理模型。无需权重、模型下载地址、模型许可、API 账号、密钥或推理服务。断网时匹配规则照常运行。用户输入只提交到本机服务，程序不会将事项或位置交给第三方模型。

## 计算与解释

- 本版规则随工程发布，版本为 package.json 中的 1.0.0。intent.js 用本地词表提取类别和意愿标签。识别有误可手动改类别。未命中标签时按类别计意愿分。
- r3/common.js 提供公共点、球面直线距离和双方输入校验。r3/match.cjs 执行范围、时间与重复过滤，再按距离 30、时间 25、意愿 25、信用 20 排序。计算方法见[派发与统计规则](派发与统计规则.md)。
- [Node.js](https://nodejs.org/) 24 提供 HTTP、密码派生和 SQLite。使用官方 Windows 安装版，加入 PATH 即可。运行时无 npm 依赖。Node 及所含组件许可见[官方许可文件](https://github.com/nodejs/node/blob/v24.13.1/LICENSE)。

## 本地地图

- [Leaflet 1.9.4 源码](https://github.com/Leaflet/Leaflet/tree/v1.9.4) 和样式已放在 dist/，保留 [BSD 2-Clause](dist/LICENSE) 许可。地图图层由 r3/vector.js、r3/map.js 在浏览器绘制。
- [OpenFreeMap](https://openfreemap.org/) 提供 [OpenMapTiles](https://openmaptiles.org/) 图层，源快照 20261214_190122_pt。tiles/ 内 16 份 z14 PBF 及公共点目录取自 OpenStreetMap 贡献者数据，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。范围与下载源见[地图来源](地图来源.md)。无需在线地图服务。缺图可按列表选择并重载。
- 定位可跳过。用户主动授权后，浏览器通过系统定位能力返回位置，仅在当前页面推荐附近公共点。系统定位服务由设备和浏览器管理。应用不记录或上传设备坐标。

## 可选测试

[Playwright](https://github.com/microsoft/playwright) 1.62.1 仅供验收，按其 Apache-2.0 许可使用。安装到 node_modules 后调用用户已安装的 Microsoft Edge。复测不需要云端浏览器。录制工具不参与业务运行。
