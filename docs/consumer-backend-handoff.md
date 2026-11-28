# 云栖度假 C 端原型：后端对接清单

本文面向后端对接与原型验收。范围仅含消费者体验；不涉及平台、商家或租户管理端。除明确标注的在线规划接口外，页面中的状态、库存、支付、调度和社区发布均不能作为真实业务结果。

## 可直接演示的消费者闭环

- **行程规划**：`src/components/AiDiscoveryPlannerModal.tsx` 提供自由需求输入、快捷场景、按偏好匹配套餐、逐日预览、换一方案及跳转套餐详情。默认本机规则生成；只有用户点击“尝试在线规划”才调用 `POST /api/discover/ai-itinerary-plan`。本地规则位于 `src/utils/localDemoItinerary.ts`，只使用项目套餐样例、收藏/浏览足迹与偏好，不联网、不查日期、天气、房态或库存。在线规划请求会向服务端发送用户本次需求、近期浏览足迹、偏好及套餐目录；`server.ts` 已将显式需求纳入规划提示词。服务不可用时退回本机规则并显示来源提示。返回建议仍不是可订承诺。
- **游记社区**：`src/components/StoryModal.tsx` 允许选择一个不超过 12 MB 的照片或短视频、预览、移除，发布后在当前页面信息流展示并可打开详情、点赞、跳转同款套餐。媒体以页面内存中的 Data URL 供本次演示使用，刷新即消失；没有上传、登录、审核或跨设备持久化。新帖带“本机演示”标识，不冒充真实住客内容。
- **评价**：现有评价只在已完成行程后开放；照片/短视频附件保存于本机草稿/本地存储流程，不会自动上传。对接时要由服务端再次验证订单完成状态，并用媒体上传服务替换本地附件存储。
- **订单与履约**：订单、支付/退款进度、核销、发票、积分和管家请求在原型中主要由本地状态或本地规则模拟。订单模型的 `isDemoOrder` 标记用于区分演示订单；`handleDispatchButlerRequest` 会在本地生成管家回复与“处理中”请求。不要把本地订单、二维码、管家接单或退款状态当作真实交易凭证。
- **AR 管家视界**：`src/components/ButlerArVisionModal.tsx` 是视觉和交互示意，车辆、天气、方位及遥测值均为样例；不读取真实相机、GPS、陀螺仪、天气或车队数据。界面已明确标注演示边界。

## 建议的生产 API 对接顺序

| 优先级 | 原型位置 | 后端接口建议（候选，不是现有接口） | 必须由后端保障 |
|---|---|---|---|
| P0 | 套餐详情、下单与支付 | `GET /api/products`、`GET /api/products/{id}/availability`、`POST /api/booking-quotes`、`POST /api/orders`、`POST /api/payment-intents`、支付回调/webhook | 实时价格与日期库存、报价过期时间、订单幂等、防超卖、支付/退款状态以服务端及支付回调为准。前端不得据本地状态确认收款。 |
| P0 | 登录、旅客资料与订单 | `POST /api/auth/session`、`GET /api/me/orders`、`GET/POST /api/travelers` | 身份认证、敏感旅客资料授权与加密、订单归属与访问控制。 |
| P1 | 个性化行程规划 | 已有 `POST /api/discover/ai-itinerary-plan` | 当前规划端接收 `request`、浏览历史、偏好及套餐目录；生产版本需做最小化数据收集、超时/限流、结构校验，并且明确推荐结果不代表有房或可预约。 |
| P1 | 管家服务与预约 | `POST /api/butler/requests`、`GET /api/butler/requests/{id}`、`POST /api/butler/requests/{id}/messages` | 商家确认前使用“待确认”；明确时段、取消规则、SLA、真实调度状态和消息记录。当前本地自动回复不代表商家承诺。 |
| P1 | 评价与游记社区 | `POST /api/media/upload-url`、`POST /api/orders/{id}/reviews`、`GET /api/stories`、`POST /api/stories`、`POST /api/stories/{id}/likes` | 订单完成校验、媒体白名单/大小限制、对象存储、内容审核、隐私/删除机制、点赞幂等与分页。当前游记只在内存中，评价附件只在本机。 |
| P1 | 天气、交通、AR 数据 | `GET /api/destinations/{id}/conditions`、`GET /api/orders/{id}/shuttles/{serviceId}` | 真实数据源、更新时间/过期状态、定位权限与降级方案；前端不可把样例显示为实时信息。 |

## 现有接口与本地运行

开发服务中已有多条 `/api/itinerary/*`、`/api/discover/*` 与 `/api/butler/*` 路由；行程规划对应 `POST /api/discover/ai-itinerary-plan`，需要配置服务端模型密钥才会返回在线结果。套餐海报使用 `POST /api/discover/product-poster`，请求包含套餐资料与主题配色，响应提供主标题、副标题及亮点；前端会映射到本地海报渲染器。行程穿搭使用 `POST /api/itinerary/step-outfit`，请求需包含 `order`、`step`、`stepDateYmd` 和 `locale`，响应包含 `advice` 与天气/环境来源信息。未配置模型服务时，前端保留本地海报或本地穿搭建议，并提示在线服务不可用。

生产站当前是 Cloudflare Pages 静态演示版，不会自动运行 `server.ts`；页面横幅明确说明 `/api/...` 尚未接入，在线搜索/AI/天气能力不能视为已上线。把 Node 服务部署到后端后，未知 `/api` 路径由 `server.ts` 返回带 `API_NOT_FOUND` 的 JSON 404，而不会回退成 `index.html`。静态站上的本地预订、退款、收藏和社区状态仍是原型模拟，不能作为真实库存、付款或商家确认。

本地开发与验收：`pnpm dev`；类型检查：`pnpm lint`；生产构建：`pnpm build`。这些命令用于本地演示与检查，不会部署到公开站点。
